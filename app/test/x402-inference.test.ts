import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { PrivateKey } from '@hiero-ledger/sdk'
import { x402Client } from '@x402/core/client'
import { type FacilitatorClient } from '@x402/core/server'
import { type SettleResponse, type SupportedResponse, type VerifyResponse } from '@x402/core/types'
import { decodePaymentRequiredHeader, x402HTTPClient } from '@x402/core/http'
import { createClientHederaSigner } from '@x402/hedera'
import { ExactHederaScheme } from '@x402/hedera/exact/client'
import { NextRequest } from 'next/server'
import { applyPaidInference, feePayerFromSupported, hbarSpendControls, inferenceConfig, inferenceView, type ModelAnswer } from '../lib/hedera/inference'
import { handleInference } from '../lib/hedera/inference-route'
import { buildDecisionMessage } from '../lib/hedera/message'

const FEE_PAYER = '0.0.424242'
const PAY_TO = '0.0.5678'
const TX = '0.0.424242@1700000000.000000000'

function answer(): ModelAnswer {
  return {
    action: 'buy',
    amount: 50_000_000n,
    reasoning: 'Spot is under the 30 day average.',
    confidence: 0.7,
    signalsUsed: ['spot', 'avg30'],
    modelName: 'test-model',
  }
}

function facilitator(hooks?: {
  supported?: () => Promise<SupportedResponse> | SupportedResponse
  verify?: () => Promise<VerifyResponse> | VerifyResponse
  settle?: () => Promise<SettleResponse> | SettleResponse
}): { client: FacilitatorClient; calls: { supported: number; verify: number; settle: number } } {
  const calls = { supported: 0, verify: 0, settle: 0 }
  const client: FacilitatorClient = {
    async getSupported() {
      calls.supported += 1
      if (hooks?.supported) return hooks.supported()
      return {
        kinds: [{ x402Version: 2, scheme: 'exact', network: 'hedera:testnet', extra: { feePayer: FEE_PAYER } }],
        extensions: [],
        signers: {},
      }
    },
    async verify() {
      calls.verify += 1
      if (hooks?.verify) return hooks.verify()
      return { isValid: true, payer: '0.0.1234' }
    },
    async settle() {
      calls.settle += 1
      if (hooks?.settle) return hooks.settle()
      return { success: true, transaction: TX, network: 'hedera:testnet', payer: '0.0.1234' }
    },
  }
  return { client, calls }
}

function request(headers?: Record<string, string>): NextRequest {
  return new NextRequest('http://127.0.0.1/api/hedera/inference', {
    method: 'POST',
    headers: { accept: 'application/json', 'content-type': 'application/json', ...headers },
    body: JSON.stringify({ prompt: 'Decide the USDC buy.' }),
  })
}

const env = { X402_PAY_TO_ACCOUNT: PAY_TO, X402_INFERENCE_PRICE_TINYBARS: '1000000' }

test('the fee payer comes from the facilitator, not a constant', () => {
  const source = [
    readFileSync('lib/hedera/inference.ts', 'utf8'),
    readFileSync('lib/hedera/inference-route.ts', 'utf8'),
    readFileSync('lib/hedera/inference-client.ts', 'utf8'),
  ].join('\n')
  assert.equal(source.includes('0.0.9185802'), false)
  assert.equal(feePayerFromSupported({
    kinds: [
      { scheme: 'exact', network: 'eip155:84532', extra: { feePayer: '0xabc' } },
      { scheme: 'exact', network: 'hedera:testnet', extra: { feePayer: FEE_PAYER } },
    ],
  }), FEE_PAYER)
  assert.equal(feePayerFromSupported({ kinds: [] }), null)
  const config = inferenceConfig({})
  assert.equal(config.payTo, null)
  assert.equal(config.priceTinybar, 1_000_000n)
  assert.equal(config.capTinybar, 10_000_000n)
  assert.equal(config.facilitatorUrl, 'https://x402.org/facilitator')
  assert.equal(config.fallbackFacilitatorUrl, 'https://api.testnet.blocky402.com')
  const offline = inferenceView({
    payTo: null,
    priceTinybar: config.priceTinybar,
    count: 0,
    totalTinybar: 0n,
    latestTx: null,
    network: 'testnet',
  })
  assert.equal(offline.online, false)
  assert.equal(offline.priceHbar, null)
  assert.equal(offline.count, null)
  const live = inferenceView({
    payTo: PAY_TO,
    priceTinybar: 1_000_000n,
    count: 0,
    totalTinybar: 0n,
    latestTx: TX,
    network: 'testnet',
  })
  assert.equal(live.online, true)
  assert.equal(live.priceHbar, '0.0100 HBAR')
  assert.equal(live.count, 0)
  assert.equal(live.totalHbar, '0.0000 HBAR')
  assert.equal(live.latestUrl, `https://hashscan.io/testnet/transaction/${encodeURIComponent(TX)}`)
})

