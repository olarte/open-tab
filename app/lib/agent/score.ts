const USDC = 1_000000n

export type ScoreParts = {
  initial: bigint
  payments: bigint
  loans: bigint
  funding: bigint
  collateral: bigint
  aum: bigint
  total: bigint
}

export type ScoreCounts = {
  initial: bigint
  paymentCount: bigint
  paymentVolume: bigint
  repaidOnTime: bigint
  repaidLate: bigint
  defaults: bigint
  monthsSeen: bigint
  monthsFundedOnTime: bigint
  collateral: bigint
  assets: bigint
  creditLimit: bigint
}

function cap(value: bigint, max: bigint): bigint {
  return value > max ? max : value
}

function clamp(value: bigint): bigint {
  if (value <= 0n) return 0n
  if (value > 1000n) return 1000n
  return value
}

/**
 * The same arithmetic as AgentCover.scoreBreakdown.
 * Used when that view is missing and the public counters are still readable.
 */
export function scoreFromCounts(input: ScoreCounts): ScoreParts {
  const payments = cap(input.paymentCount, 100n) + cap(input.paymentVolume / (100n * USDC), 100n)
  let loans = cap(input.repaidOnTime * 20n, 200n)
  loans -= cap(input.repaidLate * 15n, 150n)
  loans -= cap(input.defaults * 200n, 600n)
  let funding = 0n
  if (input.monthsSeen > 0n) {
    const ratioBps = (input.monthsFundedOnTime * 10_000n) / input.monthsSeen
    funding = ((ratioBps - 5_000n) * 200n) / 10_000n
    funding += cap(input.monthsFundedOnTime * 10n, 50n)
  }
  const collateral = cap(input.collateral / (10n * USDC), 150n)
  let aum = cap(input.assets / (5n * USDC), 150n)
  if (input.creditLimit > 0n && input.assets >= input.creditLimit) aum += 50n
  const total = clamp(input.initial + payments + loans + funding + collateral + aum)
  return { initial: input.initial, payments, loans, funding, collateral, aum, total }
}

export function formatScore(parts: ScoreParts): string {
  const signed = (value: bigint) => (value > 0n ? `+${value.toString()}` : value.toString())
  return `Score ${parts.total.toString()}. Initial ${parts.initial.toString()}, payments ${signed(parts.payments)}, loans ${signed(parts.loans)}, funding ${signed(parts.funding)}, collateral ${signed(parts.collateral)}, aum ${signed(parts.aum)}.`
}
