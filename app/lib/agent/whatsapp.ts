import { timingSafeEqual } from 'node:crypto'
import { resolveMode } from './guardrails'
import type { HistoryTurn, LuchoTurn, RunLuchoInput } from './types'

export type WhatsappDeps = {
  secret: string | undefined
  groupJid?: string
  allowlist?: string
  allow?: (key: string) => boolean | Promise<boolean>
  run: (input: RunLuchoInput) => Promise<LuchoTurn>
}

export function presentedSecret(request: Request): string | null {
  const header = request.headers.get('authorization')
  if (header && /^bearer\s+/i.test(header)) return header.replace(/^bearer\s+/i, '').trim()
  const alt = request.headers.get('x-bridge-secret')?.trim()
  return alt || null
}

export function sharedSecretOk(presented: string | null, expected: string | undefined): boolean {
  if (!expected || !presented) return false
  const left = Buffer.from(presented)
  const right = Buffer.from(expected)
  if (left.length !== right.length) {
    timingSafeEqual(right, right)
    return false
  }
  return timingSafeEqual(left, right)
}

export function digits(value: string): string {
  return value.replace(/\D/g, '')
}

export function parseAllowlist(raw: string | undefined): string[] {
  if (!raw) return []
  return raw
    .split(',')
    .map((item) => digits(item.trim()))
    .filter((item) => item.length >= 8)
}

export function senderAllowed(sender: string, allowlist: string[]): boolean {
  const phone = digits(sender)
  if (phone.length < 8) return false
  return allowlist.some((item) => phone === item || phone.endsWith(item))
}

function cleanHistory(value: unknown): HistoryTurn[] {
  if (!Array.isArray(value)) return []
  const out: HistoryTurn[] = []
  for (const item of value) {
    if (!item || typeof item !== 'object') continue
    const role = (item as { role?: unknown }).role
    const text = (item as { text?: unknown }).text
    if ((role === 'user' || role === 'assistant') && typeof text === 'string' && text.trim()) {
      out.push({ role, text: text.trim().slice(0, 1000) })
    }
  }
  return out.slice(-12)
}

export async function handleWhatsappRequest(request: Request, deps: WhatsappDeps): Promise<Response> {
  if (!sharedSecretOk(presentedSecret(request), deps.secret)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'Send a message.' }, { status: 400 })
  }
  if (!body || typeof body !== 'object') {
    return Response.json({ error: 'Send a message.' }, { status: 400 })
  }
  const row = body as {
    text?: unknown
    sender?: unknown
    senderName?: unknown
    isGroup?: unknown
    jid?: unknown
    history?: unknown
  }
  if (typeof row.text !== 'string' || !row.text.trim() || row.text.length > 4000) {
    return Response.json({ error: 'Send a message.' }, { status: 400 })
  }
  if (typeof row.sender !== 'string' || !row.sender.trim()) {
    return Response.json({ error: 'Send a message.' }, { status: 400 })
  }
  if (typeof row.isGroup !== 'boolean' || typeof row.jid !== 'string' || !row.jid.trim()) {
    return Response.json({ error: 'Send a message.' }, { status: 400 })
  }
  if (row.isGroup && deps.groupJid && row.jid !== deps.groupJid) {
    return Response.json({ error: 'This chat is not allowed to talk to Lucho.' }, { status: 403 })
  }
  if (!row.isGroup && !senderAllowed(row.sender, parseAllowlist(deps.allowlist))) {
    return Response.json({ error: 'This chat is not allowed to talk to Lucho.' }, { status: 403 })
  }
  const allow = deps.allow ?? (() => true)
  if (!(await allow(`wa:${digits(row.sender) || row.sender}`))) {
    return Response.json({ error: 'Too many messages. Wait a few minutes.' }, { status: 429 })
  }
  const text = row.text.trim()
  const mode = resolveMode({ channel: 'whatsapp', isGroup: row.isGroup, text })
  try {
    const turn = await deps.run({
      channel: 'whatsapp',
      householdId: 'casaolarte',
      sender: row.sender,
      senderName: typeof row.senderName === 'string' ? row.senderName.slice(0, 80) : undefined,
      text,
      history: cleanHistory(row.history),
      mode,
      isGroup: row.isGroup,
    })
    return Response.json({
      reply: mode === 'listen' ? null : turn.reply,
      mode,
      recorded: turn.recorded,
    })
  } catch {
    return Response.json({ error: 'Lucho could not answer just now.' }, { status: 502 })
  }
}