test('a missing payee is 503 and does not ask the model', async () => {
  let models = 0
  const pending = facilitator()
  const response = await handleInference(request(), {
    env: {},
    facilitator: pending.client,
    model: async () => {
      models += 1
      return { answer: answer(), error: null }
    },
    room: async () => ({ ok: true }),
  })
  assert.equal(response.status, 503)
  const body = await response.json() as { error?: string }
  assert.match(body.error ?? '', /X402_PAY_TO_ACCOUNT/)
  assert.equal(models, 0)
  assert.equal(pending.calls.supported, 0)
})

test('an unpaid request is a 402 whose fee payer is the facilitator one', async () => {
  let models = 0
  const pending = facilitator()
  const response = await handleInference(request(), {
    env,
    facilitator: pending.client,
    room: async () => ({ ok: true }),
    model: async () => {
      models += 1
      return { answer: answer(), error: null }
    },
  })
  const raw = await response.text()
  assert.equal(response.status, 402)
  const header = response.headers.get('payment-required')
  assert.ok(header)
  const required = JSON.stringify(decodePaymentRequiredHeader(header))
  assert.match(required, /0\.0\.424242/)
  assert.match(required, /1000000/)
  assert.match(required, /0\.0\.0/)
  assert.equal(required.includes('0.0.9185802'), false)
  assert.equal(raw.includes('0.0.9185802'), false)
  assert.equal(models, 0)
  assert.equal(pending.calls.verify, 0)
  assert.equal(pending.calls.settle, 0)
  assert.equal(pending.calls.supported, 1)
})

test('a verified payment settles before the model runs', async () => {
  let models = 0
  const recorded: { tx?: string; tinybar?: string; payTo?: string }[] = []
  const pending = facilitator()
  const first = await handleInference(request(), {
    env,
    facilitator: pending.client,
    room: async () => ({ ok: true }),
    model: async () => {
      models += 1
      return { answer: answer(), error: null }
    },
    record: async (payment) => {
      recorded.push(payment)
    },
  })
  assert.equal(first.status, 402)
  const challenge = await first.json()
  const key = PrivateKey.generateECDSA()
  const signer = createClientHederaSigner('0.0.1234', key, { network: 'hedera:testnet', nodeUrl: '127.0.0.1:50211' })
  const core = x402Client.fromConfig({
    schemes: [{ network: 'hedera:testnet', client: new ExactHederaScheme(signer) }],
    spendControls: hbarSpendControls(1_000_000n),
  })
  const http = new x402HTTPClient(core)
  const required = http.getPaymentRequiredResponse((name) => first.headers.get(name), challenge)
  const payload = await core.createPaymentPayload(required)
  const headers = http.encodePaymentSignatureHeader(payload)
  const second = await handleInference(request(headers), {
    env,
    facilitator: pending.client,
    room: async () => ({ ok: true }),
    model: async () => {
      assert.equal(pending.calls.settle, 1)
      assert.equal(recorded.length, 1)
      models += 1
      return { answer: answer(), error: null }
    },
    record: async (payment) => {
      recorded.push(payment)
    },
  })
  const body = await second.json() as {
    decision?: { action?: string; modelName?: string }
    settlement?: { transaction?: string }
    payTo?: string
    amount?: string
  }
  assert.equal(second.status, 200)
  assert.equal(body.decision?.action, 'buy')
  assert.equal(body.decision?.modelName, 'test-model')
  assert.equal(body.settlement?.transaction, TX)
  assert.equal(body.payTo, PAY_TO)
  assert.equal(body.amount, '1000000')
  assert.equal(models, 1)
  assert.equal(pending.calls.verify, 1)
  assert.equal(pending.calls.settle, 1)
  assert.equal(recorded.length, 1)
  assert.equal(recorded[0]?.tx, TX)
  assert.equal(recorded[0]?.tinybar, '1000000')
  assert.equal(recorded[0]?.payTo, PAY_TO)
})

