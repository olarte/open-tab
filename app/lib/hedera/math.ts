/** Price stats and the deterministic DCA size. No network and no model. */

const BASE_BPS = 2500
export const MIN_BUY_TINYBAR = 10_000_000n

export type PriceStats = {
  spot: number
  avg7: number
  avg30: number
  vol: number
  drawdown: number
}

export type BaselineBuy = {
  action: 'buy' | 'skip'
  amount: bigint
  reason: string
}

function mean(rows: number[]): number {
  if (!rows.length) return 0
  return rows.reduce((sum, value) => sum + value, 0) / rows.length
}

/** Daily closes, oldest first. Volatility is the standard deviation of daily log returns. */
export function summarizePrices(closes: number[]): PriceStats {
  const values = closes.filter((value) => Number.isFinite(value) && value > 0)
  if (!values.length) return { spot: 0, avg7: 0, avg30: 0, vol: 0, drawdown: 0 }
  const window = values.slice(-30)
  const spot = window[window.length - 1] ?? 0
  const high = Math.max(...window)
  const returns: number[] = []
  for (let i = 1; i < window.length; i += 1) {
    const prev = window[i - 1] ?? 0
    const next = window[i] ?? 0
    if (prev > 0 && next > 0) returns.push(Math.log(next / prev))
  }
  let vol = 0
  if (returns.length) {
    const avg = mean(returns)
    const variance = returns.reduce((sum, value) => sum + (value - avg) ** 2, 0) / returns.length
    vol = Math.sqrt(variance)
  }
  return {
    spot,
    avg7: mean(window.slice(-7)),
    avg30: mean(window),
    vol,
    drawdown: high > 0 ? Math.max(0, (high - spot) / high) : 0,
  }
}

/**
 * Start at 25% of available savings.
 * Up to double that when spot is 20% or more under the 30 day average.
 * Scale down as spot rises, and skip at 15% or more above the average.
 * Halve the buy when daily realized vol is at least 4%, and cut it to a quarter at 8%.
 * A drawdown of 25% or more adds 10%.
 */
export function baselineBuy(input: {
  available: bigint
  spot: number
  avg30: number
  vol: number
  drawdown: number
}): BaselineBuy {
  if (!(input.spot > 0) || !(input.avg30 > 0) || input.available < MIN_BUY_TINYBAR) {
    return {
      action: 'skip',
      amount: 0n,
      reason: 'No usable price, or less than 0.1 HBAR is available, so the baseline skips.',
    }
  }
  const gap = (input.avg30 - input.spot) / input.avg30
  if (gap <= -0.15) {
    return {
      action: 'skip',
      amount: 0n,
      reason: 'Spot is at least 15% above the 30 day average, so the baseline skips.',
    }
  }
  let scale = gap > 0 ? 1 + Math.min(1, gap / 0.2) : Math.max(0, 1 + gap / 0.15)
  if (input.vol >= 0.08) scale *= 0.25
  else if (input.vol >= 0.04) scale *= 0.5
  if (input.drawdown >= 0.25) scale *= 1.1
  const bps = Math.min(10_000, Math.max(0, Math.round(BASE_BPS * scale)))
  const amount = (input.available * BigInt(bps)) / 10_000n
  if (amount < MIN_BUY_TINYBAR) {
    return { action: 'skip', amount: 0n, reason: 'The baseline size is under 0.1 HBAR, so it skips.' }
  }
  const place = gap > 0.02 ? 'below' : gap < -0.02 ? 'above' : 'near'
  const volNote = input.vol >= 0.08
    ? ' Volatility is high, so the size is cut to a quarter.'
    : input.vol >= 0.04
      ? ' Volatility is elevated, so the size is cut in half.'
      : ''
  const dip = input.drawdown >= 0.25 ? ' The price is well off the recent high, so the size is a little larger.' : ''
  return {
    action: 'buy',
    amount,
    reason: `Spot is ${place} the 30 day average, so the baseline buys ${(bps / 100).toFixed(1)}% of available savings.${volNote}${dip}`,
  }
}

/**
 * Hourly closes, oldest first. The 7 and 30 day averages use 24 closes per day.
 * Volatility is the hourly log-return deviation scaled by sqrt(24), so the
 * baseline's 4% and 8% cuts still describe about one day of movement.
 */
export function summarizeHourly(closes: number[], hoursPerDay = 24): PriceStats {
  const values = closes.filter((value) => Number.isFinite(value) && value > 0)
  if (!values.length) return { spot: 0, avg7: 0, avg30: 0, vol: 0, drawdown: 0 }
  const day = Math.max(1, Math.round(hoursPerDay))
  const recent = values.slice(-30 * day)
  const spot = values[values.length - 1] ?? 0
  const high = Math.max(...recent)
  const returns: number[] = []
  for (let i = 1; i < recent.length; i += 1) {
    const prev = recent[i - 1] ?? 0
    const next = recent[i] ?? 0
    if (prev > 0 && next > 0) returns.push(Math.log(next / prev))
  }
  let hourly = 0
  if (returns.length) {
    const avg = mean(returns)
    const variance = returns.reduce((sum, value) => sum + (value - avg) ** 2, 0) / returns.length
    hourly = Math.sqrt(variance)
  }
  return {
    spot,
    avg7: mean(values.slice(-7 * day)),
    avg30: mean(recent),
    vol: hourly * Math.sqrt(day),
    drawdown: high > 0 ? Math.max(0, (high - spot) / high) : 0,
  }
}
