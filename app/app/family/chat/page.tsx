'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Note, Spinner } from '@/components/ui'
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
    <div className="flex min-h-0 flex-1 flex-col bg-background">
      <div className="flex items-start justify-between gap-3 border-b border-gray-400 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="min-w-0">
          <h1 className="text-heading-20">Lucho</h1>
          <a className="text-copy-13 text-blue-900 break-all" href={`https://sepolia.app.ens.domains/${config.ens.agent}`}>
            {config.ens.agent}
          </a>
        </div>
        <Link href="/family" className="inline-flex min-h-11 shrink-0 items-center text-label-14 text-gray-900">Household</Link>
      </div>

      <div className="flex gap-2 overflow-x-auto border-b border-gray-400 px-4 py-2">
        {prompts.map((prompt) => (
          <button
            key={prompt.label}
            type="button"
            onClick={() => send(prompt.text)}
            disabled={busy}
            className="min-h-11 shrink-0 rounded-md border border-gray-400 bg-gray-100 px-3 text-label-14 text-gray-1000 disabled:opacity-50"
          >
            {prompt.label}
          </button>
        ))}
      </div>

      <div ref={listRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {messages.length === 0 && (
          <p className="text-copy-14 text-gray-900">
            Lucho works for CasaOlarte. Ask in Spanish or English. He checks the chain before he spends, and he will not say a payment happened unless the transaction confirmed.
          </p>
        )}
        {messages.map((message) => (
          <div key={message.id} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[92%] space-y-2 rounded-lg px-3 py-3 ${message.role === 'user' ? 'bg-gray-1000 text-background' : 'border border-gray-400 bg-background text-gray-1000'}`}>
              {message.text && <p className="text-copy-14 whitespace-pre-wrap">{message.text}</p>}
              {message.tools?.map((tool, index) => (
                <div key={`${message.id}-${index}`} className="rounded-md border border-gray-400 bg-background p-2 text-copy-13 text-gray-1000">
                  <p className="text-label-13">{tool.name.replaceAll('_', ' ')}</p>
                  {tool.summary && <p className="mt-1">{tool.summary}</p>}
                  {tool.reverted && tool.reason && <p className="mt-1 text-red-900">{tool.reason}</p>}
                  {tool.etherscan && (
                    <a href={tool.etherscan} className="mt-1 block break-all text-blue-900">
                      {tool.etherscan.includes('hashscan.io') ? 'View this swap on HashScan' : 'View this transaction on Etherscan'}
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
        {busy && <Spinner label="Lucho is checking…" />}
        {error && <Note tone="red">{error}</Note>}
      </div>

      <form
        className="sticky bottom-0 flex gap-2 border-t border-gray-400 bg-background px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        onSubmit={(event) => {
          event.preventDefault()
          void send(input)
        }}
      >
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Ask Lucho"
          className="min-h-11 min-w-0 flex-1 rounded-md border border-gray-400 bg-background px-3 text-copy-16 text-gray-1000"
          disabled={busy}
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          className="min-h-11 rounded-md bg-gray-1000 px-4 text-label-14 text-background disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </div>
  )
}
