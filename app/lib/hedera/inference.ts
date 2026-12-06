/** x402 price, cap, and the decision of whether a run may pay. No network and no key. */

import { formatTinybar } from './units'

export const X402_FACILITATOR_URL = 'https://x402.org/facilitator'
/** Used only when the primary facilitator does not advertise a Hedera fee payer. */
export const X402_FACILITATOR_FALLBACK_URL = 'https://api.testnet.blocky402.com'
export const HEDERA_X402_NETWORK = 'hedera:testnet'
/** HBAR. Passed as an amount object because the SDK rejects a dollar price for this asset. */
export const HBAR_ASSET = '0.0.0'
const DEFAULT_PRICE = 1_000_000n

export type InferenceReceipt = {
  status: 'paid' | 'unpaid (dry run)' | 'unconfigured' | 'skipped' | 'unpaid'
  tx: string | null
  tinybar: string | null
  payTo: string | null
}

export type InferenceConfig = {
  payTo: string | null
  priceTinybar: bigint
  capTinybar: bigint
  facilitatorUrl: string
  fallbackFacilitatorUrl: string
  network: typeof HEDERA_X402_NETWORK
  asset: typeof HBAR_ASSET
}

export type ModelAnswer = {
  action: 'buy' | 'skip'
  amount: bigint
  reasoning: string
  confidence: number
  signalsUsed: string[]
  modelName: string
}

type DirectResult = { answer: ModelAnswer | null; error: string | null }
type PaidResult = DirectResult & {
  payment: { tx: string; tinybar: string; payTo: string } | null
}

function tinybars(raw: string | undefined, fallback: bigint): bigint {
  const text = raw?.trim() ?? ''
  if (!/^\d+$/.test(text)) return fallback
  const value = BigInt(text)
  return value > 0n ? value : fallback
}

/** HBAR is not in the SDK's default-asset table, so the client has to allow 0.0.0 explicitly. */
export function hbarSpendControls(priceTinybar: bigint): {
  allowedAssets: { network: typeof HEDERA_X402_NETWORK; asset: typeof HBAR_ASSET; maxAmountPerPayment: string }[]
} {
  return {
    allowedAssets: [{ network: HEDERA_X402_NETWORK, asset: HBAR_ASSET, maxAmountPerPayment: priceTinybar.toString() }],
  }
}

export function inferenceConfig(env: Record<string, string | undefined> = process.env): InferenceConfig {
  const priceTinybar = tinybars(env.X402_INFERENCE_PRICE_TINYBARS, DEFAULT_PRICE)
  const payTo = env.X402_PAY_TO_ACCOUNT?.trim() || null
  return {
    payTo,
    priceTinybar,
    capTinybar: tinybars(env.X402_DAILY_INFERENCE_CAP_TINYBARS, priceTinybar * 10n),
    facilitatorUrl: env.X402_FACILITATOR_URL?.trim() || X402_FACILITATOR_URL,
    fallbackFacilitatorUrl: X402_FACILITATOR_FALLBACK_URL,
    network: HEDERA_X402_NETWORK,
    asset: HBAR_ASSET,
  }
}

/** Fee payer advertised by the facilitator. Never a constant in this repo. */
export function feePayerFromSupported(body: unknown, network = HEDERA_X402_NETWORK): string | null {
  if (!body || typeof body !== 'object') return null
  const kinds = (body as { kinds?: unknown }).kinds
  if (!Array.isArray(kinds)) return null
  for (const kind of kinds) {
    if (!kind || typeof kind !== 'object') continue
    const row = kind as { scheme?: unknown; network?: unknown; extra?: { feePayer?: unknown } }
    if (row.scheme === 'exact' && row.network === network && typeof row.extra?.feePayer === 'string' && row.extra.feePayer) {
      return row.extra.feePayer
    }
  }
  return null
}

export function inferenceSpentToday(
  saved: { inferenceDay?: string; inferenceSpentTinybar?: string },
  today = new Date().toISOString().slice(0, 10),
): bigint {
  if (saved.inferenceDay !== today) return 0n
  const raw = saved.inferenceSpentTinybar ?? '0'
  return /^\d+$/.test(raw) ? BigInt(raw) : 0n
}

