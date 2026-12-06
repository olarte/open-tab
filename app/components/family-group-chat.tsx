'use client'

import { useEffect, useRef, useState } from 'react'
import { TRY_SENDERS } from '@/lib/agent/try-budget'

export const TRY_PROMPTS = [
  { label: 'Diapers', text: "We're out of diapers, can you get them from El Paraíso?" },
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
      className={`flex min-h-0 flex-1 flex-col overflow-hidden bg-[#0b141a] text-[#e9edef] ${page ? 'h-full' : 'min-h-[220px] rounded-xl border border-[#2a3942]'}`}
    >
      <header className="flex items-center gap-2 bg-[#202c33] px-3 py-2">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#6e4b32] text-[14px]" aria-hidden>🏠</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-semibold leading-tight">Casa Olarte</p>
          <p className="truncate text-[11px] leading-tight text-[#8696a0]">Family group · Lucho</p>
        </div>
        <label className="shrink-0 text-[11px] text-[#8696a0]">
          <span className="sr-only">Speaking as</span>
          <select
            value={sender}
            onChange={(event) => setSender(event.target.value as (typeof TRY_SENDERS)[number])}
            className="min-h-11 rounded-md bg-[#2a3942] px-2 text-[13px] text-[#e9edef]"
          >
            {TRY_SENDERS.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        </label>
        {page ? null : (
          <a href="/try" className="shrink-0 text-[12px] font-semibold text-[#53bdeb]">Open</a>
        )}
      </header>
      {page ? (
        <p className="bg-[#111b21] px-3 py-2 text-[14px] leading-snug text-[#e9edef]">
          You&apos;re in the Olarte family group. Ask Lucho to buy something on the tab.
        </p>
      ) : null}
      <div className="flex gap-1.5 overflow-x-auto bg-[#111b21] px-2 py-1.5">
        {TRY_PROMPTS.map((prompt) => (
          <button
            key={prompt.label}
            type="button"
            disabled={busy}
            onClick={() => void send(prompt.text)}
            className="min-h-11 shrink-0 rounded-full border border-[#2a3942] bg-[#202c33] px-3 text-[12px] text-[#e9edef] disabled:opacity-50"
          >
            {prompt.label}
          </button>
        ))}
      </div>
      <div ref={listRef} className="min-h-0 flex-1 space-y-2 overflow-y-auto px-2 py-2">
        {messages.map((message) => (
          <div key={message.id} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[92%] rounded-lg px-2.5 py-1.5 text-[13px] leading-snug ${message.role === 'user' ? 'rounded-tr-sm bg-[#005c4b]' : 'rounded-tl-sm bg-[#202c33]'}`}>
              {message.role === 'user' ? <p className="text-[11px] font-semibold text-[#8fd4f5]">{message.sender}</p> : (
                <p className="text-[11px] font-semibold text-[#53bdeb]">Lucho</p>
              )}
              <p className="whitespace-pre-wrap">{message.text}</p>
              {message.tools?.map((tool, index) => (
                <div key={`${message.id}-${index}`} className="mt-1 text-[12px] text-[#d1d7db]">
                  {tool.summary ? <p>{tool.summary}</p> : null}
                  {tool.etherscan ? (
                    <a href={tool.etherscan} target="_blank" rel="noreferrer" className="mt-0.5 inline-flex min-h-11 items-center text-[#53bdeb]">
                      {linkLabel(tool.etherscan)}
                    </a>
                  ) : null}
                </div>
              ))}
              {message.budgetLine ? <p className="mt-1 text-[12px] text-[#ffd279]">{message.budgetLine}</p> : null}
              {message.recent && message.recent.length > 0 ? (
                <ul className="mt-1 space-y-0.5 text-[12px]">
                  {message.recent.map((item) => (
                    <li key={item.href}>
                      <a href={item.href} target="_blank" rel="noreferrer" className="text-[#53bdeb]">{item.label}</a>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </div>
        ))}
        {busy ? (
          <div className="flex justify-start">
            <p className="rounded-lg rounded-tl-sm bg-[#202c33] px-2.5 py-1.5 text-[13px] text-[#8696a0]">Lucho is typing…</p>
          </div>
        ) : null}
      </div>
      {error ? <p className="px-3 pb-1 text-[12px] text-[#ffd279]">{error}</p> : null}
      <form
        className="flex items-center gap-2 bg-[#202c33] px-2 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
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
          className="min-h-11 min-w-0 flex-1 rounded-full bg-[#2a3942] px-3 text-[16px] text-[#e9edef] outline-none placeholder:text-[#8696a0]"
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          className="min-h-11 rounded-full bg-[#00a884] px-3 text-[13px] font-semibold text-[#111b21] disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </section>
  )
}
