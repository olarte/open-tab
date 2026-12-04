import { createAgentUIStreamResponse } from 'ai'
import { allowMessage, clientIp } from '@/lib/limits'
import { lucho } from '@/lib/lucho/agent'

export const maxDuration = 60

export async function POST(request: Request) {
  if (!allowMessage(clientIp(request))) {
    return new Response(
      'Too many messages from this network. Wait a few minutes and try again.',
      { status: 429 },
    )
  }

  let messages: unknown
  try {
    const body = await request.json()
    messages = body.messages
  } catch {
    return new Response('Send a chat message.', { status: 400 })
  }
  if (!Array.isArray(messages)) {
    return new Response('Send a chat message.', { status: 400 })
  }

  return createAgentUIStreamResponse({
    agent: lucho,
    uiMessages: messages,
    abortSignal: request.signal,
  })
}
