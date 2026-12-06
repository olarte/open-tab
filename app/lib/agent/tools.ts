import 'server-only'

import { tool } from 'ai'
import { config, formatUsdc, txUrl } from '@/lib/config'
import { agentCoverAbi, insuranceAbi } from '@/lib/contracts'
import { zeroAddress } from 'viem'
import {
  getHouseholdStatus,
  openTab,
  payMerchant,
  publicClient,
  repayTab,
  searchProducts,
} from '@/lib/lucho/chain'
import { adviceText, spendingSummary } from './budget'
import { insuranceQuote, riskScore } from './insurance'
import { chainWriteTools } from './registry'
import {
  dueSummary,
  essentialsDue,
  purchaseMatches,
  purchaseWhen,
  type Purchase,
} from './history/decode'
import { loadPurchases } from './history/read'
import {
  getMemoryStore,
  listNeeds,
  recall,
  rememberFact,
  rememberNeed,
  resolveNeed,
  setSavingsGoal,
} from './memory/store'
import { toolSchemas } from './schemas'
import type { ToolTrace } from './types'
import { runSmartDca } from '../hedera/run'
import { applyPortfolio, portfolioView, proposePortfolio, roundupStatus, runDca } from './vault'
import { TOOL_DEADLINE_MS, WRITE_TOOL_DEADLINE_MS, withDeadline } from './deadline'
import type { AgentMode } from './types'

export type ToolContext = {
  householdId: string
  mode: AgentMode
  sourceText: string
  recorded: string[]
  traces: ToolTrace[]
  /** Set once a tool hits its deadline, so a late result cannot append another trace. */
  ignoreTraces?: boolean
  /** Public demo daily budget. Null means the write may proceed. */
  claimChainWrite?: () => Promise<string | null>
}

type ToolOutput = {
  summary?: string
  etherscan?: string
  reverted?: boolean
  confirmed?: boolean
  reason?: string
  recorded?: boolean
}

function trace<T extends ToolOutput>(ctx: ToolContext, name: string, output: T): T {
  if (ctx.ignoreTraces) return output
  ctx.traces.push({
    name,
    summary: output.summary,
    etherscan: output.etherscan,
    reverted: output.reverted,
    confirmed: output.confirmed,
    reason: output.reason,
  })
  if (output.recorded && output.summary && !ctx.recorded.includes(output.summary)) {
    ctx.recorded.push(output.summary)
  }
  return output
}

function blocked(ctx: ToolContext, name: string): ToolOutput | null {
  if (ctx.mode !== 'listen') return null
  if (!(chainWriteTools as readonly string[]).includes(name)) return null
  return trace(ctx, name, {
    summary: 'Lucho does not spend or rebalance from overheard chat. No transaction was sent.',
    confirmed: false,
  })
}

async function gateWrite(ctx: ToolContext, name: string): Promise<ToolOutput | null> {
  const listen = blocked(ctx, name)
  if (listen) return listen
  if (!ctx.claimChainWrite) return null
  const reason = await ctx.claimChainWrite()
  if (!reason) return null
  return trace(ctx, name, { summary: reason, confirmed: false })
}

function present(purchase: Purchase) {
  const when = purchase.timestamp ? new Date(purchase.timestamp * 1000).toISOString() : null
  const relative = purchase.timestamp ? purchaseWhen(purchase.timestamp) : null
  return {
    paymentId: purchase.paymentId,
    merchant: purchase.merchantLabel,
    amount: formatUsdc(purchase.amount),
    category: purchase.category,
    item: purchase.item,
    when,
    daysAgo: relative?.daysAgo ?? null,
    relative: relative?.relative ?? null,
    etherscan: purchase.txHash ? txUrl(purchase.txHash) : undefined,
  }
}

const WRITE_TOOLS = new Set(['pay_merchant', 'open_tab', 'repay_tab', 'run_dca'])
const WRITE_TIMEOUT = 'The transaction was sent but Sepolia has not confirmed it yet. It may still land. Do not send it again. Tell the family it is confirming and to ask for the last purchase in a minute.'
const TOOL_TIMEOUT = 'That check timed out after 12 seconds. Nothing was confirmed. Do not repeat a payment until a status check shows whether it landed.'

