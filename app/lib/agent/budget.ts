import 'server-only'

import { zeroAddress } from 'viem'
import { config, formatUsdc } from '@/lib/config'
import { policyAbi } from '@/lib/contracts'
import { publicClient } from '@/lib/lucho/chain'
import { budgetAdvice, rollupMonth, unitsToUsd } from './budget-math'
import { dueSummary, essentialsDue, mexicoCityMonthKey, mexicoCityMonthStart } from './history/decode'
import { loadPurchases } from './history/read'
import { getMemoryStore } from './memory/store'

export async function spendingSummary() {
  const policy = await publicClient.readContract({
    address: config.contracts.policy,
    abi: policyAbi,
    functionName: 'getPolicyState',
  })
  let agentLine = 'Lucho is not registered on the policy yet.'
  if (config.lucho !== zeroAddress) {
    const row = await publicClient.readContract({
      address: config.contracts.policy,
      abi: policyAbi,
      functionName: 'getAgent',
      args: [config.lucho],
    })
    if (row[6]) {
      agentLine = `Lucho spent ${formatUsdc(row[4])} of his ${formatUsdc(row[3])} agent budget.`
    }
  }
  const loaded = await loadPurchases()
  const month = mexicoCityMonthKey()
  if (loaded.error) {
    return {
      summary: `Policy budget ${formatUsdc(policy[0])}, contract period spend ${formatUsdc(policy[3])}. ${agentLine} ${loaded.error}`,
      confirmed: false,
      month,
    }
  }
  const roll = rollupMonth(loaded.purchases, mexicoCityMonthStart())
  const categories = [...roll.byCategory.entries()].map(([category, row]) => ({
    category,
    total: formatUsdc(row.units),
    count: row.count,
  }))
  const categoryText = categories.length
    ? categories.map((row) => `${row.category} ${row.total} (${row.count})`).join(', ')
    : 'no categorized payments'
  return {
    summary: `Policy budget ${formatUsdc(policy[0])} (rolling 30 days), contract period spend ${formatUsdc(policy[3])}. ${agentLine} In ${month} (Mexico City) CasaOlarte paid ${formatUsdc(roll.total)} across ${roll.inMonth.length} purchases: ${categoryText}.`,
    confirmed: false,
    month,
    byCategory: categories,
    monthTotal: formatUsdc(roll.total),
  }
}

export async function adviceText(householdId: string): Promise<{ summary: string; confirmed: false }> {
  const policy = await publicClient.readContract({
    address: config.contracts.policy,
    abi: policyAbi,
    functionName: 'getPolicyState',
  })
  const loaded = await loadPurchases()
  const memory = await getMemoryStore().load(householdId)
  const roll = rollupMonth(loaded.purchases, mexicoCityMonthStart())
  const categories = [...roll.byCategory.entries()].map(([category, row]) => ({
    category,
    usd: unitsToUsd(row.units),
  }))
  const due = loaded.error ? [] : dueSummary(essentialsDue(loaded.purchases))
  const summary = budgetAdvice({
    monthSpendUsd: unitsToUsd(roll.total),
    monthlyBudgetUsd: unitsToUsd(policy[0]),
    categories,
    openNeeds: memory.needs.filter((need) => need.status === 'open').map((need) => need.item),
    due,
    savingsGoal: memory.savingsGoal
      ? { name: memory.savingsGoal.name, targetUsdc: memory.savingsGoal.targetUsdc }
      : null,
  })
  const historyNote = loaded.error ? ` ${loaded.error}` : ''
  return { summary: `${summary}${historyNote}`, confirmed: false }
}
