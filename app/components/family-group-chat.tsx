'use client'

import { useEffect, useRef, useState } from 'react'
import { TRY_SENDERS } from '@/lib/agent/try-budget'

export const TRY_PROMPTS = [
  { label: 'Diapers', text: "We're out of diapers. Can you get them from the diaper shop?" },
  { label: 'Our tab', text: "What's our tab?" },
  { label: 'Pay it back', text: 'Pay it back' },
]

const ACTION_TOOLS = new Set([
  'pay_merchant',
  'open_tab',
  'repay_tab',
  'get_insurance_quote',
  'insurance_status',
])

type ToolCard = {
  name: string
  summary?: string
  etherscan?: string
  reverted?: boolean
  confirmed?: boolean
}

type Receipt = { label: string; href: string }

type ChatMessage = {
  id: string
  role: 'user' | 'assistant'
  sender?: string
  text: string
  tools?: ToolCard[]
  recent?: Receipt[]
  budgetLine?: string | null
}

function hold(event: { stopPropagation: () => void }) {
  event.stopPropagation()
}

function linkLabel(href: string): string {
  return href.includes('hashscan.io') ? 'View on HashScan' : 'View on Sepolia'
}

function historyText(message: ChatMessage): string {
  const extra = (message.tools ?? []).map((tool) => tool.summary).filter(Boolean).join('\n')
  return [message.text, extra].filter(Boolean).join('\n')
}

