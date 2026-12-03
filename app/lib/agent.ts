/**
 * Billy - The Open Tab family agent
 * Handles automated shopping and restaurant orders
 */

import { findCheapestDiapers, findDiaperProducts, getUsualMeal, type PriceComparison } from './catalog'
import { formatUsdc } from './config'

export interface AgentDecision {
  action: 'purchase' | 'quote' | 'notify' | 'reject'
  merchant?: string
  merchantAddress?: string
  amount?: number // USDC 6 decimals
  items?: string[]
  reason: string
  priceComparison?: PriceComparison[]
  needsCredit?: boolean
  needsApproval?: boolean
}

export interface FamilyState {
  balance: number // USDC balance
  creditUsed: number
  creditLimit: number
  monthlySpent: number
  monthlyCap: number
  reviewThreshold: number
}

/**
 * Billy's reasoning for the 3am diaper restock
 */
export function planDiaperRestock(familyState: FamilyState): AgentDecision {
  // Check inventory (mocked - would be real sensor data)
  const diaperCountLow = true // Simulated low inventory
  
  if (!diaperCountLow) {
    return {
      action: 'notify',
      reason: 'Diaper inventory is sufficient. No restock needed.',
    }
  }
  
  // Compare prices from allowed merchants
  const options = findDiaperProducts()
  
  if (options.length === 0) {
    return {
      action: 'notify',
      reason: 'No diaper suppliers available on the allowlist.',
    }
  }
  
  // Find cheapest option
  const cheapest = findCheapestDiapers()!
  const amount = cheapest.product.price
  
  // Check if we need credit
  const needsCredit = familyState.balance < amount
  const totalCost = amount
  
  // Check if within budget
  if (familyState.monthlySpent + amount > familyState.monthlyCap) {
    return {
      action: 'reject',
      reason: `Purchase would exceed monthly cap. Spent: ${formatUsdc(BigInt(familyState.monthlySpent))}, Cap: ${formatUsdc(BigInt(familyState.monthlyCap))}`,
    }
  }
  
  // Check if needs approval (over threshold)
  const needsApproval = amount > familyState.reviewThreshold
  
  if (needsApproval) {
    return {
      action: 'notify',
      reason: `Found ${cheapest.product.name} at ${cheapest.merchant.name} for ${formatUsdc(BigInt(amount))}. This is over your ${formatUsdc(BigInt(familyState.reviewThreshold))} review threshold. Approval required.`,
      merchant: cheapest.merchant.name,
      merchantAddress: cheapest.merchant.address,
      amount,
      items: [cheapest.product.name],
      priceComparison: options,
      needsCredit,
      needsApproval: true,
    }
  }
  
  // All checks passed - ready to purchase
  return {
    action: 'purchase',
    merchant: cheapest.merchant.name,
    merchantAddress: cheapest.merchant.address,
    amount,
    items: [cheapest.product.name],
    reason: `Restocking ${cheapest.product.name} from ${cheapest.merchant.name} (cheapest option at ${formatUsdc(BigInt(amount))}). Compared ${options.length} suppliers.`,
    priceComparison: options,
    needsCredit,
    needsApproval: false,
  }
}

/**
 * Billy's reasoning for "the usual" restaurant pre-order
 */
