/** Shapes shared by the decision, the API, and the Hedera page. */

export type PublicSignal = {
  symbol: string
  tokenId: string
  spot: number
  avg7: number
  avg30: number
  vol: number
  drawdown: number
  hbarUsd: number
  closes: number[]
  source: string
  stale: boolean
  note: string
}

export type SideDecision = {
  action: 'buy' | 'skip'
  amountInTinybar: string
  reason: string
  source?: 'model' | 'baseline'
}

export type DcaRun = {
  ok: boolean
  dryRun: boolean
  status: 'skipped' | 'quoted' | 'awaiting_approval' | 'sent' | 'failed'
  summary: string
  action: 'buy' | 'skip'
  token: string
  amountInTinybar: string
  amountInHbar: string
  maxSlippageBps: number
  confidence: number
  reasoning: string
  signalsUsed: string[]
  baseline: SideDecision
  model: SideDecision
  guard: string
  quoteOut: string | null
  quoteOutDisplay: string | null
  txHash: string | null
  hashscan: string | null
  hcs: { status: string; sequence: string | null; topic: string | null; hashscan: string | null }
  signal: PublicSignal | null
  caps: {
    maxPerBuyHbar: string
    maxPerDayHbar: string
    spentTodayHbar: string
    monthlyBudgetHbar: string
    maxSlippageBps: number
    availableHbar: string
    savingsSource: string
    requireApproval: boolean
  }
  at: string
}

export type PendingSwap = {
  createdAt: string
  amountTinybar: string
  maxSlippageBps: number
  reasoning: string
  confidence: number
  signalsUsed: string[]
  baseline: SideDecision
  model: SideDecision
  guard: string
}

export type HcsEntry = {
  sequence: number
  at: string
  text: string
  parsed: Record<string, unknown> | null
  payer: string | null
}

export type ReferenceQuote = {
  hbarIn: string
  usdcOut: string | null
  raw: string | null
  error: string | null
}
