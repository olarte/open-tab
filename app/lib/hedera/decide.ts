import 'server-only'

import { decisionPrompt } from './ask'
import { guardProposal, type Caps, type Guarded } from './guard'
import { applyPaidInference, inferenceConfig, type InferenceReceipt } from './inference'
import { payForDecision } from './inference-client'
import { baselineBuy, type BaselineBuy } from './math'
import { askDecisionModel } from './model'
import type { PublicSignal } from './types'
import { formatTinybar } from './units'

export type Choice = {
  baseline: BaselineBuy
  model: { action: 'buy' | 'skip'; amount: bigint; reasoning: string; source: 'model' | 'baseline'; confidence: number; signalsUsed: string[] }
  guarded: Guarded
  modelError: string | null
  decidedBy: 'model' | 'baseline'
  modelName: string | null
  inference: InferenceReceipt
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
  dry?: boolean
  /** Tinybars already paid for inference today. Separate from the swap cap. */
  inferenceSpentToday?: bigint
  /** HBAR left after the fee reserve. The swap cap does not apply to this. */
  spendable?: bigint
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
  const config = inferenceConfig()
  const paid = await applyPaidInference({
    dry: input.dry === true,
    payTo: config.payTo,
    priceTinybar: config.priceTinybar,
    capTinybar: config.capTinybar,
    spentToday: input.inferenceSpentToday ?? 0n,
    spendable: input.spendable ?? input.caps.available,
    askDirect: () => askDecisionModel(text, input.abortSignal),
    askPaid: () => payForDecision(text, input.abortSignal),
  })
  const note = paid.answer
    ? paid.answer.reasoning || baseline.reason
    : paid.inference.status === 'paid'
      ? `The payment settled, but the model did not answer, so this is the baseline. ${baseline.reason}`
      : paid.error
        ? `${paid.error} This is the baseline. ${baseline.reason}`
        : `The model was unavailable, so this is the baseline. ${baseline.reason}`
  const model = paid.answer
    ? {
      action: paid.answer.action,
      amount: paid.answer.amount,
      reasoning: note,
      source: 'model' as const,
      confidence: paid.answer.confidence,
      signalsUsed: paid.answer.signalsUsed,
    }
    : modelFromBaseline(baseline, note)
  const modelError = paid.answer ? null : (paid.error || 'The model did not answer.').slice(0, 400)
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
    decidedBy: paid.decidedBy,
    modelName: paid.answer?.modelName ?? null,
    inference: paid.inference,
  }
}