function withToolDeadline(ctx: ToolContext, name: string, work: () => Promise<unknown>, ms = TOOL_DEADLINE_MS): Promise<unknown> {
  return withDeadline(
    work,
    ms,
    () => {
      ctx.ignoreTraces = true
      const output = {
        summary: name === 'hedera_smart_dca'
          ? 'The Hedera decision timed out. Check /hedera before running it again, so a swap is not sent twice.'
          : WRITE_TOOLS.has(name)
            ? WRITE_TIMEOUT
            : TOOL_TIMEOUT,
        confirmed: false,
      }
      ctx.traces.push({ name, summary: output.summary, confirmed: false })
      return output
    },
    () => trace(ctx, name, {
      summary: 'That check failed before it finished. Nothing was confirmed.',
      confirmed: false,
    }),
  )
}

export function buildTools(ctx: ToolContext) {
  const store = getMemoryStore()
  const tools = {
    get_household_status: tool({
      description: 'Read CasaOlarte on Sepolia: USDC balance, Lucho spend versus budget, credit used versus limit, allowed merchants, and the ENS agent-context record.',
      inputSchema: toolSchemas.get_household_status,
      execute: async () => trace(ctx, 'get_household_status', await getHouseholdStatus()),
    }),
    search_products: tool({
      description: 'Compare prices across the merchant catalog. Marks which shops are on the allowlist. Does not move money.',
      inputSchema: toolSchemas.search_products,
      execute: async ({ query }) => trace(ctx, 'search_products', await searchProducts(query)),
    }),
    pay_merchant: tool({
      description: 'Pay a merchant from the household USDC balance through Checkout.payAsAgentWithItem. Do not use this when they asked to put the purchase on the tab. Pass a category (diapers, groceries, utilities, school, health, other) and a short item description. The on-chain allowlist and the payment cap still apply.',
      inputSchema: toolSchemas.pay_merchant,
      execute: async (input) => {
        const stop = await gateWrite(ctx, 'pay_merchant')
        if (stop) return stop
        return trace(ctx, 'pay_merchant', await payMerchant(input))
      },
    }),
    open_tab: tool({
      description: 'Put a purchase on the tab. Sends payAsAgentWithItem with useCredit. Checkout calls Credit.drawForAgent, which quotes AgentCover, pays the premium into the household pool, and opens coverage. Same payment cap as a cash payment. Pass a category and an item.',
      inputSchema: toolSchemas.open_tab,
      execute: async (input) => {
        const stop = await gateWrite(ctx, 'open_tab')
        if (stop) return stop
        return trace(ctx, 'open_tab', await openTab(input))
      },
    }),
    repay_tab: tool({
      description: 'Repay the open tab through Credit. Returns an Etherscan link when a transaction is sent.',
      inputSchema: toolSchemas.repay_tab,
      execute: async ({ loanId }) => {
        const stop = await gateWrite(ctx, 'repay_tab')
        if (stop) return stop
        return trace(ctx, 'repay_tab', await repayTab(loanId))
      },
    }),
    insurance_status: tool({
      description: 'Read the reserve and, when AgentCover is configured, the household pool. Households pool funds to insure each other\'s agents and earn the premiums. Does not move money.',
      inputSchema: toolSchemas.insurance_status,
      execute: async () => {
        const reserve = await publicClient.readContract({
          address: config.contracts.insurance,
          abi: insuranceAbi,
          functionName: 'getReserveStatus',
        })
        let poolLine = 'AgentCover is not configured.'
        if (config.contracts.agentCover !== zeroAddress) {
          try {
            const pool = await publicClient.readContract({
              address: config.contracts.agentCover,
              abi: agentCoverAbi,
              functionName: 'poolView',
            })
            poolLine = `Agent pool assets ${formatUsdc(pool[0])}, premiums ${formatUsdc(pool[4])}, payouts ${formatUsdc(pool[5])}.`
          } catch {
            poolLine = 'AgentCover address is set, but the pool view is not available yet.'
          }
        }
        return trace(ctx, 'insurance_status', {
          summary: `Reserve ${formatUsdc(reserve[0])}. Premiums collected ${formatUsdc(reserve[1])}. Paid out ${formatUsdc(reserve[2])}. ${poolLine}`,
          confirmed: false,
        })
      },
    }),
    get_insurance_quote: tool({
      description: 'Quote an AgentCover premium for a tab. Amount is USDC dollars and defaults to 1. Does not move money.',
      inputSchema: toolSchemas.get_insurance_quote,
      execute: async ({ amount }) => trace(ctx, 'get_insurance_quote', await insuranceQuote(amount)),
    }),
    get_risk_score: tool({
      description: 'Read Lucho\'s AgentCover scoreBreakdown and aumOf. Falls back to the public counters when those views are missing.',
      inputSchema: toolSchemas.get_risk_score,
      execute: async () => trace(ctx, 'get_risk_score', await riskScore()),
    }),
    remember_need: tool({
      description: 'Record something the household needs. An open need for the same item is updated instead of duplicated.',
      inputSchema: toolSchemas.remember_need,
      execute: async (input) => {
        const saved = await rememberNeed(store, ctx.householdId, {
          ...input,
          source: input.source || ctx.sourceText,
        })
        return trace(ctx, 'remember_need', { summary: saved.summary, confirmed: false, recorded: true })
      },
    }),
    list_needs: tool({
      description: 'List open household needs. Set includeResolved to see finished ones too.',
      inputSchema: toolSchemas.list_needs,
      execute: async ({ includeResolved }) => {
        const listed = await listNeeds(store, ctx.householdId, includeResolved)
        return trace(ctx, 'list_needs', { summary: listed.summary, confirmed: false, needs: listed.needs })
      },
    }),
    resolve_need: tool({
      description: 'Mark a need done by id or item name.',
      inputSchema: toolSchemas.resolve_need,
      execute: async ({ id }) => {
        const result = await resolveNeed(store, ctx.householdId, id)
        return trace(ctx, 'resolve_need', { summary: result.summary, confirmed: false, recorded: result.resolved })
      },
    }),
    remember_fact: tool({
      description: 'Remember a lasting family preference, such as diaper size or a preferred shop.',
      inputSchema: toolSchemas.remember_fact,
      execute: async ({ key, value }) => {
        const saved = await rememberFact(store, ctx.householdId, key, value)
        return trace(ctx, 'remember_fact', { summary: saved.summary, confirmed: false, recorded: true })
      },
    }),
    recall: tool({
      description: 'Look up stored facts and open needs. An empty query returns the recent notes.',
      inputSchema: toolSchemas.recall,
      execute: async ({ query }) => {
        const found = await recall(store, ctx.householdId, query)
        return trace(ctx, 'recall', { summary: found.summary, confirmed: false })
      },
    }),
    get_purchase_history: tool({
      description: 'Read CasaOlarte payments from Checkout logs on Sepolia. Uses the event category and item when present, otherwise the shop catalog.',
      inputSchema: toolSchemas.get_purchase_history,
      execute: async ({ category, limit }) => {
        const loaded = await loadPurchases()
        if (loaded.error) return trace(ctx, 'get_purchase_history', { summary: loaded.error, confirmed: false })
        const matched = category
          ? loaded.purchases.filter((purchase) => purchaseMatches(purchase, { category }))
          : loaded.purchases
        const rows = matched.slice(0, limit ?? 10).map(present)
        const due = dueSummary(essentialsDue(loaded.purchases))
        const summary = rows.length
          ? `Found ${matched.length} payments. Showing ${rows.length}. ${due.length ? `Likely due: ${due.join('; ')}.` : ''}`.trim()
          : 'No Sepolia payments matched.'
        return trace(ctx, 'get_purchase_history', { summary, confirmed: false, purchases: rows, likelyDue: due })
      },
    }),
    last_purchase: tool({
      description: 'Most recent CasaOlarte payment for a category or item, such as diapers. Returns daysAgo and relative (today, yesterday, or N days ago). Use those fields. Do not guess how long ago it was.',
      inputSchema: toolSchemas.last_purchase,
      execute: async ({ category, item }) => {
        const loaded = await loadPurchases()
        if (loaded.error) return trace(ctx, 'last_purchase', { summary: loaded.error, confirmed: false })
        const match = loaded.purchases.find((purchase) => purchaseMatches(purchase, { category, item }))
        if (!match) {
          return trace(ctx, 'last_purchase', {
            summary: `No Sepolia payment matched ${item || category}.`,
            confirmed: false,
          })
        }
        const shown = present(match)
        const timing = shown.relative
          ? `${shown.relative} (${shown.daysAgo} days ago, ${shown.when})`
          : 'on an unknown date'
        return trace(ctx, 'last_purchase', {
          summary: `Last ${item || category}: ${shown.amount} at ${shown.merchant} ${timing}. Use daysAgo and relative. Do not guess a different relative time.`,
          confirmed: false,
          etherscan: shown.etherscan,
          purchase: shown,
        })
      },
    }),
    spending_summary: tool({
      description: 'This calendar month in Mexico City, grouped by category, next to the Policy monthly budget.',
      inputSchema: toolSchemas.spending_summary,
      execute: async () => trace(ctx, 'spending_summary', await spendingSummary()),
    }),
    budget_advice: tool({
      description: 'Compare this month with the policy budget, open needs, and essentials that are likely due.',
      inputSchema: toolSchemas.budget_advice,
      execute: async () => trace(ctx, 'budget_advice', await adviceText(ctx.householdId)),
    }),
    set_savings_goal: tool({
      description: 'Remember a savings goal. This does not move money.',
      inputSchema: toolSchemas.set_savings_goal,
      execute: async (input) => {
        const saved = await setSavingsGoal(store, ctx.householdId, input)
        return trace(ctx, 'set_savings_goal', { summary: saved.summary, confirmed: false, recorded: true })
      },
    }),
    savings_status: tool({
      description: 'The remembered savings goal and, when the vault is deployed, round-up change saved.',
      inputSchema: toolSchemas.savings_status,
      execute: async () => {
        const memory = await store.load(ctx.householdId)
        const vault = await roundupStatus()
        const goal = memory.savingsGoal
          ? `Goal "${memory.savingsGoal.name}" target $${memory.savingsGoal.targetUsdc}.`
          : 'No savings goal yet.'
        return trace(ctx, 'savings_status', {
          summary: `${goal} ${vault.summary}`,
          confirmed: false,
          deployed: vault.deployed,
        })
      },
    }),
    get_portfolio: tool({
      description: 'Portfolio weights and holdings on the round-up vault. Says not deployed yet when the address is unset.',
      inputSchema: toolSchemas.get_portfolio,
      execute: async () => trace(ctx, 'get_portfolio', await portfolioView(ctx.householdId)),
    }),
    propose_portfolio: tool({
      description: 'Hypothetical tokenized-stock weights for a family risk level. Does not send a transaction.',
      inputSchema: toolSchemas.propose_portfolio,
      execute: async ({ risk }) => trace(ctx, 'propose_portfolio', proposePortfolio(risk)),
    }),
    set_portfolio: tool({
      description: 'Save a proposed basket. The household owner calls setPortfolio. Lucho does not send that transaction.',
      inputSchema: toolSchemas.set_portfolio,
      execute: async (input) => {
        const stop = await gateWrite(ctx, 'set_portfolio')
        if (stop) return stop
        return trace(ctx, 'set_portfolio', await applyPortfolio(ctx.householdId, input))
      },
    }),
    roundup_status: tool({
      description: 'Round-up change saved in the vault. Says not deployed yet when the address is unset.',
      inputSchema: toolSchemas.roundup_status,
      execute: async () => trace(ctx, 'roundup_status', await roundupStatus()),
    }),
    run_dca: tool({
      description: 'Ask the keeper to swap saved change into the basket. dca is keeper-only. No transaction when the vault or ROUNDUP_KEEPER_PRIVATE_KEY is missing.',
      inputSchema: toolSchemas.run_dca,
      execute: async () => {
        const stop = await gateWrite(ctx, 'run_dca')
        if (stop) return stop
        return trace(ctx, 'run_dca', await runDca())
      },
    }),
    hedera_smart_dca: tool({
      description: 'Invest round-up savings on Hedera testnet. Sizes a USDC buy from price and volatility and swaps on SaucerSwap. Does not touch Sepolia. A dry run or a missing key sends nothing.',
      inputSchema: toolSchemas.hedera_smart_dca,
      execute: async ({ confirmed }, options) => {
        const stop = await gateWrite(ctx, 'hedera_smart_dca')
        if (stop) return stop
        const run = await runSmartDca({
          approve: confirmed === true,
          abortSignal: options?.abortSignal,
        })
        return trace(ctx, 'hedera_smart_dca', {
          summary: run.summary,
          confirmed: run.status === 'sent',
          reverted: run.status === 'failed' && Boolean(run.txHash),
          etherscan: run.hashscan ?? undefined,
          reason: run.status === 'failed' ? run.summary : undefined,
        })
      },
    }),
  }
  const record = tools as unknown as Record<string, { execute?: (...args: never[]) => Promise<unknown> }>
  for (const name of Object.keys(record)) {
    const execute = record[name].execute
    if (!execute) continue
    const limit = name === 'hedera_smart_dca' ? 55_000 : WRITE_TOOLS.has(name) ? WRITE_TOOL_DEADLINE_MS : TOOL_DEADLINE_MS
    record[name].execute = ((...args: never[]) => withToolDeadline(ctx, name, () => execute(...args), limit)) as typeof execute
  }
  return tools
}
