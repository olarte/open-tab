import type { HistoryTurn } from './types'

function textOf(message: object): string {
  const row = message as { text?: unknown; content?: unknown; parts?: { type?: string; text?: string }[] }
  if (typeof row.text === 'string') return row.text
  if (typeof row.content === 'string') return row.content
  if (Array.isArray(row.parts)) {
    return row.parts
      .filter((part) => part.type === 'text' && typeof part.text === 'string')
      .map((part) => part.text)
      .join('\n')
  }
  return ''
}

/** Accepts `{ messages: [{ role, text }] }` and the older UI-message shape with parts. */
export function readThread(body: unknown): HistoryTurn[] | null {
  if (!body || typeof body !== 'object') return null
  const messages = (body as { messages?: unknown }).messages
  if (!Array.isArray(messages) || messages.length === 0) return null
  const thread: HistoryTurn[] = []
  for (const message of messages) {
    if (!message || typeof message !== 'object') return null
    const role = (message as { role?: unknown }).role
    if (role !== 'user' && role !== 'assistant') return null
    const text = textOf(message).trim()
    if (!text) continue
    thread.push({ role, text: text.slice(0, 4000) })
  }
  if (thread.length === 0 || thread[thread.length - 1].role !== 'user') return null
  return thread
}
