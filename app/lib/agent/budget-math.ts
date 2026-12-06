import { canonicalCategory, type Purchase } from './history/decode'

export function unitsToUsd(units: bigint): number {
  return Number(units) / 1_000000
}

export function rollupMonth(purchases: Purchase[], monthStartSec: number) {
  const inMonth = purchases.filter((purchase) => purchase.timestamp != null && purchase.timestamp >= monthStartSec)
  const byCategory = new Map<string, { units: bigint; count: number }>()
  let uncategorized = 0n
  let total = 0n
  for (const purchase of inMonth) {
    total += purchase.amount
    if (!purchase.category) {
      uncategorized += purchase.amount
      continue
    }
    const key = canonicalCategory(purchase.category)
    const row = byCategory.get(key) ?? { units: 0n, count: 0 }
    row.units += purchase.amount
    row.count += 1
    byCategory.set(key, row)
  }
  return { inMonth, byCategory, uncategorized, total }
}

export function budgetAdvice(input: {
  monthSpendUsd: number
  monthlyBudgetUsd: number
  categories: { category: string; usd: number }[]
  openNeeds: string[]
  due: string[]
  savingsGoal: { name: string; targetUsdc: number } | null
}): string {
  const spent = input.monthSpendUsd.toFixed(2)
  const budget = input.monthlyBudgetUsd.toFixed(2)
  let lead: string
  if (input.monthlyBudgetUsd > 0 && input.monthSpendUsd > input.monthlyBudgetUsd) {
    lead = `This month is already over the policy budget ($${spent} of $${budget}).`
  } else if (input.monthlyBudgetUsd > 0 && input.monthSpendUsd > input.monthlyBudgetUsd * 0.8) {
    lead = `Most of the monthly budget is used ($${spent} of $${budget}).`
  } else {
    lead = `There is room in the monthly budget ($${spent} of $${budget} so far this month).`
  }
  const largest = [...input.categories].sort((a, b) => b.usd - a.usd)[0]
  const categoryLine = largest
    ? ` The largest category is ${largest.category} at $${largest.usd.toFixed(2)}.`
    : ''
  const dueLine = input.due.length ? ` Likely due: ${input.due.join('; ')}.` : ''
  const needLine = input.openNeeds.length ? ` Open needs: ${input.openNeeds.join(', ')}.` : ''
  const goalLine = input.savingsGoal
    ? ` Savings goal "${input.savingsGoal.name}" is $${input.savingsGoal.targetUsdc}. Round-up change is separate and stays at zero until the vault is deployed.`
    : ''
  return `${lead}${categoryLine}${dueLine}${needLine}${goalLine} Merchant payments stay inside the demo cap.`
}
