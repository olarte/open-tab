/** How the Hedera decision asks the model. No network. */

import { parseModelAmount } from './units'

/** One attempt. A timeout here tries the fallback model once before the baseline. */
export const DECISION_TIMEOUT_MS = 25_000

export function decisionModels(primary: string, fallback: string | undefined): string[] {
  const next = fallback?.trim()
  if (!next || next === primary) return [primary]
  return [primary, next]
}

export function decisionPrompt(input: {
  maxPerBuy: string
  leftToday: string
  available: string
  availableHbar: string
  slippageBps: number
  baselineAction: 'buy' | 'skip'
  baselineTinybar: string
  baselineHbar: string
  baselineReason: string
  spot: number
  avg7: number
  avg30: number
  vol: number
  drawdown: number
  poolSpot: number
}): string {
  const n = (value: number) => (Number.isFinite(value) ? String(Math.round(value * 1e6) / 1e6) : '0')
  return [
    'Reply with one JSON object and no other text.',
    '{"action":"buy" or "skip","amountIn":"<HBAR such as 0.25, or tinybars>","confidence":0.5,"reasoning":"one sentence","signals_used":["spot","avg30","vol"]}',
    '1 HBAR is 100000000 tinybars. Do not exceed the caps.',
    `Per buy ${input.maxPerBuy} tinybars. Left today ${input.leftToday}. Available ${input.available} tinybars (${input.availableHbar} HBAR). Slippage ${input.slippageBps} bps.`,
    `Baseline: ${input.baselineAction} ${input.baselineTinybar} tinybars (${input.baselineHbar} HBAR). ${input.baselineReason}`,
    `HBAR/USD spot ${n(input.spot)}, 7d ${n(input.avg7)}, 30d ${n(input.avg30)}, vol ${n(input.vol)}, drawdown ${n(input.drawdown)}.`,
    `Pool rate ${n(input.poolSpot)} is the swap venue, not the size. You may differ from the baseline. Say why in reasoning.`,
  ].join('\n')
}

export type ParsedDecision = {
  action: 'buy' | 'skip'
  amount: bigint
  reasoning: string
  confidence: number
  signalsUsed: string[]
}

export function parseDecisionText(raw: string): ParsedDecision {
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('The model did not return JSON.')
  const parsed = JSON.parse(raw.slice(start, end + 1)) as Record<string, unknown>
  const action = parsed.action === 'buy' || parsed.action === 'skip' ? parsed.action : null
  if (!action) throw new Error('The model did not return JSON.')
  const amount = parseModelAmount(parsed.amountIn) ?? 0n
  const signals = Array.isArray(parsed.signals_used)
    ? parsed.signals_used.filter((item): item is string => typeof item === 'string').slice(0, 6)
    : []
  const reasoning = typeof parsed.reasoning === 'string' ? parsed.reasoning.replace(/\s+/g, ' ').trim().slice(0, 500) : ''
  return {
    action,
    amount,
    reasoning,
    confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 0.5,
    signalsUsed: signals.length ? signals : ['spot', 'avg30', 'vol'],
  }
}

/** Try each model once. The first answer wins. A timeout or any other error moves to the next model. */
export async function firstModelAnswer<T>(options: {
  models: string[]
  run: (model: string) => Promise<T>
  onError?: (model: string, error: unknown) => void
}): Promise<{ model: string; value: T } | null> {
  for (const model of options.models) {
    try {
      return { model, value: await options.run(model) }
    } catch (error) {
      options.onError?.(model, error)
    }
  }
  return null
}
