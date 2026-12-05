import 'server-only'

import { gateway, generateText } from 'ai'
import { LUCHO_MODEL } from '../agent/persona'
import { DECISION_TIMEOUT_MS, decisionModels, decisionPrompt, firstModelAnswer, parseDecisionText } from './ask'
import { guardProposal, type Caps, type Guarded } from './guard'
import { baselineBuy, type BaselineBuy } from './math'
import type { PublicSignal } from './types'
import { formatTinybar, publicError } from './units'

export type Choice = {
  baseline: BaselineBuy
  model: { action: 'buy' | 'skip'; amount: bigint; reasoning: string; source: 'model' | 'baseline'; confidence: number; signalsUsed: string[] }
  guarded: Guarded
  modelError: string | null
  decidedBy: 'model' | 'baseline'
  modelName: string | null
}

function modelFromBaseline(baseline: BaselineBuy, note: string): Choice['model'] {
  return {
    action: baseline.action,
    amount: baseline.amount,
    reasoning: note,
    source: 'baseline',
    confidence: baseline.action === 'buy' ? 0.5 : 0.4,
    signalsUsed: ['spot', 'avg30', 'vol', 'drawdown'],
  }
}

export async function chooseDca(input: {
  signal: PublicSignal
  caps: Caps
  monthlyHbar: string
  abortSignal?: AbortSignal
}): Promise<Choice> {
  const baseline = baselineBuy({
    available: input.caps.available,
    spot: input.signal.spot,
    avg30: input.signal.avg30 || input.signal.spot,
    vol: input.signal.vol,
    drawdown: input.signal.drawdown,
  })
  const text = decisionPrompt({
    maxPerBuy: input.caps.maxPerBuy.toString(),
    leftToday: (input.caps.maxPerDay - input.caps.spentToday).toString(),
    available: input.caps.available.toString(),
    availableHbar: formatTinybar(input.caps.available),
    slippageBps: input.caps.maxSlippageBps,
    baselineAction: baseline.action,
    baselineTinybar: baseline.amount.toString(),
    baselineHbar: formatTinybar(baseline.amount),
    baselineReason: baseline.reason,
    spot: input.signal.spot,
    avg7: input.signal.avg7,
    avg30: input.signal.avg30,
    vol: input.signal.vol,
    drawdown: input.signal.drawdown,
    poolSpot: input.signal.poolSpot,
  })
  const errors: string[] = []
  const answered = await firstModelAnswer({
    models: decisionModels(LUCHO_MODEL, process.env.AI_GATEWAY_FALLBACK_MODEL),
    onError: (modelId, error) => {
      const message = `${modelId}: ${publicError(error)}`.slice(0, 180)
      console.error('hedera dca model failed', message)
      errors.push(message)
    },
    run: async (modelId) => {
      const timeout = AbortSignal.timeout(DECISION_TIMEOUT_MS)
      const result = await generateText({
        model: gateway(modelId),
        prompt: text,
        maxRetries: 0,
        abortSignal: input.abortSignal ? AbortSignal.any([input.abortSignal, timeout]) : timeout,
      })
      return parseDecisionText(result.text || '')
    },
  })
  const model = answered
    ? {
      action: answered.value.action,
      amount: answered.value.amount,
      reasoning: answered.value.reasoning || baseline.reason,
      source: 'model' as const,
      confidence: answered.value.confidence,
      signalsUsed: answered.value.signalsUsed,
    }
    : modelFromBaseline(baseline, `The model was unavailable, so this is the baseline. ${baseline.reason}`)
  const modelError = answered ? null : errors.join(' | ').slice(0, 400) || null
  const guarded = guardProposal({
    action: model.action,
    token: 'USDC',
    amount: model.amount,
    maxSlippageBps: input.caps.maxSlippageBps,
    confidence: model.confidence,
    reasoning: model.reasoning,
    signalsUsed: model.signalsUsed,
  }, input.caps)
  return {
    baseline,
    model,
    guarded,
    modelError,
    decidedBy: answered ? 'model' : 'baseline',
    modelName: answered?.model ?? null,
  }
}
