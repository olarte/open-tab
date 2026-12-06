export type TargetSlice = {
  symbol: string
  label: string
  pct: number
  color: string
}

/**
 * Ideal mix for the pitch. Tokenized stocks trade on Hedera mainnet via
 * SaucerSwap. The testnet account holds HBAR and USDC only.
 */
export const targetPortfolio: TargetSlice[] = [
  { symbol: 'USDC', label: 'USDC savings', pct: 40, color: '#0f766e' },
  { symbol: 'SPY', label: 'SPY', pct: 20, color: '#1d4ed8' },
  { symbol: 'NVDA', label: 'NVDA', pct: 15, color: '#15803d' },
  { symbol: 'AAPL', label: 'AAPL', pct: 10, color: '#0369a1' },
  { symbol: 'TSLA', label: 'TSLA', pct: 10, color: '#b45309' },
  { symbol: 'HBAR', label: 'HBAR', pct: 5, color: '#6d28d9' },
]

export type ActualSplit = {
  hbarPct: number
  usdcPct: number
  hbarValue: number
  total: number
}

/** Live HBAR and USDC, valued in dollars at the mirror HBAR/USD rate. */
export function actualSplit(hbar: number, usdc: number, hbarUsd: number): ActualSplit | null {
  if (!(hbarUsd > 0) || !Number.isFinite(hbar) || !Number.isFinite(usdc) || hbar < 0 || usdc < 0) return null
  const hbarValue = hbar * hbarUsd
  const total = hbarValue + usdc
  if (!(total > 0)) return null
  return {
    hbarPct: (hbarValue / total) * 100,
    usdcPct: (usdc / total) * 100,
    hbarValue,
    total,
  }
}
