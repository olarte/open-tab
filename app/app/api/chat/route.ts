import { clientIp } from '@/lib/limits'
import { allowRequest } from '@/lib/rate-limit'
import { readThread } from '@/lib/agent/messages'
import { runLucho } from '@/lib/agent/run'

// The route may run for 90s. The agent stops itself at 70s so a payment can finish confirming.
export const maxDuration = 90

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

export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return new Response('Send a chat message.', { status: 400 })
  }
  const thread = readThread(body)
  if (!thread) return new Response('Send a chat message.', { status: 400 })

  if (!(await allowRequest(clientIp(request)))) {
    return new Response(
      'Too many messages from this network. Wait a few minutes and try again.',
      { status: 429 },
    )
  }

  const latest = thread[thread.length - 1]
  try {
    const turn = await runLucho({
      channel: 'web',
      householdId: 'casaolarte',
      sender: 'Dani',
      senderName: 'Dani',
      text: latest.text,
      history: thread.slice(0, -1),
      abortSignal: request.signal,
    })
    return Response.json({
      reply: turn.reply ?? '',
      tools: turn.tools,
      recorded: turn.recorded,
    })
  } catch (error) {
    return new Response(publicError(error), { status: 502 })
  }
}
