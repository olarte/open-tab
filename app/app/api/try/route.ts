import { txUrl, formatUsdc } from '@/lib/config'
import { clientIp } from '@/lib/limits'
import { allowRequest } from '@/lib/rate-limit'
import { loadPurchases } from '@/lib/agent/history/read'
import { readThread } from '@/lib/agent/messages'
import { runLucho } from '@/lib/agent/run'
import { claimDemoAction, demoActionsUsed } from '@/lib/agent/try-actions'
import { TRY_BUDGET_NOTE, TRY_DAILY_ACTIONS, TRY_MAX_CHARS, TRY_MESSAGE_LIMIT, trySender } from '@/lib/agent/try-budget'

export const maxDuration = 90

const BUDGET_LINE = 'The demo budget for today is used up. I can still talk, but I will not send another transaction until tomorrow.'

function publicError(error: unknown): string {
  const message = error instanceof Error ? error.message : ''
  if (message.includes('Unauthenticated') || message.includes('AI_GATEWAY_API_KEY')) {
    return 'The model is not signed in on this server.'
  }
  if (message.includes('Free tier') || message.includes('Gateway Credit')) {
    return 'This model needs AI Gateway credit. The free default is nvidia/nemotron-3.5-lightning-free.'
  }
  if (message.includes('Rate limit') || message.includes('rate limit')) {
    return 'The model is busy. Wait a minute and try again.'
  }
  return 'Lucho could not answer just now. Try again.'
}

function sessionOf(request: Request): { id: string; fresh: boolean } {
  const cookie = request.headers.get('cookie') ?? ''
  const match = /(?:^|;\s*)try_session=([A-Za-z0-9_-]{16,80})/.exec(cookie)
  if (match) return { id: match[1], fresh: false }
  return { id: crypto.randomUUID().replace(/-/g, ''), fresh: true }
}

function withSession(response: Response, session: { id: string; fresh: boolean }): Response {
  if (session.fresh) {
    response.headers.append(
      'Set-Cookie',
      `try_session=${session.id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400`,
    )
  }
  return response
}

function lastUserText(body: unknown): string | null {
  if (!body || typeof body !== 'object') return null
  const messages = (body as { messages?: unknown }).messages
  if (!Array.isArray(messages)) return null
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index]
    if (!message || typeof message !== 'object') continue
    if ((message as { role?: unknown }).role !== 'user') continue
    const text = (message as { text?: unknown }).text
    return typeof text === 'string' ? text.trim() : null
  }
  return null
}

async function recentTransactions(): Promise<{ label: string; href: string }[]> {
  try {
    const loaded = await loadPurchases()
    return loaded.purchases
      .filter((purchase) => purchase.txHash)
      .slice(0, 3)
      .map((purchase) => ({
        label: [purchase.item || purchase.merchantLabel, formatUsdc(purchase.amount)].filter(Boolean).join(' · '),
        href: txUrl(purchase.txHash as string),
      }))
  } catch {
    return []
  }
}

export async function POST(request: Request) {
  const session = sessionOf(request)
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return withSession(Response.json({ error: 'Send a message.' }, { status: 400 }), session)
  }
  const raw = lastUserText(body)
  if (!raw) return withSession(Response.json({ error: 'Send a message.' }, { status: 400 }), session)
  if (raw.length > TRY_MAX_CHARS) {
    return withSession(
      Response.json({ error: `Keep it under ${TRY_MAX_CHARS} characters.` }, { status: 400 }),
      session,
    )
  }
  const thread = readThread(body)
  if (!thread) return withSession(Response.json({ error: 'Send a message.' }, { status: 400 }), session)

  const ipOk = await allowRequest(`try:ip:${clientIp(request)}`, Date.now(), TRY_MESSAGE_LIMIT)
  if (!ipOk) {
    return withSession(
      Response.json({ error: 'Too many messages from this network. Wait a few minutes and try again.' }, { status: 429 }),
      session,
    )
  }
  const sessionOk = await allowRequest(`try:session:${session.id}`, Date.now(), TRY_MESSAGE_LIMIT)
  if (!sessionOk) {
    return withSession(
      Response.json({ error: 'Too many messages in this chat. Wait a few minutes and try again.' }, { status: 429 }),
      session,
    )
  }

  const senderName = trySender((body as { senderName?: unknown }).senderName)
  const used = await demoActionsUsed()
  const exhausted = used >= TRY_DAILY_ACTIONS
  const latest = thread[thread.length - 1]
  try {
    const turn = await runLucho({
      channel: 'web',
      householdId: 'casaolarte',
      sender: `try:${senderName}`,
      senderName,
      text: latest.text,
      history: thread.slice(0, -1),
      abortSignal: request.signal,
      budgetNote: exhausted ? TRY_BUDGET_NOTE : undefined,
      claimChainWrite: async () => {
        if (exhausted) return TRY_BUDGET_NOTE
        const ok = await claimDemoAction()
        return ok ? null : TRY_BUDGET_NOTE
      },
    })
    const recent = exhausted ? await recentTransactions() : []
    return withSession(Response.json({
      reply: turn.reply ?? '',
      tools: turn.tools,
      recorded: turn.recorded,
      budgetExhausted: exhausted,
      budgetLine: exhausted ? BUDGET_LINE : null,
      recent,
    }), session)
  } catch (error) {
    return withSession(Response.json({ error: publicError(error) }, { status: 502 }), session)
  }
}
