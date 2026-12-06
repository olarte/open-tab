/** The Gateway call the DCA and the paid inference route share. */

import { gateway, generateText } from 'ai'
import { LUCHO_MODEL } from '../agent/persona'
import { DECISION_TIMEOUT_MS, decisionModels, firstModelAnswer, parseDecisionText } from './ask'
import type { ModelAnswer } from './inference'
import { publicError } from './units'

export async function askDecisionModel(prompt: string, abortSignal?: AbortSignal): Promise<{
  answer: ModelAnswer | null
  error: string | null
}> {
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
        prompt,
        maxRetries: 0,
        abortSignal: abortSignal ? AbortSignal.any([abortSignal, timeout]) : timeout,
      })
      const parsed = parseDecisionText(result.text || '')
      return { ...parsed, modelName: modelId }
    },
  })
  if (!answered) {
    return { answer: null, error: errors.join(' | ').slice(0, 400) || 'The model did not answer.' }
  }
  return {
    answer: {
      action: answered.value.action,
      amount: answered.value.amount,
      reasoning: answered.value.reasoning,
      confidence: answered.value.confidence,
      signalsUsed: answered.value.signalsUsed,
      modelName: answered.value.modelName,
    },
    error: null,
  }
}
