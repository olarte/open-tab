'use client'

import { useEffect, useRef, useState } from 'react'
import { zeroAddress } from 'viem'
import { Badge } from '@/components/ui'
import { config, txUrl } from '@/lib/config'
import { collectDemoLogs, demoSources, readDemoHeader, stampEvents } from '@/lib/demo/load'
import { formatDemoUsdc, relativeAge, roundupSaves, shortHash, type RoundupSave } from '@/lib/demo/story'
import { demoFromBlock } from '@/lib/demo/window'
import type { HcsEntry } from '@/lib/hedera/types'
import { bindVisiblePoll, LIVE_POLL_MS, LiveMark } from '@/components/live'
import { actualSplit, targetPortfolio } from '@/lib/pitch/portfolio'

type InferenceStatus = {
  online?: boolean
  priceHbar?: string | null
  count?: number | null
  totalHbar?: string | null
  latestUrl?: string | null
}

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
  inference?: InferenceStatus | null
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

function InferencePanel({ inference }: { inference?: InferenceStatus | null }) {
  const live = inference?.online === true
  const blank = '—'
  return (
    <div className="rounded-lg border border-gray-400 bg-background p-3">
      <p className="text-label-14">Every decision is paid by Lucho, from his own Hedera wallet, over x402</p>
      <p className="mt-1 text-copy-13 text-gray-900">{live ? 'Paid from his wallet' : 'Coming online'}</p>
      <dl className="mt-2 grid grid-cols-3 gap-2">
        <div>
          <dt className="text-label-12 text-gray-900">Price</dt>
          <dd className="text-label-14">{live && inference?.priceHbar ? inference.priceHbar : blank}</dd>
        </div>
        <div>
          <dt className="text-label-12 text-gray-900">Paid decisions</dt>
          <dd className="text-label-14">{live && typeof inference?.count === 'number' ? inference.count : blank}</dd>
        </div>
        <div>
          <dt className="text-label-12 text-gray-900">Total spent</dt>
          <dd className="text-label-14">{live && inference?.totalHbar ? inference.totalHbar : blank}</dd>
        </div>
      </dl>
      {live && inference?.latestUrl ? (
        <a className="mt-2 inline-flex text-label-13 text-blue-900" href={inference.latestUrl}>Latest payment on HashScan</a>
      ) : (
        <p className="mt-2 text-label-13 text-gray-900">Latest payment {blank}</p>
      )}
    </div>
  )
}

function Donut() {
  const radius = 36
  const turn = 2 * Math.PI * radius
  let cursor = 0
  return (
    <svg viewBox="0 0 100 100" className="h-28 w-28 shrink-0" aria-hidden>
      {targetPortfolio.map((slice) => {
        const length = (slice.pct / 100) * turn
        const ring = (
          <circle
            key={slice.symbol}
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke={slice.color}
            strokeWidth="14"
            strokeDasharray={`${length} ${turn - length}`}
            strokeDashoffset={-cursor}
            transform="rotate(-90 50 50)"
          />
        )
        cursor += length
        return ring
      })}
    </svg>
  )
}

function txLink(tx: unknown): string | null {
  if (typeof tx !== 'string' || !tx || tx === 'null') return null
  return `https://hashscan.io/testnet/transaction/${encodeURIComponent(tx)}`
}

