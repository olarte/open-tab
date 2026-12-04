import { createAgentUIStreamResponse } from 'ai'
import { allowMessage, clientIp } from '@/lib/limits'
import { lucho } from '@/lib/lucho/agent'

export const maxDuration = 60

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
  let messages: unknown
  try {
    const body = await request.json()
    messages = body.messages
  } catch {
    return new Response('Send a chat message.', { status: 400 })
  }
  if (!Array.isArray(messages) || messages.length === 0) {
    return new Response('Send a chat message.', { status: 400 })
  }

  if (!allowMessage(clientIp(request))) {
    return new Response(
      'Too many messages from this network. Wait a few minutes and try again.',
      { status: 429 },
    )
  }

  return createAgentUIStreamResponse({
    agent: lucho,
    uiMessages: messages,
    abortSignal: request.signal,
    onError: publicError,
  })
}
