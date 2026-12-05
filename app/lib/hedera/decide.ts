import 'server-only'

import { gateway, generateText } from 'ai'
import { LUCHO_MODEL } from '../agent/persona'
import { withModelRetry } from '../agent/retry'
import { getMemoryStore, summarizeFamily } from '../agent/memory/store'
import { guardProposal, type Caps, type Guarded } from './guard'
import { baselineBuy, type BaselineBuy } from './math'
import type { PublicSignal } from './types'
import { formatTinybar, parseModelAmount, publicError } from './units'

export type Choice = {
  baseline: BaselineBuy
  model: { action: 'buy' | 'skip'; amount: bigint; reasoning: string; source: 'model' | 'baseline'; confidence: number; signalsUsed: string[] }
  guarded: Guarded
  modelError: string | null
}

function threeSentences(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (!clean) return ''
  return clean.split(/(?<=[.!?])\s+/).slice(0, 3).join(' ').slice(0, 500)
}

async function householdGoals(): Promise<string> {
  try {
    const memory = await getMemoryStore().load('casaolarte')
    return summarizeFamily(memory).slice(0, 800)
  } catch {
    return ''
  }
}

function prompt(input: {
  signal: PublicSignal
  baseline: BaselineBuy
  caps: Caps
  goals: string
  monthly: string
}): string {
  const { signal, baseline, caps } = input
  return `You are Lucho deciding one Hedera testnet DCA buy of USDC for the CasaOlarte household.
The swap, if you buy, spends HBAR on SaucerSwap V1 for USDC (0.0.5449). Testnet pool prices are synthetic.
Return one JSON object and nothing else:
{"action":"buy" or "skip","token":"USDC","amountIn":"<tinybars, or an HBAR decimal such as 0.25>","maxSlippageBps":${caps.maxSlippageBps},"confidence":0.0,"reasoning":"1 to 3 plain sentences","signals_used":["spot","avg30","vol"]}

100000000 tinybars is 1 HBAR. Do not exceed the caps.
Per-buy cap: ${caps.maxPerBuy.toString()} tinybars (${formatTinybar(caps.maxPerBuy)} HBAR).
Left today: ${(caps.maxPerDay - caps.spentToday).toString()} tinybars.
Available for this buy: ${caps.available.toString()} tinybars (${formatTinybar(caps.available)} HBAR).
Month budget for this testnet wallet: ${input.monthly} HBAR.
Max slippage: ${caps.maxSlippageBps} bps.

Baseline you may deviate from, and the reasoning must say why if you do:
action ${baseline.action}, amount ${baseline.amount.toString()} tinybars (${formatTinybar(baseline.amount)} HBAR). ${baseline.reason}

Size the buy from the mirror-node HBAR/USD rate, not from the pool.
HBAR/USD spot ${signal.spot}, 7 day average ${signal.avg7}, 30 day average ${signal.avg30}, daily volatility ${signal.vol}, drawdown ${signal.drawdown}.
Synthetic pool conversion (the swap venue, do not size from this): ${signal.poolSpot || 'unavailable'}.
Source: ${signal.source}.${signal.stale ? ' The price cache is stale.' : ''}

Household notes:
${input.goals || 'No household notes yet.'}`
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
}): Promise<Choice> {
  const baseline = baselineBuy({
    available: input.caps.available,
    spot: input.signal.spot,
    avg30: input.signal.avg30 || input.signal.spot,
    vol: input.signal.vol,
    drawdown: input.signal.drawdown,
  })
  const goals = await householdGoals()
  const text = prompt({ signal: input.signal, baseline, caps: input.caps, goals, monthly: input.monthlyHbar })
  let model = modelFromBaseline(baseline, `The model was unavailable, so this is the baseline. ${baseline.reason}`)
  let modelError: string | null = null
  const fallback = process.env.AI_GATEWAY_FALLBACK_MODEL
  try {
    const result = await withModelRetry({
      model: LUCHO_MODEL,
      fallback,
      shouldRetry: () => true,
      run: (modelId) => generateText({
        model: gateway(modelId),
        prompt: text,
        maxRetries: 0,
        abortSignal: AbortSignal.timeout(12_000),
      }),
    })
    const raw = result.text || ''
    const start = raw.indexOf('{')
    const end = raw.lastIndexOf('}')
    if (start < 0 || end <= start) throw new Error('The model did not return JSON.')
    const parsed = JSON.parse(raw.slice(start, end + 1)) as Record<string, unknown>
    const action = parsed.action === 'buy' || parsed.action === 'skip' ? parsed.action : 'skip'
    const amount = parseModelAmount(parsed.amountIn) ?? 0n
    const signals = Array.isArray(parsed.signals_used)
      ? parsed.signals_used.filter((item): item is string => typeof item === 'string')
      : []
    model = {
      action,
      amount,
      reasoning: threeSentences(typeof parsed.reasoning === 'string' ? parsed.reasoning : '') || baseline.reason,
      source: 'model',
      confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 0.5,
      signalsUsed: signals.length ? signals : ['spot', 'avg30', 'vol'],
    }
  } catch (error) {
    modelError = `${LUCHO_MODEL}: ${publicError(error)}`.slice(0, 240)
    console.error('hedera dca model failed', modelError)
    model = modelFromBaseline(baseline, `The model was unavailable, so this is the baseline. ${baseline.reason}`)
  }
  const guarded = guardProposal({
    action: model.action,
    token: 'USDC',
    amount: model.amount,
    maxSlippageBps: input.caps.maxSlippageBps,
    confidence: model.confidence,
    reasoning: model.reasoning,
    signalsUsed: model.signalsUsed,
  }, input.caps)
  return { baseline, model, guarded, modelError }
}