function RoundupSavings() {
  const [saves, setSaves] = useState<RoundupSave[]>([])
  const [ready, setReady] = useState<bigint | null>(null)
  const [missing, setMissing] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const seen = useRef(new Set<string>())
  const cursor = useRef<bigint | null>(null)

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    const sources = demoSources()
    const vault = config.contracts.roundupVault === zeroAddress ? null : config.contracts.roundupVault
    const household = config.bloxchain.basicAccount
    const agent = config.lucho
    let stopped = false
    let busy = false

    async function tick() {
      if (stopped || busy) return
      if (!vault) {
        setMissing(true)
        setReady(null)
        return
      }
      busy = true
      try {
        let latest = 0n
        for (const source of sources) {
          if (!source.getBlockNumber) continue
          try {
            latest = await source.getBlockNumber()
            break
          } catch {
            latest = 0n
          }
        }
        if (latest === 0n) return
        const from = demoFromBlock(latest, null, cursor.current)
        const logs = await collectDemoLogs(sources, {
          fromBlock: from,
          toBlock: latest,
          checkout: config.contracts.checkout,
          credit: config.contracts.credit,
          cover: config.contracts.agentCover === zeroAddress ? null : config.contracts.agentCover,
          vault,
          household,
          agent,
        })
        await stampEvents(sources, logs)
        const fresh = roundupSaves(logs).filter((row) => {
          if (seen.current.has(row.id)) return false
          seen.current.add(row.id)
          return true
        })
        if (fresh.length) setSaves((current) => [...fresh].reverse().concat(current))
        const header = await readDemoHeader(sources, {
          cover: config.contracts.agentCover === zeroAddress ? null : config.contracts.agentCover,
          credit: config.contracts.credit,
          vault,
          household,
          agent,
        })
        if (!stopped) {
          setReady(header.saved)
          setMissing(false)
          cursor.current = latest
        }
      } catch {
        // Keep the last list. The next poll tries again.
      } finally {
        busy = false
      }
    }

    const stopPoll = bindVisiblePoll(() => void tick(), LIVE_POLL_MS)
    return () => {
      stopped = true
      stopPoll()
    }
  }, [])

  return (
    <section className="mt-3 rounded-lg border border-gray-400 bg-background p-3" data-pitch-control>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-label-14">Round-up savings</h2>
        <p className="text-copy-13 text-gray-900">
          Ready to invest {ready === null ? '—' : formatDemoUsdc(ready)}
        </p>
      </div>
      <p className="mt-1 text-copy-13 text-gray-900">USDC saved on Sepolia and not yet invested. Decisions stay in the list beside this.</p>
      {missing ? <p className="mt-2 text-copy-13 text-gray-900">The round-up vault is not on Sepolia yet.</p> : null}
      <ul className="mt-2 max-h-36 space-y-1 overflow-y-auto">
        {saves.map((save) => (
          <li key={save.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-t border-gray-400 py-1.5 text-copy-13">
            <span className="num">{save.amount}</span>
            <span className="min-w-0 flex-1 text-gray-900">{save.purchase ?? '—'}</span>
            <a className="num text-blue-900" href={txUrl(save.txHash)} target="_blank" rel="noreferrer">{shortHash(save.txHash)}</a>
            <span className="text-gray-900">{relativeAge(save.timestamp, now)}</span>
          </li>
        ))}
        {!missing && saves.length === 0 ? <li className="text-copy-13 text-gray-900">No round-up yet.</li> : null}
      </ul>
    </section>
  )
}

