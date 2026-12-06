/** x402 v2 resource for one DCA decision. Settlement finishes before the model is called. */

import { HTTPFacilitatorClient, x402HTTPResourceServer, x402ResourceServer, type FacilitatorClient } from '@x402/core/server'
import { ExactHederaScheme } from '@x402/hedera/exact/server'
import { NextAdapter, type x402HTTPResourceServer as HttpServer } from '@x402/next'
import { NextRequest, NextResponse } from 'next/server'
import {
  feePayerFromSupported,
  inferenceConfig,
  inferenceRoom,
  inferenceSpentToday,
  type InferenceConfig,
  type ModelAnswer,
} from './inference'
import { publicError } from './units'

type Env = Record<string, string | undefined>
type Room = { ok: true } | { ok: false; reason: string }
type PaymentRecord = { tinybar: string; payTo: string; tx: string }

export type InferenceDeps = {
  env?: Env
  facilitator?: FacilitatorClient
  room?: () => Promise<Room>
  model?: (prompt: string, abortSignal?: AbortSignal) => Promise<{ answer: ModelAnswer | null; error: string | null }>
  record?: (payment: PaymentRecord) => Promise<void>
}

class FallbackFacilitator implements FacilitatorClient {
  private readonly clients: FacilitatorClient[]
  private picked = 0

  constructor(urls: string[]) {
    this.clients = urls.map((url) => new HTTPFacilitatorClient({ url }))
  }

  async getSupported() {
    let last: unknown = new Error('No facilitator advertised a Hedera fee payer.')
    for (let index = 0; index < this.clients.length; index += 1) {
      try {
        const supported = await this.clients[index].getSupported()
        if (feePayerFromSupported(supported)) {
          this.picked = index
          return supported
        }
        last = new Error('The facilitator did not advertise a Hedera testnet fee payer.')
      } catch (error) {
        last = error
      }
    }
    throw last instanceof Error ? last : new Error('No facilitator advertised a Hedera fee payer.')
  }

  verify(payload: Parameters<FacilitatorClient['verify']>[0], requirements: Parameters<FacilitatorClient['verify']>[1]) {
    return this.clients[this.picked].verify(payload, requirements)
  }

  settle(payload: Parameters<FacilitatorClient['settle']>[0], requirements: Parameters<FacilitatorClient['settle']>[1]) {
    return this.clients[this.picked].settle(payload, requirements)
  }
}

function instructions(response: { status: number; headers?: Record<string, string>; body?: unknown; isHtml?: boolean }): NextResponse {
  const headers = new Headers(response.headers)
  if (response.isHtml) {
    headers.set('content-type', 'text/html')
    return new NextResponse(typeof response.body === 'string' ? response.body : '', { status: response.status, headers })
  }
  if (!headers.has('content-type')) headers.set('content-type', 'application/json')
  const body = typeof response.body === 'string' ? response.body : JSON.stringify(response.body ?? {})
  return new NextResponse(body, { status: response.status, headers })
}

function serverFor(config: InferenceConfig, facilitator: FacilitatorClient): HttpServer {
  const resource = new x402ResourceServer(facilitator).register(config.network, new ExactHederaScheme())
  return new x402HTTPResourceServer(resource, {
    'POST /api/hedera/inference': {
      accepts: {
        scheme: 'exact',
        network: config.network,
        payTo: config.payTo ?? '',
        price: { amount: config.priceTinybar.toString(), asset: config.asset },
      },
      description: 'One Smart DCA decision, paid by Lucho over x402.',
      mimeType: 'application/json',
    },
  })
}

async function defaultRoom(env: Env): Promise<Room> {
  const { readLedger } = await import('./ledger')
  const config = inferenceConfig(env)
  const saved = await readLedger()
  return inferenceRoom({
    price: config.priceTinybar,
    cap: config.capTinybar,
    spentToday: inferenceSpentToday(saved),
    spendable: null,
  })
}

async function defaultModel(prompt: string, abortSignal?: AbortSignal) {
  const { askDecisionModel } = await import('./model')
  return askDecisionModel(prompt, abortSignal)
}

