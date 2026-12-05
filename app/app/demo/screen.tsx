'use client'

import { useEffect, useRef, useState } from 'react'
import { zeroAddress } from 'viem'
import { mockMerchants } from '@/lib/catalog'
import { config, formatUsdc, txUrl } from '@/lib/config'
import { collectDemoLogs, collectReverts, demoSources, readDemoHeader, type DemoHeader, type DemoSource } from '@/lib/demo/load'
import { buildStory, emptySnap, formatDemoUsdc, type DemoOrder, type DemoStep, type LiveSnap } from '@/lib/demo/story'
import { demoFromBlock, parseBlockParam, revertFromBlock } from '@/lib/demo/window'

const shops = mockMerchants.filter((merchant) => merchant.id === 'lacocina' || merchant.id === 'diapershop')

const emptyHeader: DemoHeader = {
  score: null,
  maxCover: null,
  poolAssets: null,
  premiums: null,
  shareAssets: null,
  shareShares: null,
  tab: null,
  saved: null,
}

function money(value: bigint | null): string {
  return value === null ? '—' : formatDemoUsdc(value)
}

function clock(time: number): string {
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    timeZone: 'America/Mexico_City',
  }).format(new Date(time * 1000))
}

function Icon({ kind }: { kind: string }) {
  const bad = kind === 'rejected'
  return (
    <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${bad ? 'bg-red-100 text-red-700' : 'bg-indigo-100 text-indigo-700'}`}>
      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8">
        {bad ? <path d="M6 6l12 12M18 6L6 18" /> : null}
        {kind === 'policy' ? <path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z" /> : null}
        {kind === 'quote' ? <path d="M5 19V5m0 14h14M8 15l3-4 2 2 4-6" /> : null}
        {kind === 'premium' ? <path d="M12 3v18M7 8h7a3 3 0 010 6H9a3 3 0 000 6h8" /> : null}
        {kind === 'tab' ? <path d="M6 4h12v16H6zM9 8h6M9 12h6M9 16h3" /> : null}
        {kind === 'paid' ? <path d="M4 7h16v10H4zM4 11h16" /> : null}
        {kind === 'roundup' ? <path d="M12 19V5M12 5l-4 4M12 5l4 4" /> : null}
        {kind === 'repaid' ? <path d="M5 13l4 4L19 7" /> : null}
        {kind === 'released' ? <path d="M7 11V8a5 5 0 019.5-2M7 11h12v8H7z" /> : null}
        {kind === 'share' || kind === 'score' ? <path d="M4 16l5-5 3 3 8-8" /> : null}
      </svg>
    </span>
  )
}

export function DemoScreen() {
  const [inset, setInset] = useState(380)
  const [steps, setSteps] = useState<DemoStep[]>([])
  const [orders, setOrders] = useState<DemoOrder[]>([])
  const [bought, setBought] = useState<Record<string, number>>({})
  const [header, setHeader] = useState<DemoHeader>(emptyHeader)
  const [watching, setWatching] = useState<string>('Connecting to Sepolia')
  const [problem, setProblem] = useState<string | null>(null)
  const cursor = useRef<bigint | null>(null)
  const since = useRef<bigint | null>(null)
  const seen = useRef(new Set<string>())
  const previous = useRef<Pick<LiveSnap, 'previousScore' | 'previousShareAssets' | 'previousShareShares'>>({
    previousScore: null,
    previousShareAssets: null,
    previousShareShares: null,
  })
  const generation = useRef(0)
  const running = useRef(false)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    since.current = parseBlockParam(params.get('since'))
    const raw = params.get('inset')
    if (raw && /^\d+$/.test(raw)) setInset(Math.min(800, Number(raw)))

    const sources = demoSources()
    const household = config.bloxchain.basicAccount
    const agent = config.lucho
    const checkout = config.contracts.checkout
    const credit = config.contracts.credit
    const cover = config.contracts.agentCover === zeroAddress ? null : config.contracts.agentCover
    const vault = config.contracts.roundupVault === zeroAddress ? null : config.contracts.roundupVault
    let timer = 0
    let stopped = false

    async function blockNumber(list: DemoSource[]): Promise<bigint> {
      let last: unknown
      for (const source of list) {
        try {
          if (source.getBlockNumber) return await source.getBlockNumber()
        } catch (error) {
          last = error
        }
      }
      throw last instanceof Error ? last : new Error('Sepolia RPC failed')
    }

    async function tick() {
      if (stopped || running.current) return
      running.current = true
      const token = generation.current
      try {
        const latest = await blockNumber(sources)
        const from = demoFromBlock(latest, since.current, cursor.current)
        const first = cursor.current === null
        const logs = await collectDemoLogs(sources, {
          fromBlock: from,
          toBlock: latest,
          checkout,
          credit,
          cover,
          vault,
          household,
          agent,
        })
        const reverts = await collectReverts(sources, {
          fromBlock: revertFromBlock(from, latest, first),
          toBlock: latest,
          checkout,
          froms: [agent, household],
        })
        const nextHeader = await readDemoHeader(sources, { cover, credit, vault, household, agent })
        if (stopped) return
        if (token !== generation.current) {
          cursor.current = latest
          return
        }
        const fresh = [...logs, ...reverts].filter((event) => {
          const key = `${event.txHash}:${event.name}`
          if (seen.current.has(key)) return false
          seen.current.add(key)
          return true
        })
        if (fresh.length > 0) {
          const snap: LiveSnap = {
            ...emptySnap,
            score: nextHeader.score,
            maxCover: nextHeader.maxCover,
            shareAssets: nextHeader.shareAssets,
            shareShares: nextHeader.shareShares,
            ...previous.current,
          }
          const story = buildStory(fresh, snap)
          setSteps((current) => newestGroupsFirst(story.steps).concat(current))
          setOrders((current) => [...story.orders].reverse().concat(current))
          setBought((current) => {
            const copy = { ...current }
            for (const order of story.orders) {
              if (order.productId) copy[order.productId] = (copy[order.productId] ?? 0) + 1
            }
            return copy
          })
        }
        previous.current = {
          previousScore: nextHeader.score,
          previousShareAssets: nextHeader.shareAssets,
          previousShareShares: nextHeader.shareShares,
        }
        setHeader(nextHeader)
        cursor.current = latest
        setWatching(`Watching from block ${from.toString()}`)
        setProblem(null)
      } catch {
        if (!stopped && token === generation.current) {
          setProblem('Sepolia is quiet for a moment. Trying the next node.')
        }
      } finally {
        running.current = false
      }
    }

    void tick()
    timer = window.setInterval(() => void tick(), 3000)
    return () => {
      stopped = true
      window.clearInterval(timer)
    }
  }, [])

  function resetView() {
    generation.current += 1
    setSteps([])
    setOrders([])
    setBought({})
  }

  return (
    <div className="h-dvh overflow-hidden bg-gradient-to-br from-indigo-50 via-white to-blue-50 text-gray-900" style={{ paddingLeft: inset }}>
      <style>{`
        @keyframes demo-in { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: none; } }
        @keyframes demo-stamp { 0% { opacity: 0; transform: rotate(-18deg) scale(1.4); } 100% { opacity: 1; transform: rotate(-8deg) scale(1); } }
        .demo-card { animation: demo-in 520ms cubic-bezier(.16,.84,.32,1) both; }
        .demo-stamp { animation: demo-stamp 480ms cubic-bezier(.16,.84,.32,1) both; }
      `}</style>
      <div className="flex h-full flex-col px-6 py-4">
        <header className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-700">Open Tab · Sepolia</p>
            <h1 className="text-3xl font-bold tracking-tight">CasaOlarte</h1>
          </div>
          <button
            type="button"
            onClick={resetView}
            className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-indigo-800 shadow-sm ring-1 ring-indigo-100"
          >
            Reset view
          </button>
        </header>
        <div className="mt-3 grid grid-cols-5 gap-3">
          <Counter label="Lucho score" value={header.score === null ? '—' : header.score.toString()} />
          <Counter label="Household pool" value={money(header.poolAssets)} />
          <Counter label="Premiums earned" value={money(header.premiums)} />
          <Counter label="Open tab" value={money(header.tab)} />
          <Counter label="Round-up savings" value={money(header.saved)} />
        </div>
        <p className="mt-2 flex items-center gap-2 text-xs text-gray-500">
          <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
          {watching}
          {problem ? <span className="text-amber-700">{problem}</span> : null}
        </p>
        <div className="mt-3 grid min-h-0 flex-1 grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] gap-4">
          <section className="flex min-h-0 flex-col rounded-3xl bg-white/80 p-4 shadow-sm ring-1 ring-indigo-100">
            <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-indigo-700">On-chain, live</h2>
            <div className="mt-3 min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
              {steps.length === 0 ? (
                <p className="pt-8 text-lg leading-snug text-gray-500">
                  Waiting for Lucho. A tab purchase shows the policy check, the quote, the premium, and the payment as they land.
                </p>
              ) : steps.map((step, index) => (
                <article
                  key={step.id}
                  className={`demo-card flex gap-3 rounded-2xl p-4 shadow-sm ring-1 ${step.tone === 'bad' ? 'bg-red-50 ring-red-200' : 'bg-white ring-indigo-100'}`}
                  style={{ animationDelay: `${delayWithinGroup(steps, index) * 80}ms` }}
                >
                  <Icon kind={step.kind} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="text-lg font-semibold leading-tight">{step.title}</h3>
                      {step.amount ? <p className="text-xl font-bold tabular-nums">{step.amount}</p> : null}
                    </div>
                    <p className="mt-1 text-sm leading-snug text-gray-600">{step.detail}</p>
                    <a className="mt-2 inline-block text-sm font-medium text-indigo-700" href={txUrl(step.txHash)} target="_blank" rel="noreferrer">
                      View transaction
                    </a>
                  </div>
                </article>
              ))}
            </div>
          </section>
          <section className="flex min-h-0 flex-col rounded-3xl bg-white/80 p-4 shadow-sm ring-1 ring-indigo-100">
            <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-indigo-700">Marketplace</h2>
            <div className="mt-3 min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
              <div>
                <h3 className="text-base font-semibold">Orders</h3>
                {orders.length === 0 ? (
                  <p className="mt-1 text-sm text-gray-500">No order yet this take.</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {orders.map((order) => (
                      <li key={order.id} className="demo-card flex items-center justify-between gap-3 rounded-2xl bg-white px-3 py-2 ring-1 ring-indigo-100">
                        <div>
                          <p className="font-semibold">{order.item}</p>
                          <p className="text-sm text-gray-600">{order.store} · {order.via === 'tab' ? 'Paid on a tab' : 'Paid in USDC'}{order.time ? ` · ${clock(order.time)}` : ''}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {shops.map((shop) => (
                <div key={shop.id}>
                  <h3 className="text-base font-semibold">{shop.name}</h3>
                  <p className="text-xs text-gray-500">{shop.ensName}</p>
                  <div className="mt-2 grid grid-cols-2 gap-3">
                    {shop.products.map((product) => {
                      const count = bought[product.id] ?? 0
                      return (
                        <article key={product.id} className={`relative rounded-2xl bg-white p-3 shadow-sm ring-1 ${count ? 'ring-indigo-400' : 'ring-gray-100'}`}>
                          {count > 0 ? (
                            <span className="demo-stamp absolute -right-1 -top-2 rounded-full bg-indigo-600 px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-white shadow">
                              Bought by Lucho
                            </span>
                          ) : null}
                          <p className="pr-6 text-base font-semibold leading-tight">{product.name}</p>
                          <p className="mt-2 text-lg font-bold tabular-nums">{formatUsdc(BigInt(product.price))}</p>
                          {product.description ? <p className="mt-1 text-sm text-gray-600">{product.description}</p> : null}
                        </article>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}

function newestGroupsFirst(steps: DemoStep[]): DemoStep[] {
  const groups: DemoStep[][] = []
  for (const step of steps) {
    const last = groups[groups.length - 1]
    if (last && last[0].txHash === step.txHash) last.push(step)
    else groups.push([step])
  }
  return groups.reverse().flat()
}

function delayWithinGroup(steps: DemoStep[], index: number): number {
  let cursor = index
  while (cursor > 0 && steps[cursor - 1].txHash === steps[index].txHash) cursor -= 1
  return Math.min(6, index - cursor)
}

function Counter({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white px-3 py-2 shadow-sm ring-1 ring-indigo-100">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-indigo-700">{label}</p>
      <p className="text-2xl font-bold tabular-nums leading-tight">{value}</p>
    </div>
  )
}
