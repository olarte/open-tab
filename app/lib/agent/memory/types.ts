import type { RiskLevel } from '../types'

export type Urgency = 'low' | 'normal' | 'high'

export type Need = {
  id: string
  item: string
  category: string
  who: string
  urgency: Urgency
  source: string
  createdAt: string
  updatedAt: string
  resolvedAt?: string
  status: 'open' | 'resolved'
}

export type Fact = {
  key: string
  value: string
  updatedAt: string
}

export type SavingsGoal = {
  name: string
  targetUsdc: number
  note?: string
  updatedAt: string
}

export type StoredPortfolio = {
  risk: RiskLevel | null
  weights: { symbol: string; weightBps: number }[]
  updatedAt: string
}

export type HouseholdMemory = {
  needs: Need[]
  facts: Fact[]
  savingsGoal: SavingsGoal | null
  portfolio: StoredPortfolio | null
}

export function emptyMemory(): HouseholdMemory {
  return { needs: [], facts: [], savingsGoal: null, portfolio: null }
}
