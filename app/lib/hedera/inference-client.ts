import 'server-only'

import { PrivateKey } from '@hiero-ledger/sdk'
import { x402Client } from '@x402/core/client'
import { x402HTTPClient } from '@x402/core/http'
import { createClientHederaSigner } from '@x402/hedera'
import { ExactHederaScheme } from '@x402/hedera/exact/client'
import { NextRequest } from 'next/server'
import { hederaConfig } from './config'
import { HEDERA_X402_NETWORK, hbarSpendControls, inferenceConfig } from './inference'
import { handleInference } from './inference-route'
import type { ModelAnswer } from './inference'
import { publicError } from './units'

export type PaidCall = {
  answer: ModelAnswer | null
  error: string | null
  payment: { tx: string; tinybar: string; payTo: string } | null
}

function signingKey(): PrivateKey | null {
  const raw = process.env.HEDERA_LUCHO_PRIVATE_KEY?.trim()
  if (!raw) return null
  try {
    const hex = raw.startsWith('0x') ? raw.slice(2) : raw
    return /^[0-9a-fA-F]{64}$/.test(hex) ? PrivateKey.fromStringECDSA(hex) : PrivateKey.fromString(raw)
  } catch {
    return null
  }
}

async function readBody(response: Response): Promise<Record<string, unknown>> {
  try {
    const body = await response.json()
    return body && typeof body === 'object' ? body as Record<string, unknown> : {}
  } catch {
    return {}
  }
}

function paidFrom(body: Record<string, unknown>, status: number): PaidCall {
  const settlement = body.settlement && typeof body.settlement === 'object'
    ? body.settlement as { transaction?: unknown }
    : null
  const tx = typeof settlement?.transaction === 'string' ? settlement.transaction : null
  const payTo = typeof body.payTo === 'string' ? body.payTo : null
  const tinybar = typeof body.amount === 'string' ? body.amount : null
  const payment = tx && payTo && tinybar ? { tx, payTo, tinybar } : null
  const decision = body.decision && typeof body.decision === 'object'
    ? body.decision as { action?: unknown; amountIn?: unknown; reasoning?: unknown; confidence?: unknown; signals_used?: unknown; modelName?: unknown }
    : null
  const amount = typeof decision?.amountIn === 'string' && /^\d+$/.test(decision.amountIn) ? BigInt(decision.amountIn) : null
  const action = decision?.action === 'buy' || decision?.action === 'skip' ? decision.action : null
  if (!action || amount === null || !decision) {
    const error = typeof body.error === 'string' ? body.error : `Inference payment failed (${status}).`
    return { answer: null, error: error.slice(0, 300), payment }
  }
  const signals = Array.isArray(decision.signals_used)
    ? decision.signals_used.filter((item): item is string => typeof item === 'string')
    : ['spot', 'avg30', 'vol']
  return {
    answer: {
      action,
      amount,
      reasoning: typeof decision.reasoning === 'string' ? decision.reasoning : '',
      confidence: typeof decision.confidence === 'number' ? decision.confidence : 0.5,
      signalsUsed: signals,
      modelName: typeof decision.modelName === 'string' ? decision.modelName : 'model',
    },
    error: null,
    payment,
  }
}

/** Pays from Lucho's account, in this process. The key never leaves the server. */
export async function payForDecision(prompt: string, abortSignal?: AbortSignal): Promise<PaidCall> {
  const key = signingKey()
  const accountId = hederaConfig().accountId
  if (!key || !accountId) {
    return { answer: null, error: 'The Hedera key could not be used, so inference was not paid.', payment: null }
  }
  const price = inferenceConfig().priceTinybar
  const signer = createClientHederaSigner(accountId, key, { network: HEDERA_X402_NETWORK })
  const core = x402Client.fromConfig({
    schemes: [{ network: HEDERA_X402_NETWORK, client: new ExactHederaScheme(signer) }],
    spendControls: hbarSpendControls(price),
  })
  const http = new x402HTTPClient(core)

  const first = await handleInference(new NextRequest('http://127.0.0.1/api/hedera/inference', {
    method: 'POST',
    headers: { accept: 'application/json', 'content-type': 'application/json' },
    body: JSON.stringify({ prompt }),
    signal: abortSignal,
  }))
  if (first.status !== 402) {
    if (first.status === 200) return paidFrom(await readBody(first), 200)
    const body = await readBody(first)
    const detail = typeof body.error === 'string' ? body.error : ''
    return { answer: null, error: `Inference payment failed (${first.status}). ${detail}`.trim().slice(0, 300), payment: null }
  }

  try {
    const required = http.getPaymentRequiredResponse((name) => first.headers.get(name), await readBody(first.clone()))
    const payload = await core.createPaymentPayload(required)
    const headers = http.encodePaymentSignatureHeader(payload)
    const second = await handleInference(new NextRequest('http://127.0.0.1/api/hedera/inference', {
      method: 'POST',
      headers: { accept: 'application/json', 'content-type': 'application/json', ...headers },
      body: JSON.stringify({ prompt }),
      signal: abortSignal,
    }))
    if (second.status !== 200) {
      const body = await readBody(second)
      const detail = typeof body.error === 'string' ? body.error : ''
      return { answer: null, error: `Inference payment failed (${second.status}). ${detail}`.trim().slice(0, 300), payment: null }
    }
    return paidFrom(await readBody(second), 200)
  } catch (error) {
    return { answer: null, error: `Could not sign the inference payment. ${publicError(error)}`.slice(0, 300), payment: null }
  }
}
