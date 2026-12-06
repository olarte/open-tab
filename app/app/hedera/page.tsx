'use client'

import { useEffect, useState } from 'react'
import { Badge, Button, Card, Note, Spinner } from '@/components/ui'
import { runHederaFromPage } from './actions'
import type { DcaRun, HcsEntry, PendingSwap, PublicSignal, ReferenceQuote } from '@/lib/hedera/types'

type Status = {
  network: string
  accountId: string
  evmAddress: string
  topicId: string
  topicUrl: string
  routerId: string
  v1PoolId: string
  candlePoolId: string
  dryRun: boolean
  keyConfigured: boolean
  requireApproval: boolean
  maxBuyHbar: string
  maxDayHbar: string
  monthlyBudgetHbar: string
  maxSlippageBps: number
  signal: PublicSignal
  reference: ReferenceQuote
  last: DcaRun | null
  pending: PendingSwap | null
  spentTodayHbar: string
  messages: HcsEntry[]
  messageError: string | null
  inference?: {
    online?: boolean
    priceHbar?: string | null
    count?: number | null
    totalHbar?: string | null
    latestUrl?: string | null
  } | null
}

function Spark({ values }: { values: number[] }) {
  if (values.length < 2) return <p className="text-copy-14 text-gray-900">No HBAR/USD history yet.</p>
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const width = 320
  const height = 88
  const points = values.map((value, index) => {
    const x = (index / (values.length - 1)) * width
    const y = height - ((value - min) / span) * (height - 8) - 4
    return `${x.toFixed(1)},${y.toFixed(1)}`
  }).join(' ')
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-24 w-full" role="img" aria-label="Pool conversion rate">
      <polyline fill="none" stroke="currentColor" strokeWidth="2" points={points} />
    </svg>
  )
}

function money(value: number): string {
  if (!Number.isFinite(value) || value === 0) return '—'
  return value.toLocaleString('en-US', { maximumFractionDigits: 6 })
}

function txLink(tx: unknown): string | null {
  if (typeof tx !== 'string' || !tx) return null
  return `https://hashscan.io/testnet/transaction/${encodeURIComponent(tx)}`
}

function deciderLabel(decision: DcaRun): string {
  const by = decision.decidedBy ?? (decision.model.source === 'baseline' ? 'baseline' : 'model')
  if (by === 'model') return `Decided by: ${decision.modelName || 'model'}`
  return 'Baseline rule'
}

function messageDecider(parsed: Record<string, unknown> | null): string | null {
  if (!parsed || !parsed.decision || typeof parsed.decision !== 'object') return null
  const decision = parsed.decision as { decidedBy?: unknown; modelName?: unknown; source?: unknown }
  const by = decision.decidedBy ?? decision.source
  if (by === 'model') {
    const name = typeof decision.modelName === 'string' && decision.modelName ? decision.modelName : 'model'
    return `Decided by: ${name}`
  }
  if (by === 'baseline') return 'Baseline rule'
  return null
}

