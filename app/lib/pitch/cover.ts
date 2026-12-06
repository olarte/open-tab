/**
 * Integer quote math from AgentCover.
 * Rate tiers, max cover, and the 1-unit premium floor match `_rate`,
 * `maxCoverageOf`, and `_premium`. One on-time repayment matches
 * `releaseCoverage` plus the loans term in `scoreBreakdown`: +20, capped at 200
 * on that term, with the total clamped at 1000.
 *
 * This does not see the pool. On chain, a quote is also refused unless the
 * agent is registered and `totalAssets + premium >= activeCoverage + amount`.
 * A passing premium is added to pool assets. That is the families' earning.
 */

export const MIN_INSURABLE_SCORE = 250
export const MAX_SCORE = 1000
export const ON_TIME_POINTS = 20
export const ON_TIME_CAP = 200

export type CoverQuote = {
  insurable: boolean
  rateBps: number
  premium: bigint
  maxCover: bigint
  covered: bigint
  toPool: bigint
}

/** 800+ is 25 bps, 600+ is 50, 400+ is 100, 250+ is 200, and below 250 is 0. */
export function premiumBps(score: number): number {
  if (score >= 800) return 25
  if (score >= 600) return 50
  if (score >= 400) return 100
  if (score >= MIN_INSURABLE_SCORE) return 200
  return 0
}

export function maxCoverUnits(creditLimit: bigint, score: number): bigint {
  if (score <= 0 || creditLimit <= 0n) return 0n
  return (creditLimit * BigInt(score)) / BigInt(MAX_SCORE)
}

/** `amount * bps / 10000`, or 1 unit when a non-zero rate would round to zero. */
export function premiumUnits(amount: bigint, rateBps: number): bigint {
  if (amount <= 0n || rateBps <= 0) return 0n
  const premium = (amount * BigInt(rateBps)) / 10_000n
  return premium === 0n ? 1n : premium
}

export function quotePolicy(input: { score: number; amount: bigint; creditLimit: bigint }): CoverQuote {
  const rateBps = premiumBps(input.score)
  const maxCover = maxCoverUnits(input.creditLimit, input.score)
  const rawPremium = premiumUnits(input.amount, rateBps)
  const scoreOk = input.score >= MIN_INSURABLE_SCORE
  const fits = input.amount > 0n && input.amount <= maxCover
  const insurable = scoreOk && fits && rawPremium > 0n
  const premium = insurable ? rawPremium : 0n
  return {
    insurable,
    rateBps,
    premium,
    maxCover,
    covered: insurable ? input.amount : 0n,
    toPool: premium,
  }
}

/**
 * The total after one on-time repayment, ignoring the 200-point cap on the
 * repayment term because a bare score does not say how much of it is already
 * repayment points. The total still cannot pass 1000.
 */
export function scoreAfterOneOnTimeRepayment(score: number): { score: number; added: number } {
  const next = Math.min(MAX_SCORE, Math.max(0, score) + ON_TIME_POINTS)
  return { score: next, added: next - Math.max(0, score) }
}

export function formatBps(bps: number): string {
  if (bps <= 0) return '—'
  const whole = Math.floor(bps / 100)
  const frac = bps % 100
  if (frac === 0) return `${whole}%`
  return `${whole}.${frac.toString().padStart(2, '0')}%`
}

export function usdcUnits(dollars: number): bigint {
  return BigInt(dollars) * 1_000000n
}