export function HederaSlide() {
  const [status, setStatus] = useState<Status | null>(null)
  const [error, setError] = useState('')
  const [fresh, setFresh] = useState<number | null>(null)
  const [updatedAt, setUpdatedAt] = useState<number | null>(null)
  const seen = useRef<Set<number> | null>(null)

  useEffect(() => {
    let stop = false
    let busy = false
    async function load() {
      if (stop || busy) return
      busy = true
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
        setUpdatedAt(Date.now())
      } catch (reason) {
        if (!stop) setError(reason instanceof Error ? reason.message : 'Could not read Hedera.')
      } finally {
        busy = false
      }
    }
    const stopPoll = bindVisiblePoll(() => void load(), LIVE_POLL_MS)
    return () => {
      stop = true
      stopPoll()
    }
  }, [])

  const messages = [...(status?.messages ?? [])].sort((a, b) => b.sequence - a.sequence)
  const signal = status?.signal
  const rate = signal?.hbarUsd ?? signal?.spot
  const actual = status?.balances && typeof rate === 'number'
    ? actualSplit(Number(status.balances.hbar), Number(status.balances.usdc), rate)
    : null

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-6xl flex-col overflow-y-auto px-4 py-4 pb-16 md:px-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-label-14 text-gray-900">Hedera testnet · Smart DCA</p>
        <LiveMark at={updatedAt} />
      </div>
      <h1 className="mt-1 text-[clamp(26px,3vw,40px)] font-semibold leading-none tracking-[-0.03em]">
        Lucho invests the savings
      </h1>
      <RoundupSavings />
      <div className="mt-3 grid min-h-0 gap-3 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <div className="space-y-3">
          <div className="rounded-lg border border-gray-400 bg-background p-3">
            <p className="text-label-12 text-gray-900">Target portfolio</p>
            <p className="mt-1 text-copy-13 text-gray-900">Tokenized stocks on Hedera mainnet via SaucerSwap. Testnet uses HBAR and USDC.</p>
            <div className="mt-2 flex items-center gap-3">
              <Donut />
              <ul className="grid flex-1 grid-cols-2 gap-x-3 gap-y-1">
                {targetPortfolio.map((slice) => (
                  <li key={slice.symbol} className="flex items-center gap-2 text-copy-13">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: slice.color }} />
                    <span className="font-medium">{slice.pct}%</span>
                    <span className="text-gray-900">{slice.label}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="rounded-lg border border-gray-400 bg-background p-3">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-label-12 text-gray-900">Actual portfolio · Lucho {status?.accountId || '0.0.11752243'}</p>
              <p className="text-copy-13 text-gray-900">HBAR/USD {money(rate)}</p>
            </div>
            {actual && status?.balances ? (
              <>
                <div className="mt-2 flex h-8 overflow-hidden rounded-full bg-gray-200">
                  <div className="h-full bg-[#6d28d9]" style={{ width: `${actual.hbarPct}%` }} />
                  <div className="h-full bg-[#0f766e]" style={{ width: `${actual.usdcPct}%` }} />
                </div>
                <p className="mt-2 text-copy-14">
                  <span className="font-medium">{actual.hbarPct.toFixed(1)}% HBAR</span>
                  <span className="text-gray-900"> · {status.balances.hbar} HBAR · {money(actual.hbarValue)}</span>
                </p>
                <p className="text-copy-14">
                  <span className="font-medium">{actual.usdcPct.toFixed(1)}% USDC</span>
                  <span className="text-gray-900"> · {status.balances.usdc} USDC · {money(Number(status.balances.usdc))}</span>
                </p>
              </>
            ) : (
              <p className="mt-2 text-copy-14 text-gray-900">{status?.balances ? `${status.balances.hbar} HBAR · ${status.balances.usdc} USDC` : 'Reading the mirror node'}</p>
            )}
            <p className="mt-2 text-copy-13 text-gray-900">
              30d {money(signal?.avg30)} · drawdown {typeof signal?.drawdown === 'number' ? `${(signal.drawdown * 100).toFixed(1)}%` : '—'}
            </p>
            <a
              className="mt-3 inline-flex text-[15px] font-medium text-blue-900 underline decoration-blue-900/40 underline-offset-2"
              href="https://hashscan.io/testnet/account/0.0.11752243"
              target="_blank"
              rel="noopener"
              onClick={(event) => event.stopPropagation()}
            >
              See Lucho&apos;s wallet live → 0.0.11752243 on HashScan
            </a>
          </div>
          <InferencePanel inference={status?.inference} />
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
          <ul className="mt-2 max-h-[min(58vh,520px)] space-y-2 overflow-y-auto">
            {messages.map((entry) => {
              const who = decider(entry)
              const parsed = entry.parsed
              const link = txLink(parsed?.tx)
              const title = `#${entry.sequence} ${String(parsed?.action || 'message')}${parsed?.hbarIn !== undefined ? ` · ${String(parsed.hbarIn)} HBAR` : ''}`
              const body = (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-label-14">{title}</p>
                    {who ? <Badge tone={who.tone}>{who.label}</Badge> : null}
                  </div>
                  {typeof parsed?.reasoning === 'string' ? <p className="mt-1 line-clamp-1 text-copy-13 text-gray-900">{parsed.reasoning}</p> : null}
                  {link ? <p className="mt-1 text-label-13 text-blue-900">Transaction on HashScan</p> : null}
                </>
              )
              return (
                <li key={entry.sequence} className={entry.sequence === fresh ? 'pitch-arrive' : ''}>
                  {link ? (
                    <a className="block rounded-md outline-offset-2 hover:bg-gray-100" href={link} target="_blank" rel="noopener" onClick={(event) => event.stopPropagation()}>
                      {body}
                    </a>
                  ) : body}
                  {entry.hashscan ? (
                    <a className="mt-1 inline-flex text-label-13 text-blue-900" href={entry.hashscan} target="_blank" rel="noopener" onClick={(event) => event.stopPropagation()}>
                      Message on HashScan
                    </a>
                  ) : null}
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