export default function HederaPage() {
  const [status, setStatus] = useState<Status | null>(null)
  const [error, setError] = useState('')
  const [run, setRun] = useState<DcaRun | null>(null)
  const [busy, setBusy] = useState('')
  const [slide, setSlide] = useState(false)

  async function refresh() {
    const response = await fetch('/api/hedera/status', { cache: 'no-store' })
    if (!response.ok) throw new Error('The Hedera status request failed.')
    setStatus(await response.json() as Status)
  }

  useEffect(() => {
    setSlide(new URLSearchParams(window.location.search).get('slide') === '1')
    refresh().catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Could not load Hedera.'))
  }, [])

  async function go(input: { approve?: boolean; dry?: boolean }, label: string) {
    setBusy(label)
    setError('')
    try {
      const result = await runHederaFromPage(input)
      setRun(result)
      await refresh()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The run failed.')
    } finally {
      setBusy('')
    }
  }

  const decision = run ?? status?.last ?? null
  const signal = decision?.signal ?? status?.signal

  return (
    <div className="space-y-6">
      <header>
        <p className="text-label-12 text-gray-900">Hedera testnet · Smart DCA</p>
        <h1 className={slide ? 'text-[clamp(40px,5vw,64px)] font-semibold leading-none tracking-[-0.04em]' : 'text-heading-32 mt-1'}>
          Lucho sizes a USDC buy from price and volatility.
        </h1>
        <p className="text-copy-16 mt-3 text-gray-900">
          Testnet pool liquidity and prices are synthetic. The swap is SaucerSwap V1, WHBAR to USDC, and every decision is written to HCS.
        </p>
      </header>

      {error ? <Note tone="red">{error}</Note> : null}
      {!status && !error ? <Spinner label="Reading the mirror node and SaucerSwap" /> : null}

      {status ? (
        <>
          <div className="flex flex-wrap gap-2">
            <Badge tone={status.dryRun ? 'amber' : 'green'}>{status.dryRun ? 'Dry run' : 'Live within caps'}</Badge>
            <Badge tone={status.keyConfigured ? 'blue' : 'gray'}>{status.keyConfigured ? 'Key configured' : 'No key yet'}</Badge>
            {status.requireApproval ? <Badge tone="amber">Waits for a yes</Badge> : <Badge>Auto within caps</Badge>}
            <Badge>Per buy {status.maxBuyHbar} HBAR</Badge>
            <Badge>Per day {status.maxDayHbar} HBAR</Badge>
            <Badge>Spent today {status.spentTodayHbar}</Badge>
          </div>

          <Card className="p-4">
            <p className="text-label-14">Every decision is paid by Lucho, from his own Hedera wallet, over x402</p>
            <p className="mt-1 text-copy-14 text-gray-900">{status.inference?.online ? 'Paid from his wallet' : 'Coming online'}</p>
            <dl className="mt-3 grid gap-3 sm:grid-cols-3">
              <div>
                <dt className="text-label-12 text-gray-900">Price</dt>
                <dd className="text-label-14">{status.inference?.online && status.inference.priceHbar ? status.inference.priceHbar : '—'}</dd>
              </div>
              <div>
                <dt className="text-label-12 text-gray-900">Paid decisions</dt>
                <dd className="text-label-14">{status.inference?.online && typeof status.inference.count === 'number' ? status.inference.count : '—'}</dd>
              </div>
              <div>
                <dt className="text-label-12 text-gray-900">Total spent</dt>
                <dd className="text-label-14">{status.inference?.online && status.inference.totalHbar ? status.inference.totalHbar : '—'}</dd>
              </div>
            </dl>
            {status.inference?.online && status.inference.latestUrl ? (
              <a className="text-label-14 mt-3 inline-block text-blue-900" href={status.inference.latestUrl}>Latest payment on HashScan</a>
            ) : (
              <p className="text-label-14 mt-3 text-gray-900">Latest payment —</p>
            )}
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-4">
              <p className="text-label-12 text-gray-900">Signals</p>
              <p className="text-heading-24 mt-1">HBAR/USD {signal?.hbarUsd ? `$${money(signal.hbarUsd)}` : '—'}</p>
              <p className="text-copy-14 mt-1 text-gray-900">Mirror-node exchange rate. This is the price the buy is sized from.</p>
              <div className="mt-4 text-gray-1000">
                <Spark values={signal?.closes ?? []} />
              </div>
              <p className="text-copy-14 text-gray-900">
                Spot ${money(signal?.spot ?? 0)} · 7d ${money(signal?.avg7 ?? 0)} · 30d ${money(signal?.avg30 ?? 0)}
              </p>
              <p className="text-copy-14 text-gray-900">
                Daily volatility {money(signal?.vol ?? 0)} · drawdown {signal ? `${(signal.drawdown * 100).toFixed(1)}%` : '—'}
                {signal?.stale ? ' · cached' : ''}
              </p>
              <p className="text-copy-14 text-gray-900">
                Pool {status.candlePoolId} synthetic rate {signal?.poolSpot ? money(signal.poolSpot) : '—'}. Not used to size the buy.
              </p>
              <p className="text-copy-13 mt-2 text-gray-900">{signal?.note} {signal?.source}</p>
            </Card>

            <Card className="p-4">
              <p className="text-label-12 text-gray-900">Router quote</p>
              <p className={slide ? 'mt-2 text-[clamp(28px,3vw,40px)] font-semibold tracking-[-0.03em]' : 'text-heading-24 mt-1'}>
                1 HBAR → {status.reference.usdcOut ? `${status.reference.usdcOut} USDC` : '—'}
              </p>
              <p className="text-copy-14 mt-2 text-gray-900">
                SaucerSwap V1 router {status.routerId}, path WHBAR to USDC {status.signal.tokenId}. Pair {status.v1PoolId}.
              </p>
              {status.reference.error ? <p className="mt-2 text-copy-14 text-amber-900">{status.reference.error}</p> : null}
              <p className="text-copy-13 mt-3 break-all text-gray-900">
                Lucho {status.accountId} · {status.evmAddress}
              </p>
              <a className="text-label-14 mt-2 inline-block text-blue-900" href={`https://hashscan.io/testnet/account/${status.accountId}`}>
                Account on HashScan
              </a>
            </Card>
          </div>

          <Card className="p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-label-12 text-gray-900">Lucho&apos;s decision</p>
                  {decision ? (
                    <Badge tone={decision.decidedBy === 'model' || (decision.decidedBy == null && decision.model.source !== 'baseline') ? 'blue' : 'amber'}>
                      {deciderLabel(decision)}
                    </Badge>
                  ) : null}
                </div>
                <p className={slide ? 'mt-2 text-[clamp(32px,4vw,52px)] font-semibold tracking-[-0.03em]' : 'text-heading-32 mt-1'}>
                  {decision ? `${decision.action === 'buy' ? 'Buy' : 'Skip'} ${decision.action === 'buy' ? `${decision.amountInHbar} HBAR` : ''}` : 'No decision yet'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" disabled={Boolean(busy)} onClick={() => go({}, 'Running')}>
                  {busy === 'Running' ? 'Running' : 'Run now'}
                </Button>
                <Button type="button" variant="secondary" disabled={Boolean(busy)} onClick={() => go({ dry: true }, 'Quoting')}>
                  Quote only
                </Button>
                {status.pending ? (
                  <Button type="button" variant="secondary" disabled={Boolean(busy)} onClick={() => go({ approve: true }, 'Approving')}>
                    Approve
                  </Button>
                ) : null}
              </div>
            </div>
            {decision ? (
              <div className="mt-4 space-y-2">
                <p className="text-copy-16">{decision.summary}</p>
                {decision.model.source === 'baseline' ? (
                  <p className="text-copy-14 text-gray-900">The model was unavailable, so the baseline stands.</p>
                ) : decision.reasoning && !decision.summary.includes(decision.reasoning) ? (
                  <p className="text-copy-14 text-gray-900">{decision.reasoning}</p>
                ) : null}
                {decision.modelError ? <p className="text-copy-13 text-amber-900">{decision.modelError}</p> : null}
                {decision.ledgerSaved === false ? <p className="text-copy-14 text-amber-900">The decision finished, and the ledger on this server was not saved.</p> : null}
                <p className="text-copy-14 text-gray-900">Guard: {decision.guard}</p>
                <p className="text-copy-14 text-gray-900">Baseline: {decision.baseline.action}. {decision.baseline.reason}</p>
                {decision.model.source === 'baseline' ? null : (
                  <p className="text-copy-14 text-gray-900">Model: {decision.model.action}. {decision.model.reason}</p>
                )}
                {decision.quoteOutDisplay ? (
                  <p className="text-copy-14 text-gray-900">Quoted or filled: {decision.quoteOutDisplay} USDC. Slippage cap {decision.maxSlippageBps} bps.</p>
                ) : null}
                {decision.hashscan ? (
                  <a className="text-label-14 text-blue-900" href={decision.hashscan}>View this swap on HashScan</a>
                ) : null}
                <p className="text-copy-13 text-gray-900">
                  Caps this run: buy {decision.caps.maxPerBuyHbar}, day {decision.caps.maxPerDayHbar}, month {decision.caps.monthlyBudgetHbar} HBAR.
                  Available {decision.caps.availableHbar} ({decision.caps.savingsSource}).
                </p>
              </div>
            ) : (
              <p className="text-copy-14 mt-3 text-gray-900">Run now asks Lucho. Quote only never sends a swap.</p>
            )}
            {status.pending ? (
              <Note tone="amber">A buy of {Number(status.pending.amountTinybar) / 1e8} HBAR is waiting for Approve. It expires 30 minutes after {status.pending.createdAt}.</Note>
            ) : null}
          </Card>

          <Card className="p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-label-16">HCS decision log</p>
              {status.topicUrl ? (
                <a className="text-label-14 text-blue-900" href={status.topicUrl}>Topic {status.topicId} on HashScan</a>
              ) : null}
            </div>
            {status.messageError ? <p className="mt-2 text-copy-14 text-amber-900">{status.messageError}</p> : null}
            <ul className="mt-3 divide-y divide-gray-400">
              {status.messages.map((entry) => {
                const parsed = entry.parsed
                const link = txLink(parsed?.tx)
                const who = messageDecider(parsed)
                return (
                  <li key={`${entry.sequence}-${entry.at}`} className="py-3">
                    <p className="text-label-14">#{entry.sequence} {String(parsed?.action || 'message')} · {entry.at ? entry.at.slice(0, 19).replace('T', ' ') : ''}</p>
                    <p className="text-copy-14 text-gray-900">
                      {parsed?.hbarIn !== undefined ? `${String(parsed.hbarIn)} HBAR` : ''}
                      {parsed?.amountOut ? ` → ${String(parsed.amountOut)} base units` : ''}
                      {typeof parsed?.reasoning === 'string' ? `. ${parsed.reasoning}` : ''}
                    </p>
                    {who ? <p className="text-copy-13 text-gray-900">{who}</p> : null}
                    {typeof parsed?.guard === 'string' ? <p className="text-copy-13 text-gray-900">Guard: {parsed.guard}</p> : null}
                    <p className="mt-1 flex flex-wrap gap-3">
                      {entry.hashscan ? <a className="text-label-13 text-blue-900" href={entry.hashscan}>Message on HashScan</a> : null}
                      {link ? <a className="text-label-13 text-blue-900 break-all" href={link}>Transaction</a> : null}
                    </p>
                  </li>
                )
              })}
              {!status.messages.length ? <li className="py-3 text-copy-14 text-gray-900">No messages on the topic yet.</li> : null}
            </ul>
          </Card>
        </>
      ) : null}
    </div>
  )
}