async function defaultRecord(payment: PaymentRecord): Promise<void> {
  const { recordInferencePayment } = await import('./ledger')
  await recordInferencePayment(payment)
}

export async function handleInference(request: NextRequest, deps: InferenceDeps = {}): Promise<NextResponse> {
  const env = deps.env ?? process.env
  const config = inferenceConfig(env)
  if (!config.payTo) {
    return NextResponse.json(
      { error: 'X402_PAY_TO_ACCOUNT is not set. Inference payments are off, and the DCA calls the model directly.' },
      { status: 503 },
    )
  }
  const room = await (deps.room ?? (() => defaultRoom(env)))()
  if (!room.ok) {
    return NextResponse.json({ error: room.reason }, { status: 429 })
  }

  const facilitator = deps.facilitator ?? new FallbackFacilitator([config.facilitatorUrl, config.fallbackFacilitatorUrl])
  const httpServer = serverFor(config, facilitator)
  try {
    await httpServer.initialize()
  } catch (error) {
    return NextResponse.json(
      { error: `The x402 facilitator is unavailable. ${publicError(error)}`.slice(0, 300) },
      { status: 503 },
    )
  }

  const context = {
    adapter: new NextAdapter(request),
    path: request.nextUrl.pathname,
    decodedPath: request.nextUrl.pathname,
    method: request.method,
    paymentHeader: request.headers.get('payment-signature') || request.headers.get('x-payment') || undefined,
  }
  let result: Awaited<ReturnType<HttpServer['processHTTPRequest']>>
  try {
    result = await httpServer.processHTTPRequest(context)
  } catch (error) {
    return NextResponse.json(
      { error: `The x402 facilitator is unavailable. ${publicError(error)}`.slice(0, 300) },
      { status: 503 },
    )
  }
  if (result.type === 'no-payment-required') {
    return NextResponse.json({ error: 'The inference route was not matched for payment.' }, { status: 500 })
  }
  if (result.type === 'payment-error') return instructions(result.response)

  const transport = { request: context }
  const settled = result.beforeHandlerSettlement
    ? await httpServer.processSettlement(
      result.paymentPayload,
      result.paymentRequirements,
      result.declaredExtensions,
      transport,
      undefined,
      result.beforeHandlerSettlement,
    )
    : await httpServer.processSettlement(
      result.paymentPayload,
      result.paymentRequirements,
      result.declaredExtensions,
      transport,
    )
  if (!settled.success) return instructions(settled.response)
  if (!settled.transaction) {
    return NextResponse.json({ error: 'Settlement did not return a transaction.' }, { status: 502 })
  }

  const payment = { tinybar: config.priceTinybar.toString(), payTo: config.payTo, tx: settled.transaction }
  try {
    await (deps.record ?? defaultRecord)(payment)
  } catch (error) {
    console.error('inference payment record failed', publicError(error))
  }

  let parsed: { prompt?: unknown } = {}
  try {
    parsed = await request.clone().json()
  } catch {
    parsed = {}
  }
  const prompt = typeof parsed.prompt === 'string' ? parsed.prompt : ''
  const model = deps.model ?? defaultModel
  let answered: { answer: ModelAnswer | null; error: string | null }
  try {
    answered = await model(prompt, request.signal)
  } catch (error) {
    answered = { answer: null, error: publicError(error) }
  }
  const decision = answered.answer
    ? {
      action: answered.answer.action,
      amountIn: answered.answer.amount.toString(),
      reasoning: answered.answer.reasoning,
      confidence: answered.answer.confidence,
      signals_used: answered.answer.signalsUsed,
      modelName: answered.answer.modelName,
    }
    : null
  const response = NextResponse.json({
    decision,
    settlement: { transaction: settled.transaction, network: config.network },
    payTo: config.payTo,
    amount: config.priceTinybar.toString(),
    error: decision ? null : answered.error || 'The model did not answer after the payment settled.',
  })
  for (const [key, value] of Object.entries(settled.headers ?? {})) response.headers.set(key, value)
  return response
}
