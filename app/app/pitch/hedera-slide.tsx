'use client'

import { useEffect, useRef, useState } from 'react'
import { Badge } from '@/components/ui'
import type { HcsEntry } from '@/lib/hedera/types'

type Status = {
  accountId: string
  topicId: string
  topicUrl: string
  maxBuyHbar: string
  maxDayHbar: string
  maxSlippageBps: number
  feeReserveHbar?: string
  balances: { hbar: string; usdc: string } | null
  messages: HcsEntry[]
  messageError: string | null
  signal?: { spot?: number; avg30?: number; drawdown?: number; hbarUsd?: number }
}

function money(value: number | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value) || value === 0) return '—'
  return `$${value.toLocaleString('en-US', { maximumFractionDigits: 4 })}`
}

function decider(entry: HcsEntry): { label: string; tone: 'blue' | 'amber' } | null {
  const decision = entry.parsed?.decision
  if (!decision || typeof decision !== 'object') return null
  const row = decision as { decidedBy?: unknown; modelName?: unknown; source?: unknown }
  const by = row.decidedBy ?? row.source
  if (by === 'model') {
    const name = typeof row.modelName === 'string' && row.modelName ? row.modelName : 'model'
    return { label: `Decided by: ${name}`, tone: 'blue' }
  }
  if (by === 'baseline') return { label: 'Baseline rule', tone: 'amber' }
  return null
}

function txLink(tx: unknown): string | null {
  if (typeof tx !== 'string' || !tx || tx === 'null') return null
  return `https://hashscan.io/testnet/transaction/${encodeURIComponent(tx)}`
}

export function HederaSlide() {
  const [status, setStatus] = useState<Status | null>(null)
  const [error, setError] = useState('')
  const [fresh, setFresh] = useState<number | null>(null)
  const seen = useRef<Set<number> | null>(null)

  useEffect(() => {
    let stop = false
    async function load() {
      try {
        const response = await fetch('/api/hedera/status', { cache: 'no-store' })
        if (!response.ok) throw new Error('The Hedera status request failed.')
        const body = await response.json() as Status
        if (stop) return
        const sequences = new Set((body.messages ?? []).map((entry) => entry.sequence))
        if (seen.current) {
          const arrived = [...sequences].filter((sequence) => !seen.current?.has(sequence))
          setFresh(arrived.length ? Math.max(...arrived) : null)
        }
        seen.current = sequences
        setStatus(body)
        setError('')
      } catch (reason) {
        if (!stop) setError(reason instanceof Error ? reason.message : 'Could not read Hedera.')
      }
    }
    load()
    const timer = window.setInterval(load, 5_000)
    return () => {
      stop = true
      window.clearInterval(timer)
    }
  }, [])

  const messages = [...(status?.messages ?? [])].sort((a, b) => b.sequence - a.sequence)
  const signal = status?.signal

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-5xl flex-col overflow-y-auto px-5 py-6 pb-20 md:px-8">
      <p className="text-label-14 text-gray-900">Hedera testnet · Smart DCA</p>
      <h1 className="mt-1 text-[clamp(28px,3.2vw,44px)] font-semibold leading-none tracking-[-0.03em]">
        Lucho invests the savings
      </h1>
      <div className="mt-4 grid gap-3 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div className="space-y-3">
          <div className="rounded-lg border border-gray-400 bg-background p-4">
            <p className="text-label-12 text-gray-900">Lucho · {status?.accountId || '0.0.11752243'}</p>
            <p className="text-heading-24 mt-1">{status?.balances ? `${status.balances.hbar} HBAR` : '—'}</p>
            <p className="text-copy-16 text-gray-900">{status?.balances ? `${status.balances.usdc} USDC` : 'Reading the mirror node'}</p>
            <p className="mt-3 text-copy-14 text-gray-900">
              HBAR/USD {money(signal?.hbarUsd ?? signal?.spot)} · 30d {money(signal?.avg30)} · drawdown {typeof signal?.drawdown === 'number' ? `${(signal.drawdown * 100).toFixed(1)}%` : '—'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge>Per buy {status?.maxBuyHbar ?? '0.5000'} HBAR</Badge>
            <Badge>Per day {status?.maxDayHbar ?? '2.0000'} HBAR</Badge>
            <Badge>Slippage {status?.maxSlippageBps ?? 100} bps</Badge>
            <Badge>Fee reserve {status?.feeReserveHbar ?? '1.0000'} HBAR</Badge>
          </div>
        </div>
        <div className="min-h-0 rounded-lg border border-gray-400 bg-background p-4">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-label-14">Latest decisions</p>
            {status?.topicUrl ? (
              <a className="text-label-13 text-blue-900" href={status.topicUrl}>Topic {status.topicId}</a>
            ) : null}
          </div>
          {error ? <p className="mt-2 text-copy-14 text-amber-900">{error}</p> : null}
          {status?.messageError ? <p className="mt-2 text-copy-14 text-amber-900">{status.messageError}</p> : null}
          <ul className="mt-2 space-y-2 overflow-y-auto">
            {messages.map((entry) => {
              const who = decider(entry)
              const parsed = entry.parsed
              const link = txLink(parsed?.tx)
              return (
                <li key={entry.sequence} className={entry.sequence === fresh ? 'pitch-arrive' : ''}>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-label-14">#{entry.sequence} {String(parsed?.action || 'message')}{parsed?.hbarIn !== undefined ? ` · ${String(parsed.hbarIn)} HBAR` : ''}</p>
                    {who ? <Badge tone={who.tone}>{who.label}</Badge> : null}
                  </div>
                  {typeof parsed?.reasoning === 'string' ? <p className="mt-1 line-clamp-2 text-copy-13 text-gray-900">{parsed.reasoning}</p> : null}
                  <p className="mt-1 flex flex-wrap gap-3">
                    {entry.hashscan ? <a className="text-label-13 text-blue-900" href={entry.hashscan}>Message on HashScan</a> : null}
                    {link ? <a className="text-label-13 text-blue-900" href={link}>Transaction</a> : null}
                  </p>
                </li>
              )
            })}
            {!messages.length && !error ? <li className="text-copy-14 text-gray-900">Reading the topic.</li> : null}
          </ul>
        </div>
      </div>
    </div>
  )
}
