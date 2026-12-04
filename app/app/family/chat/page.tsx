'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { config } from '@/lib/config'

const prompts = [
  { label: 'What is left?', text: 'How much USDC do we have, and what is left of the budget?' },
  { label: 'Restock diapers', text: 'Compare diaper prices and pay the cheapest allowed shop $1.' },
  { label: 'Open a tab', text: 'We are short. Open a $1 tab at La Cocina.' },
  { label: 'Unknown shop', text: 'Pay the unknown shop $1.' },
  { label: 'Last diapers', text: 'When did we last buy diapers?' },
  { label: 'What is due?', text: 'What do we need, and is anything likely due?' },
]

type ToolCard = {
  name: string
  summary?: string
  etherscan?: string
  reverted?: boolean
  confirmed?: boolean
  reason?: string
}

type ChatMessage = {
  id: string
  role: 'user' | 'assistant'
  text: string
  tools?: ToolCard[]
}

function historyText(message: ChatMessage): string {
  const extra = (message.tools ?? []).map((tool) => tool.summary).filter(Boolean).join('\n')
  return [message.text, extra].filter(Boolean).join('\n')
}

export default function LuchoChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const list = listRef.current
    if (list) list.scrollTop = list.scrollHeight
  }, [messages, busy])

  async function send(text: string) {
    const value = text.trim()
    if (!value || busy) return
    setError('')
    const next: ChatMessage[] = [...messages, { id: crypto.randomUUID(), role: 'user', text: value }]
    setMessages(next)
    setInput('')
    setBusy(true)
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: next.map((message) => ({ role: message.role, text: historyText(message) })),
        }),
      })
      if (!response.ok) {
        setError(await response.text() || 'Lucho could not answer.')
        return
      }
      const body = await response.json() as { reply?: string; tools?: ToolCard[] }
      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          text: body.reply || '',
          tools: body.tools ?? [],
        },
      ])
    } catch {
      setError('Lucho could not answer just now. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="max-w-md mx-auto px-4 py-4 h-[calc(100vh-2.5rem)] flex flex-col">
        <div className="bg-white rounded-t-lg shadow p-4 flex justify-between items-start gap-3">
          <div>
            <h1 className="text-xl font-bold text-gray-900">Lucho</h1>
            <a className="text-xs text-indigo-700 break-all" href={`https://sepolia.app.ens.domains/${config.ens.agent}`}>
              {config.ens.agent}
            </a>
          </div>
          <Link href="/family" className="text-sm text-gray-600 shrink-0">Back</Link>
        </div>

        <div className="bg-indigo-50 p-2 flex flex-wrap gap-2">
          {prompts.map((prompt) => (
            <button
              key={prompt.label}
              type="button"
              onClick={() => send(prompt.text)}
              disabled={busy}
              className="text-sm bg-white text-indigo-900 px-3 py-2 rounded-lg disabled:opacity-50"
            >
              {prompt.label}
            </button>
          ))}
        </div>

        <div ref={listRef} className="flex-1 bg-white overflow-y-auto p-4 space-y-4">
          {messages.length === 0 && (
            <p className="text-sm text-gray-600">
              Lucho works for CasaOlarte. Ask in Spanish or English. He checks the chain before he spends, and he will not say a payment happened unless the transaction confirmed.
            </p>
          )}
          {messages.map((message) => (
            <div key={message.id} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[92%] rounded-lg p-3 space-y-2 ${message.role === 'user' ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-900'}`}>
                {message.text && <p className="text-sm whitespace-pre-wrap">{message.text}</p>}
                {message.tools?.map((tool, index) => (
                  <div key={`${message.id}-${index}`} className="text-xs border border-gray-300 rounded-md p-2 bg-white text-gray-800">
                    <p className="font-semibold">{tool.name.replaceAll('_', ' ')}</p>
                    {tool.summary && <p className="mt-1">{tool.summary}</p>}
                    {tool.reverted && tool.reason && <p className="mt-1 text-red-700">{tool.reason}</p>}
                    {tool.etherscan && (
                      <a href={tool.etherscan} className="block mt-1 text-indigo-700 break-all">
                        View this transaction on Etherscan
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
          {busy && <p className="text-sm text-gray-500">Lucho is checking…</p>}
          {error && <p className="text-sm text-red-700">{error}</p>}
        </div>

        <form
          className="bg-white rounded-b-lg shadow p-3 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            void send(input)
          }}
        >
          <input
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Ask Lucho"
            className="flex-1 min-w-0 px-3 py-3 border border-gray-300 rounded-lg text-sm"
            disabled={busy}
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            className="bg-indigo-600 disabled:opacity-50 text-white font-medium px-4 py-3 rounded-lg"
          >
            Send
          </button>
        </form>
      </div>
    </div>
  )
}
