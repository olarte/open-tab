import { formatUsdc } from '@/lib/config'
import { maxPaymentUnits } from '@/lib/limits'
import type { AgentMode, Channel } from './types'

/**
 * Off-chain guardrails. Merchant allowlists stay on Policy and Checkout.
 * A payment the chain will reject is still broadcast, so the family can see it.
 * The dollar cap is the exception: it stops the signature.
 * Overheard WhatsApp chatter cannot spend or rebalance.
 */

export function mentionsLucho(text: string): boolean {
  return /\blucho\b/i.test(text)
}

export function resolveMode(input: {
  channel: Channel
  requested?: AgentMode
  isGroup?: boolean
  text: string
}): AgentMode {
  if (input.requested === 'listen') return 'listen'
  if (input.channel === 'whatsapp' && input.isGroup && !mentionsLucho(input.text)) return 'listen'
  return 'reply'
}

export function checkPaymentUnits(amount: bigint): { ok: true } | { ok: false; summary: string } {
  if (amount <= 0n) {
    return { ok: false, summary: 'The amount is not a positive number of dollars. No transaction was sent.' }
  }
  const cap = maxPaymentUnits()
  if (amount > cap) {
    return {
      ok: false,
      summary: `This public demo caps one payment at ${formatUsdc(cap)}. No transaction was sent.`,
    }
  }
  return { ok: true }
}