test('the daily inference cap uses the baseline and does not pay or call the model', async () => {
  let direct = 0
  let paid = 0
  const capped = await applyPaidInference({
    dry: false,
    payTo: PAY_TO,
    priceTinybar: 1_000_000n,
    capTinybar: 10_000_000n,
    spentToday: 10_000_000n,
    spendable: 50_000_000n,
    askDirect: async () => {
      direct += 1
      return { answer: answer(), error: null }
    },
    askPaid: async () => {
      paid += 1
      return { answer: answer(), error: null, payment: { tx: TX, tinybar: '1000000', payTo: PAY_TO } }
    },
  })
  assert.equal(capped.decidedBy, 'baseline')
  assert.equal(capped.answer, null)
  assert.match(capped.error ?? '', /Daily inference cap/)
  assert.equal(capped.inference.status, 'skipped')
  assert.equal(direct, 0)
  assert.equal(paid, 0)

  const reserve = await applyPaidInference({
    dry: false,
    payTo: PAY_TO,
    priceTinybar: 1_000_000n,
    capTinybar: 10_000_000n,
    spentToday: 0n,
    spendable: 999_999n,
    askDirect: async () => {
      direct += 1
      return { answer: answer(), error: null }
    },
    askPaid: async () => {
      paid += 1
      return { answer: answer(), error: null, payment: null }
    },
  })
  assert.equal(reserve.decidedBy, 'baseline')
  assert.match(reserve.error ?? '', /fee reserve/)
  assert.equal(direct, 0)
  assert.equal(paid, 0)
})

test('a down facilitator falls back to the baseline with no free model call', async () => {
  let direct = 0
  const decision = await applyPaidInference({
    dry: false,
    payTo: PAY_TO,
    priceTinybar: 1_000_000n,
    capTinybar: 10_000_000n,
    spentToday: 0n,
    spendable: 50_000_000n,
    askDirect: async () => {
      direct += 1
      return { answer: answer(), error: null }
    },
    askPaid: async () => ({ answer: null, error: 'The x402 facilitator is unavailable.', payment: null }),
  })
  assert.equal(decision.decidedBy, 'baseline')
  assert.equal(decision.inference.status, 'unpaid')
  assert.match(decision.error ?? '', /facilitator is unavailable/)
  assert.equal(direct, 0)

  let models = 0
  const down = facilitator({
    supported: () => {
      throw new Error('facilitator down')
    },
  })
  const response = await handleInference(request(), {
    env,
    facilitator: down.client,
    room: async () => ({ ok: true }),
    model: async () => {
      models += 1
      return { answer: answer(), error: null }
    },
  })
  assert.equal(response.status, 503)
  assert.equal(models, 0)
  assert.equal(down.calls.settle, 0)
})

test('a dry run does not pay and a paid decision is on the HCS line', async () => {
  let paid = 0
  const dry = await applyPaidInference({
    dry: true,
    payTo: PAY_TO,
    priceTinybar: 1_000_000n,
    capTinybar: 10_000_000n,
    spentToday: 0n,
    spendable: 50_000_000n,
    askDirect: async () => ({ answer: answer(), error: null }),
    askPaid: async () => {
      paid += 1
      return { answer: null, error: 'paid', payment: null }
    },
  })
  assert.equal(paid, 0)
  assert.equal(dry.decidedBy, 'model')
  assert.equal(dry.inference.status, 'unpaid (dry run)')

  const text = buildDecisionMessage({
    action: 'buy',
    hbarTinybar: 50_000_000n,
    tokenOut: '0.0.5449',
    amountOut: '1',
    tx: '0xabc',
    hbarUsd: 0.05,
    spot: 0.05,
    avg7: 0.05,
    avg30: 0.05,
    vol: 0.01,
    drawdown: 0,
    poolSpot: 0.6,
    baseline: 'buy',
    model: 'buy',
    source: 'model',
    decidedBy: 'model',
    modelName: 'test-model',
    reasoning: 'Paid thinking. '.repeat(40),
    guard: 'Within caps.',
    inference: { status: 'paid', tx: TX, tinybar: '1000000', payTo: PAY_TO },
  })
  assert.equal(text.includes('\n'), false)
  assert.ok(text.length <= 1000)
  const parsed = JSON.parse(text) as { inference?: { status?: string; tx?: string; tinybar?: string; payTo?: string } }
  assert.equal(parsed.inference?.status, 'paid')
  assert.equal(parsed.inference?.tx, TX)
  assert.equal(parsed.inference?.tinybar, '1000000')
  assert.equal(parsed.inference?.payTo, PAY_TO)
})
