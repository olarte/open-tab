/** Shapes shared by the decision, the API, and the Hedera page. */

import type { InferenceReceipt } from './inference'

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
  /** Latest synthetic pool conversion. The swap venue, not the size. */
  poolSpot: number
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
  /** Why the model call failed, when the baseline was used instead. */
  modelError: string | null
  /** Who produced the action the guard applied. */
  decidedBy: 'model' | 'baseline'
  /** Gateway model id when decidedBy is model. */
  modelName: string | null
  /** The x402 payment for this decision, when the run went through inference. */
  inference?: InferenceReceipt | null
  /** False when the decision finished and the ledger write did not. */
  ledgerSaved: boolean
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
  decidedBy?: 'model' | 'baseline'
  modelName?: string | null
  inference?: InferenceReceipt | null
}

export type HcsEntry = {
  sequence: number
  at: string
  text: string
  parsed: Record<string, unknown> | null
  payer: string | null
  hashscan: string | null
}

export type ReferenceQuote = {
  hbarIn: string
  usdcOut: string | null
  raw: string | null
  error: string | null
}
