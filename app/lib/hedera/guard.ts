/** Caps for one Hedera DCA decision. Rejects a buy that is not a priced, allowed token. */

import { MIN_BUY_TINYBAR } from './math'

export type Proposal = {
  action: string
  token: string
  amount: bigint
  maxSlippageBps: number
  confidence: number
  reasoning: string
  signalsUsed: string[]
}

export type Caps = {
  maxPerBuy: bigint
  maxPerDay: bigint
  spentToday: bigint
  available: bigint
  maxSlippageBps: number
  allow: ReadonlySet<string>
  priced: ReadonlySet<string>
}

export type Guarded = {
  action: 'buy' | 'skip'
  token: string
  amount: bigint
  maxSlippageBps: number
  confidence: number
  reasoning: string
  signalsUsed: string[]
  note: string
}

export const APPROVAL_MS = 30 * 60 * 1000

export function approvalStillOpen(createdAtMs: number, nowMs: number): boolean {
  const age = nowMs - createdAtMs
  return age >= 0 && age <= APPROVAL_MS
}

function clampSlippage(value: number, max: number): number {
  const ceiling = Number.isFinite(max) && max >= 10 ? Math.min(Math.round(max), 1000) : 100
  const asked = Number.isFinite(value) ? Math.round(value) : 100
  if (asked < 10) return 10
  if (asked > ceiling) return ceiling
  return asked
}

export function guardProposal(proposal: Proposal, caps: Caps): Guarded {
  const token = proposal.token.trim().toUpperCase()
  const confidence = Math.min(1, Math.max(0, Number.isFinite(proposal.confidence) ? proposal.confidence : 0))
  const kept: Omit<Guarded, 'action' | 'amount' | 'note'> = {
    token,
    confidence,
    maxSlippageBps: clampSlippage(proposal.maxSlippageBps, caps.maxSlippageBps),
    signalsUsed: proposal.signalsUsed.filter((item) => typeof item === 'string').slice(0, 8),
    reasoning: proposal.reasoning.replace(/\s+/g, ' ').trim().slice(0, 500),
  }
  const skip = (note: string): Guarded => ({ ...kept, action: 'skip', amount: 0n, note })

  if (proposal.action !== 'buy' && proposal.action !== 'skip') {
    return skip('The action was not buy or skip, so the guard skipped.')
  }
  if (proposal.action === 'skip') return { ...kept, action: 'skip', amount: 0n, note: 'Accepted.' }
  if (!token || !caps.allow.has(token)) {
    return skip(`${token || 'That token'} is not in the configured list, so the guard skipped.`)
  }
  if (!caps.priced.has(token)) return skip(`No price for ${token}, so the guard skipped.`)
  if (proposal.amount <= 0n) return skip('The buy amount was not positive, so the guard skipped.')

  let amount = proposal.amount
  const notes: string[] = []
  if (amount > caps.maxPerBuy) {
    amount = caps.maxPerBuy
    notes.push('clamped to the per-buy cap')
  }
  if (amount > caps.available) {
    amount = caps.available
    notes.push('clamped to available savings')
  }
  const room = caps.maxPerDay > caps.spentToday ? caps.maxPerDay - caps.spentToday : 0n
  if (room <= 0n) return skip('The daily cap is used up, so the guard skipped.')
  if (amount > room) {
    amount = room
    notes.push('clamped to the remaining daily cap')
  }
  if (amount < MIN_BUY_TINYBAR) {
    return skip('The amount left after the caps is under 0.1 HBAR, so the guard skipped.')
  }
  return {
    ...kept,
    action: 'buy',
    amount,
    note: notes.length ? `Buy ${notes.join(', ')}.` : 'Within caps.',
  }
}
