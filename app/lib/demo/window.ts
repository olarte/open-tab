/** How far the first poll looks back. Later polls continue from the cursor. */
export const DEMO_LOOKBACK = 500n
/** A poll never walks back to a deploy block. */
export const DEMO_MAX_SPAN = 2_000n

export function parseBlockParam(value: string | null): bigint | null {
  if (!value || !/^\d+$/.test(value)) return null
  return BigInt(value)
}

/**
 * First poll uses the latest 500 blocks, or `since` when it is set.
 * A span wider than 2,000 blocks is pulled up to the tip.
 * After that, the cursor moves forward and only new blocks are read.
 */
export function demoFromBlock(latest: bigint, since: bigint | null, cursor: bigint | null): bigint {
  const floor = latest > DEMO_MAX_SPAN ? latest - DEMO_MAX_SPAN : 0n
  if (cursor !== null) {
    const next = cursor + 1n
    if (next > latest) return latest
    return next < floor ? floor : next
  }
  let from = latest > DEMO_LOOKBACK ? latest - DEMO_LOOKBACK : 0n
  if (since !== null && since >= 0n) from = since
  if (from < floor) from = floor
  if (from > latest) from = latest
  return from
}

/** Reverted payments are checked on new blocks, and on the last few blocks of the first poll. */
export function revertFromBlock(logFrom: bigint, to: bigint, firstLoad: boolean): bigint {
  if (!firstLoad) return logFrom
  const recent = to > 8n ? to - 8n : 0n
  return recent > logFrom ? recent : logFrom
}
