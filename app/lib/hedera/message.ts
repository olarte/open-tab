/** One-line HCS decision. Same keys as the smoke swap, plus the decision fields. */

import type { InferenceReceipt } from './inference'
import { hbarInMessage } from './units'

export type DecisionMessage = {
  action: 'buy' | 'skip'
  hbarTinybar: bigint
  tokenOut: string
  amountOut: string | null
  tx: string | null
  hbarUsd: number
  spot: number
  avg7: number
  avg30: number
  vol: number
  drawdown: number
  poolSpot: number
  baseline: 'buy' | 'skip'
  model: 'buy' | 'skip'
  source: 'model' | 'baseline'
  decidedBy: 'model' | 'baseline'
  modelName: string | null
  reasoning: string
  guard: string
  inference?: InferenceReceipt
}

function round(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.round(value * 1e6) / 1e6
}

export function buildDecisionMessage(input: DecisionMessage): string {
  const body = {
    v: 1,
    agent: 'lucho',
    action: input.action,
    venue: 'saucerswap-v1',
    hbarIn: hbarInMessage(input.hbarTinybar),
    tokenOut: input.tokenOut,
    amountOut: input.amountOut,
    tx: input.tx,
    signals: {
      hbarUsd: round(input.hbarUsd),
      spot: round(input.spot),
      avg7: round(input.avg7),
      avg30: round(input.avg30),
      vol: round(input.vol),
      drawdown: round(input.drawdown),
      poolSpot: round(input.poolSpot),
    },
    decision: {
      baseline: input.baseline,
      model: input.model,
      source: input.source,
      decidedBy: input.decidedBy,
      modelName: input.modelName ? input.modelName.slice(0, 80) : null,
    },
    reasoning: input.reasoning.replace(/\s+/g, ' ').trim().slice(0, 180),
    guard: input.guard.replace(/\s+/g, ' ').trim().slice(0, 120),
    ...(input.inference
      ? {
        inference: {
          status: input.inference.status,
          tx: input.inference.tx,
          tinybar: input.inference.tinybar,
          payTo: input.inference.payTo,
        },
      }
      : {}),
  }
  let text = JSON.stringify(body)
  if (text.length > 1000) {
    body.reasoning = body.reasoning.slice(0, 80)
    text = JSON.stringify(body)
  }
  return text
}
