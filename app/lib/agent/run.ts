import 'server-only'

import { ToolLoopAgent, isStepCount } from 'ai'
import { resolveMode } from './guardrails'
import { dueSummary, essentialsDue } from './history/decode'
import { loadPurchases } from './history/read'
import { extractNeedsFromChatter } from './listen'
import { getMemoryStore, rememberNeed, summarizeFamily } from './memory/store'
import { LUCHO_MODEL, luchoInstructions } from './persona'
import { TURN_DEADLINE_MS } from './deadline'
import { withModelRetry } from './retry'
import { toolDomains } from './registry'
import { buildTools, type ToolContext } from './tools'
import type { LuchoTurn, RunLuchoInput } from './types'

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      () => {
        clearTimeout(timer)
        resolve(fallback)
      },
    )
  })
}

export async function runLucho(input: RunLuchoInput): Promise<LuchoTurn> {
  const text = input.text.trim().slice(0, 4000)
  const mode = resolveMode({
    channel: input.channel,
    requested: input.mode,
    isGroup: input.isGroup,
    text,
  })
  const householdId = input.householdId.trim() || 'casaolarte'
  const ctx: ToolContext = {
    householdId,
    mode,
    sourceText: text,
    recorded: [],
    traces: [],
    claimChainWrite: input.claimChainWrite,
  }
  const store = getMemoryStore()
  if (mode === 'listen') {
    const drafts = extractNeedsFromChatter(text, input.senderName || input.sender)
    for (const draft of drafts) {
      const saved = await rememberNeed(store, householdId, draft)
      if (saved.summary && !ctx.recorded.includes(saved.summary)) ctx.recorded.push(saved.summary)
    }
  }

  const memory = await store.load(householdId)
  const historyLoad = await withTimeout(loadPurchases(), 12_000, {
    purchases: [],
    error: 'Reading Checkout payments timed out. Try again in a moment.',
  })
  const due = historyLoad.error ? [] : dueSummary(essentialsDue(historyLoad.purchases))
  const sender = [input.senderName, input.sender].filter(Boolean).join(' ').slice(0, 120) || 'family'
  const instructions = luchoInstructions({
    channel: input.channel,
    mode,
    familySummary: summarizeFamily(memory, due),
    sender,
    userText: text,
    budgetNote: input.budgetNote,
  })
  const tools = buildTools(ctx)
  const history = (input.history ?? []).slice(-12).filter((turn) => turn.text.trim())
  const messages = [
    ...history.map((turn) => ({ role: turn.role, content: turn.text })),
    { role: 'user' as const, content: text },
  ]
  let turnTimedOut = false
  const turn = new AbortController()
  const turnTimer = setTimeout(() => {
    turnTimedOut = true
    turn.abort()
  }, TURN_DEADLINE_MS)
  const onCallerAbort = () => turn.abort()
  input.abortSignal?.addEventListener('abort', onCallerAbort)
  try {
    const result = await withModelRetry({
      model: LUCHO_MODEL,
      fallback: process.env.AI_GATEWAY_FALLBACK_MODEL,
      shouldRetry: () => !ctx.traces.some((row) => row.confirmed || row.etherscan),
      run: (model) => {
        const agent = new ToolLoopAgent({
          id: 'lucho',
          model,
          instructions,
          tools,
          stopWhen: isStepCount(mode === 'listen' ? 4 : 8),
          ...(mode === 'listen'
            ? { activeTools: [...toolDomains.memory] as (keyof typeof tools)[] }
            : {}),
        })
        return agent.generate({
          messages,
          abortSignal: turn.signal,
        })
      },
    })
    const replyText = result.text?.trim()
      || ctx.traces.map((row) => row.summary).filter(Boolean).join('\n')
    return {
      reply: mode === 'listen' ? null : (replyText || 'I could not answer that.'),
      mode,
      recorded: ctx.recorded,
      tools: ctx.traces,
    }
  } catch (error) {
    if (mode === 'listen') {
      return { reply: null, mode, recorded: ctx.recorded, tools: ctx.traces }
    }
    if (turnTimedOut) {
      return {
        reply: 'That took too long, so I stopped. Ask again and I will try one check at a time.',
        mode,
        recorded: ctx.recorded,
        tools: ctx.traces,
      }
    }
    const aborted = input.abortSignal?.aborted || (error instanceof Error && error.name === 'AbortError')
    if (aborted) {
      return {
        reply: 'The request was cancelled.',
        mode,
        recorded: ctx.recorded,
        tools: ctx.traces,
      }
    }
    throw error
  } finally {
    clearTimeout(turnTimer)
    input.abortSignal?.removeEventListener('abort', onCallerAbort)
  }
}