export function planUsualMeal(familyState: FamilyState): AgentDecision {
  const usual = getUsualMeal()
  
  if (!usual) {
    return {
      action: 'notify',
      reason: 'Could not find your usual meal at La Cocina.',
    }
  }
  
  const amount = usual.product.price
  
  // Check if merchant is allowed
  if (!usual.merchant.allowed) {
    return {
      action: 'reject',
      reason: `${usual.merchant.name} is not on your allowed merchant list.`,
    }
  }
  
  // Check if within budget
  if (familyState.monthlySpent + amount > familyState.monthlyCap) {
    return {
      action: 'reject',
      reason: `Order would exceed monthly cap. Spent: ${formatUsdc(BigInt(familyState.monthlySpent))}, Cap: ${formatUsdc(BigInt(familyState.monthlyCap))}`,
    }
  }
  
  // Check if we need credit
  const needsCredit = familyState.balance < amount
  
  // Check credit availability
  if (needsCredit) {
    const availableCredit = familyState.creditLimit - familyState.creditUsed
    if (amount > availableCredit) {
      return {
        action: 'reject',
        reason: `Insufficient credit. Need ${formatUsdc(BigInt(amount))}, available: ${formatUsdc(BigInt(availableCredit))}`,
      }
    }
  }
  
  // Check if needs approval (over threshold)
  const needsApproval = amount > familyState.reviewThreshold
  
  if (needsApproval) {
    return {
      action: 'notify',
      reason: `Your usual meal at ${usual.merchant.name} is ${formatUsdc(BigInt(amount))}. This is over your ${formatUsdc(BigInt(familyState.reviewThreshold))} review threshold. Approval required.`,
      merchant: usual.merchant.name,
      merchantAddress: usual.merchant.address,
      amount,
      items: [usual.product.name],
      needsCredit,
      needsApproval: true,
    }
  }
  
  // All checks passed - ready to order
  return {
    action: 'purchase',
    merchant: usual.merchant.name,
    merchantAddress: usual.merchant.address,
    amount,
    items: [usual.product.name],
    reason: `Ordering ${usual.product.description} from ${usual.merchant.name} for ${formatUsdc(BigInt(amount))}${needsCredit ? ' (using Open Tab credit)' : ''}.`,
    needsCredit,
    needsApproval: false,
  }
}

/**
 * Simulate a blocked purchase (for prize demo)
 */
export function planBlockedPurchase(familyState: FamilyState): AgentDecision {
  return {
    action: 'reject',
    merchant: 'Unknown Shop',
    merchantAddress: '0x0000000000000000000000000000000000000005',
    amount: 300_000000, // $300 - over cap
    items: ['Expensive Item'],
    reason: 'Merchant not on allowlist OR purchase exceeds monthly cap. This transaction will be rejected on-chain.',
  }
}

/**
 * Generate a notification message for the family
 */
export function formatNotification(decision: AgentDecision): string {
  switch (decision.action) {
    case 'purchase':
      return `✅ ${decision.reason}`
    case 'notify':
      return `ℹ️ ${decision.reason}`
    case 'reject':
      return `❌ ${decision.reason}`
    case 'quote':
      return `💭 ${decision.reason}`
    default:
      return decision.reason
  }
}

/**
 * Billy's response to natural language queries
 */
export function handleQuery(query: string, familyState: FamilyState): string {
  const lowerQuery = query.toLowerCase()
  
  if (lowerQuery.includes('diaper') || lowerQuery.includes('restock') || lowerQuery.includes('low')) {
    const decision = planDiaperRestock(familyState)
    return formatNotification(decision)
  }
  
  if (lowerQuery.includes('usual') || lowerQuery.includes('la cocina') || lowerQuery.includes('restaurant') || lowerQuery.includes('heading')) {
    const decision = planUsualMeal(familyState)
    return formatNotification(decision)
  }
  
  if (lowerQuery.includes('budget') || lowerQuery.includes('spent')) {
    return `You've spent ${formatUsdc(BigInt(familyState.monthlySpent))} of your ${formatUsdc(BigInt(familyState.monthlyCap))} monthly budget. ${formatUsdc(BigInt(familyState.monthlyCap - familyState.monthlySpent))} remaining.`
  }
  
  if (lowerQuery.includes('credit')) {
    return `You're using ${formatUsdc(BigInt(familyState.creditUsed))} of your ${formatUsdc(BigInt(familyState.creditLimit))} credit line. ${formatUsdc(BigInt(familyState.creditLimit - familyState.creditUsed))} available.`
  }
  
  // Default response
  return "I can help you with:\n• Restocking diapers (compare prices across 3 suppliers)\n• Ordering your usual meal from La Cocina\n• Checking your budget and credit\n\nWhat would you like to do?"
}
