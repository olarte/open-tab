/** Public /try limits. No secrets. The per-payment cap stays in the chain tools. */

export const TRY_MESSAGE_LIMIT = 10
export const TRY_MAX_CHARS = 500
export const TRY_DAILY_ACTIONS = 10

export const TRY_SENDERS = ['Dani', 'Mom', 'Dad', 'Susi'] as const

export const TRY_BUDGET_NOTE =
  'The public demo budget for today is used up. You may still answer questions. Do not call a tool that sends a transaction. Tell the family the demo budget is used up and that no new transaction was sent.'

export type DayCount = { day: string; used: number }

export function trySender(value: unknown): string {
  if (typeof value === 'string' && (TRY_SENDERS as readonly string[]).includes(value)) return value
  return 'Dani'
}

export function usedOnDay(current: unknown, day: string): number {
  if (!current || typeof current !== 'object') return 0
  const row = current as { day?: unknown; used?: unknown }
  if (row.day !== day || typeof row.used !== 'number' || !Number.isFinite(row.used) || row.used < 0) return 0
  return Math.floor(row.used)
}

/** One shared daily slot. A refused claim does not increase the count. */
export function nextDemoClaim(current: unknown, day: string, cap = TRY_DAILY_ACTIONS): { next: DayCount; ok: boolean } {
  const used = usedOnDay(current, day)
  if (used >= cap) return { next: { day, used }, ok: false }
  return { next: { day, used: used + 1 }, ok: true }
}