/** Cap first, then the HBAR left above the fee reserve. `spendable` null skips the reserve check. */
export function inferenceRoom(input: {
  price: bigint
  cap: bigint
  spentToday: bigint
  spendable: bigint | null
}): { ok: true } | { ok: false; reason: string } {
  if (input.spentToday + input.price > input.cap) {
    return {
      ok: false,
      reason: `Daily inference cap reached (${formatTinybar(input.spentToday)} of ${formatTinybar(input.cap)} HBAR).`,
    }
  }
  if (input.spendable !== null && input.spendable < input.price) {
    return {
      ok: false,
      reason: `Not enough HBAR above the fee reserve to pay ${formatTinybar(input.price)} HBAR for inference.`,
    }
  }
  return { ok: true }
}

export function inferenceView(input: {
  payTo: string | null
  priceTinybar: bigint
  count: number
  totalTinybar: bigint
  latestTx: string | null
  network: string
}): {
  online: boolean
  priceHbar: string | null
  count: number | null
  totalHbar: string | null
  latestUrl: string | null
  payTo: string | null
} {
  const online = Boolean(input.payTo) || input.count > 0
  if (!online) {
    return { online: false, priceHbar: null, count: null, totalHbar: null, latestUrl: null, payTo: null }
  }
  const net = input.network === 'mainnet' ? 'mainnet' : 'testnet'
  return {
    online: true,
    priceHbar: `${formatTinybar(input.priceTinybar)} HBAR`,
    count: input.count,
    totalHbar: `${formatTinybar(input.totalTinybar)} HBAR`,
    latestUrl: input.latestTx ? `https://hashscan.io/${net}/transaction/${encodeURIComponent(input.latestTx)}` : null,
    payTo: input.payTo,
  }
}

const blank = (status: InferenceReceipt['status'], payTo: string | null): InferenceReceipt => ({
  status,
  tx: null,
  tinybar: null,
  payTo,
})

/**
 * Dry run and a missing payee call the model directly. Anything else pays or uses the baseline.
 * A payment failure does not get a free model call.
 */
export async function applyPaidInference(input: {
  dry: boolean
  payTo: string | null
  priceTinybar: bigint
  capTinybar: bigint
  spentToday: bigint
  spendable: bigint
  askDirect: () => Promise<DirectResult>
  askPaid: () => Promise<PaidResult>
}): Promise<{ answer: ModelAnswer | null; error: string | null; decidedBy: 'model' | 'baseline'; inference: InferenceReceipt }> {
  if (input.dry) {
    const direct = await input.askDirect()
    return {
      answer: direct.answer,
      error: direct.error,
      decidedBy: direct.answer ? 'model' : 'baseline',
      inference: blank('unpaid (dry run)', null),
    }
  }
  if (!input.payTo) {
    const direct = await input.askDirect()
    return {
      answer: direct.answer,
      error: direct.error,
      decidedBy: direct.answer ? 'model' : 'baseline',
      inference: blank('unconfigured', null),
    }
  }
  const room = inferenceRoom({
    price: input.priceTinybar,
    cap: input.capTinybar,
    spentToday: input.spentToday,
    spendable: input.spendable,
  })
  if (!room.ok) {
    return { answer: null, error: room.reason, decidedBy: 'baseline', inference: blank('skipped', input.payTo) }
  }
  const paid = await input.askPaid()
  const receipt: InferenceReceipt = paid.payment
    ? { status: 'paid', tx: paid.payment.tx, tinybar: paid.payment.tinybar, payTo: paid.payment.payTo }
    : blank('unpaid', input.payTo)
  if (!paid.answer) {
    return {
      answer: null,
      error: paid.error || 'The paid model did not answer.',
      decidedBy: 'baseline',
      inference: receipt,
    }
  }
  return { answer: paid.answer, error: null, decidedBy: 'model', inference: receipt }
}