export function FamilyGroupChat({
  variant,
  onAction,
}: {
  variant: 'panel' | 'page'
  onAction?: () => void
}) {
  const [sender, setSender] = useState<(typeof TRY_SENDERS)[number]>('Ze')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const rootRef = useRef<HTMLElement>(null)
  const page = variant === 'page'

  useEffect(() => {
    const node = rootRef.current
    if (!node) return
    const stop = (event: Event) => event.stopPropagation()
    node.addEventListener('keydown', stop)
    node.addEventListener('keyup', stop)
    return () => {
      node.removeEventListener('keydown', stop)
      node.removeEventListener('keyup', stop)
    }
  }, [])

  useEffect(() => {
    const list = listRef.current
    if (list) list.scrollTop = list.scrollHeight
  }, [messages, busy])

  async function send(text: string) {
    const value = text.trim()
    if (!value || busy) return
    setError('')
    const next: ChatMessage[] = [...messages, { id: crypto.randomUUID(), role: 'user', sender, text: value }]
    setMessages(next)
    setInput('')
    setBusy(true)
    try {
      const response = await fetch('/api/try', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderName: sender,
          messages: next.map((message) => ({ role: message.role, text: historyText(message) })),
        }),
      })
      const body = await response.json().catch(() => null) as {
        error?: string
        reply?: string
        tools?: ToolCard[]
        recent?: Receipt[]
        budgetLine?: string | null
      } | null
      if (!response.ok || !body) {
        setError(body?.error || 'Lucho could not answer just now. Try again.')
        return
      }
      const tools = body.tools ?? []
      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          text: body.reply || 'I could not answer that.',
          tools,
          recent: body.recent ?? [],
          budgetLine: body.budgetLine,
        },
      ])
      if (onAction && tools.some((tool) => ACTION_TOOLS.has(tool.name) || tool.etherscan)) onAction()
    } catch {
      setError('Lucho could not answer just now. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section
      ref={rootRef}
      data-pitch-control
      onKeyDown={hold}
      onKeyUp={hold}
      onPointerDown={hold}
      onClick={hold}
      className={`flex min-h-0 flex-1 flex-col overflow-hidden bg-background text-gray-1000 ${page ? 'h-full' : 'min-h-[220px] rounded-lg border border-gray-400 shadow-material'}`}
    >
      <header className="flex items-center gap-2 border-b border-gray-400 px-3 py-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-label-14">Casa Olarte</p>
          <p className="truncate text-label-12 text-gray-900">Family group · Lucho</p>
        </div>
        <label className="shrink-0">
          <span className="sr-only">Speaking as</span>
          <select
            value={sender}
            onChange={(event) => setSender(event.target.value as (typeof TRY_SENDERS)[number])}
            className="min-h-11 rounded-md border border-gray-400 bg-background px-2 text-label-14 text-gray-1000"
          >
            {TRY_SENDERS.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        </label>
        {page ? null : (
          <a href="/try" className="shrink-0 text-label-13 text-blue-900">Open</a>
        )}
      </header>
      {page ? (
        <p className="border-b border-gray-400 px-3 py-2 text-copy-14 text-gray-900">
          You&apos;re in the Olarte family group. Ask Lucho to buy something on the tab.
        </p>
      ) : null}
      <div className="flex gap-2 overflow-x-auto border-b border-gray-400 px-3 py-2">
        {TRY_PROMPTS.map((prompt) => (
          <button
            key={prompt.label}
            type="button"
            disabled={busy}
            onClick={() => void send(prompt.text)}
            className="min-h-11 shrink-0 rounded-md border border-gray-400 bg-gray-100 px-3 text-label-14 text-gray-1000 disabled:opacity-50"
          >
            {prompt.label}
          </button>
        ))}
      </div>
      <div ref={listRef} className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-3">
        {messages.map((message) => {
          const mine = message.role === 'user'
          return (
            <div key={message.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[92%] rounded-lg px-3 py-2 ${mine ? 'bg-gray-1000 text-background' : 'border border-gray-400 bg-background text-gray-1000'}`}>
                <p className={`text-label-12 ${mine ? 'text-background/70' : 'text-gray-900'}`}>{mine ? message.sender : 'Lucho'}</p>
                <p className="whitespace-pre-wrap text-copy-14">{message.text}</p>
                {message.tools?.map((tool, index) => (
                  <div key={`${message.id}-${index}`} className="mt-2 rounded-md border border-gray-400 bg-background px-2 py-1.5 text-copy-13 text-gray-1000">
                    {tool.summary ? <p>{tool.summary}</p> : null}
                    {tool.etherscan ? (
                      <a href={tool.etherscan} target="_blank" rel="noreferrer" className="mt-1 inline-flex min-h-11 items-center text-label-13 text-blue-900">
                        {linkLabel(tool.etherscan)}
                      </a>
                    ) : null}
                  </div>
                ))}
                {message.budgetLine ? <p className="mt-1 text-copy-13 text-amber-900">{message.budgetLine}</p> : null}
                {message.recent && message.recent.length > 0 ? (
                  <ul className="mt-1 space-y-1 text-copy-13">
                    {message.recent.map((item) => (
                      <li key={item.href}>
                        <a href={item.href} target="_blank" rel="noreferrer" className="text-blue-900">{item.label}</a>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </div>
          )
        })}
        {busy ? (
          <div className="flex justify-start">
            <p className="rounded-lg border border-gray-400 bg-background px-3 py-2 text-copy-14 text-gray-900">Lucho is typing…</p>
          </div>
        ) : null}
      </div>
      {error ? (
        <p className="mx-3 mb-2 rounded-md border border-red-700/40 bg-red-100 px-3 py-2 text-copy-13 text-red-1000">{error}</p>
      ) : null}
      <form
        className="flex items-center gap-2 border-t border-gray-400 bg-background px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
        onSubmit={(event) => {
          event.preventDefault()
          void send(input)
        }}
      >
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          maxLength={500}
          placeholder="Message"
          disabled={busy}
          className="min-h-11 min-w-0 flex-1 rounded-md border border-gray-400 bg-background px-3 text-copy-16 text-gray-1000 outline-none placeholder:text-gray-700"
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          className="min-h-11 rounded-md bg-gray-1000 px-3 text-label-14 text-background disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </section>
  )
}
