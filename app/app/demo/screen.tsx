'use client'

import { Fragment, useEffect, useRef, useState } from 'react'
import { zeroAddress } from 'viem'
import { mockMerchants } from '@/lib/catalog'
import { config, formatUsdc, txUrl } from '@/lib/config'
import { Badge } from '@/components/ui'
import { collectDemoLogs, collectReverts, demoSources, readDemoHeader, stampEvents, type DemoHeader, type DemoSource } from '@/lib/demo/load'
import { buildStory, emptySnap, formatDemoUsdc, relativeAge, scannerBadge, shortHash, type DemoOrder, type DemoStep, type LiveSnap } from '@/lib/demo/story'
import { demoFromBlock, parseBlockParam, revertFromBlock } from '@/lib/demo/window'
import { FamilyGroupChat } from '@/components/family-group-chat'
import { bindVisiblePoll, LIVE_POLL_MS, LiveMark } from '@/components/live'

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
    <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${bad ? 'bg-red-100 text-red-900' : 'bg-blue-100 text-blue-900'}`}>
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

export function DemoScreen({ focus = 'full' }: { focus?: 'full' | 'agent' } = {}) {
  const agentOnly = focus === 'agent'
  const [inset, setInset] = useState(380)
  const [steps, setSteps] = useState<DemoStep[]>([])
  const [orders, setOrders] = useState<DemoOrder[]>([])
  const [bought, setBought] = useState<Record<string, number>>({})
  const [header, setHeader] = useState<DemoHeader>(emptyHeader)
  const [watching, setWatching] = useState<string>('Connecting to Sepolia')
  const [problem, setProblem] = useState<string | null>(null)
  const [updatedAt, setUpdatedAt] = useState<number | null>(null)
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
  const refresh = useRef<() => void>(() => {})

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    since.current = parseBlockParam(params.get('since'))
    const raw = params.get('inset')
    if (!agentOnly && raw && /^\d+$/.test(raw)) setInset(Math.min(800, Number(raw)))

    const sources = demoSources()
    const household = config.bloxchain.basicAccount
    const agent = config.lucho
    const checkout = config.contracts.checkout
    const credit = config.contracts.credit
    const cover = config.contracts.agentCover === zeroAddress ? null : config.contracts.agentCover
    const vault = config.contracts.roundupVault === zeroAddress ? null : config.contracts.roundupVault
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
        await stampEvents(sources, fresh)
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
        setUpdatedAt(Date.now())
      } catch {
        if (!stopped && token === generation.current) {
          setProblem('Sepolia is quiet for a moment. Trying the next node.')
        }
      } finally {
        running.current = false
      }
    }

    refresh.current = () => { void tick() }
    const stopPoll = bindVisiblePoll(() => void tick(), LIVE_POLL_MS)
    return () => {
      stopped = true
      stopPoll()
    }
  }, [agentOnly])

  function resetView() {
    generation.current += 1
    setSteps([])
    setOrders([])
    setBought({})
  }

  return (
    <div className={`demo-root min-h-0 flex-1 bg-background-200 text-gray-1000 ${agentOnly ? 'demo-agent' : ''}`} style={agentOnly ? undefined : { ['--demo-inset' as string]: `${inset}px` }}>
      <style>{`
        @keyframes demo-in { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: none; } }
        @keyframes demo-stamp { 0% { opacity: 0; transform: rotate(-18deg) scale(1.4); } 100% { opacity: 1; transform: rotate(-8deg) scale(1); } }
        .demo-card { animation: demo-in 520ms cubic-bezier(.16,.84,.32,1) both; }
        .demo-stamp { animation: demo-stamp 480ms cubic-bezier(.16,.84,.32,1) both; }
        .demo-root { overflow-x: hidden; overflow-y: auto; }
        .demo-split { display: flex; min-height: 0; flex: 1; flex-direction: column; gap: 12px; }
        .demo-panel { min-height: 280px; }
        .demo-agent .demo-panel { min-height: 0; }
        @media (min-width: 768px) {
          .demo-root { height: 100%; overflow: hidden; padding-left: var(--demo-inset); }
          .demo-split { display: grid; grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.08fr); }
          .demo-panel { min-height: 0; }
          .demo-agent { padding-left: 0 !important; }
          .demo-agent .demo-split { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); }
        }
      `}</style>
      <div className={`flex h-full min-h-dvh flex-col px-4 py-4 md:min-h-0 md:px-6 ${agentOnly ? 'pb-16' : ''}`}>
        <header className="flex items-start justify-between gap-4">
          <div>
            <p className="text-label-12 text-gray-900">Open Tab · Sepolia</p>
            <h1 className="text-heading-32">CasaOlarte</h1>
            <a href="#9" className="text-label-13 text-gray-900">Hedera Smart DCA</a>
          </div>
          <button
            type="button"
            onClick={resetView}
            className="min-h-11 rounded-md border border-gray-400 bg-background px-4 text-label-14"
          >
            Reset view
          </button>
        </header>
        <div className={`mt-3 grid grid-cols-2 gap-3 ${agentOnly ? 'md:grid-cols-4' : 'md:grid-cols-3 xl:grid-cols-5'}`}>
          <Counter label="Lucho score" value={header.score === null ? '—' : header.score.toString()} large={agentOnly} />
          <Counter label="Household pool" value={money(header.poolAssets)} large={agentOnly} />
          {agentOnly ? null : <Counter label="Premiums earned" value={money(header.premiums)} />}
          <Counter label="Open tab" value={money(header.tab)} large={agentOnly} />
          <Counter label="Round-up savings" value={money(header.saved)} large={agentOnly} />
        </div>
        <p className="mt-2 flex flex-wrap items-center gap-2 text-copy-13 text-gray-900">
          {updatedAt === null ? <span className="inline-block h-2 w-2 rounded-full bg-green-700" /> : <LiveMark at={updatedAt} />}
          {watching}
          {problem ? <span className="text-amber-900">{problem}</span> : null}
        </p>
        <div className="demo-split mt-3">
          {agentOnly ? <FamilyGroupChat variant="panel" onAction={() => refresh.current()} /> : null}
          <section className="demo-panel flex min-h-0 flex-1 flex-col rounded-lg border border-gray-400 bg-background p-4 shadow-material">
            <h2 className="text-label-14 text-gray-900">On-chain, live</h2>
            <div className="mt-3 min-h-0 flex-1 overflow-y-auto pr-1">
              {steps.length === 0 ? (
                <p className={`${agentOnly ? 'text-copy-14' : 'text-copy-16'} pt-8 text-gray-900`}>
                  Waiting for Lucho. A tab purchase shows the policy check, the insurance policy, the premium, and the payment as they land.
                </p>
              ) : agentOnly ? (
                <ChainScanner steps={steps} />
              ) : (
              <div className="space-y-3">
              {steps.map((step, index) => (
                  <article
                  key={step.id}
                  className={`demo-card flex gap-3 rounded-lg border ${agentOnly ? 'p-5' : 'p-4'} ${step.tone === 'bad' ? 'border-red-700/40 bg-red-100' : 'border-gray-400 bg-background'}`}
                  style={{ animationDelay: `${delayWithinGroup(steps, index) * 80}ms` }}
                >
                  <Icon kind={step.kind} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className={`${agentOnly ? 'text-heading-20' : 'text-heading-16'} leading-tight`}>{step.title}</h3>
                      {step.amount ? <p className="num text-heading-20">{step.amount}</p> : null}
                    </div>
                    <p className="mt-1 text-copy-14 text-gray-900">{step.detail}</p>
                    <div className="mt-2 flex flex-wrap gap-x-4">
                      <a className="inline-flex min-h-11 items-center text-label-14 text-blue-900" href={txUrl(step.txHash)} target="_blank" rel="noreferrer">
                        {step.href ? shortHash(step.txHash) : 'View transaction'}
                      </a>
                      {step.href ? (
                        <a className="inline-flex min-h-11 items-center text-label-14 text-blue-900" href={step.href} target="_blank" rel="noreferrer">
                          Community pool
                        </a>
                      ) : null}
                    </div>
                  </div>
                </article>
              ))}
              </div>
              )}
            </div>
          </section>
          {agentOnly ? null : (
          <section className="demo-panel flex min-h-0 flex-col rounded-lg border border-gray-400 bg-background p-4 shadow-material">
            <h2 className="text-label-14 text-gray-900">Marketplace</h2>
            <div className="mt-3 min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
              <div>
                <h3 className="text-heading-16">Orders</h3>
                {orders.length === 0 ? (
                  <p className="mt-1 text-copy-14 text-gray-900">No order yet this take.</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {orders.map((order) => (
                      <li key={order.id} className="demo-card flex min-h-11 items-center justify-between gap-3 rounded-md border border-gray-400 px-3 py-2">
                        <div className="min-w-0">
                          <p className="text-label-14">{order.item}</p>
                          <p className="text-copy-13 text-gray-900">{order.store} · {order.via === 'tab' ? 'Paid on a tab' : 'Paid in USDC'}{order.time ? ` · ${clock(order.time)}` : ''}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {shops.map((shop) => (
                <div key={shop.id}>
                  <h3 className="text-heading-16">{shop.name}</h3>
                  <p className="text-copy-13 text-gray-900">{shop.ensName}</p>
                  <div className="mt-2 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
                    {shop.products.map((product) => {
                      const count = bought[product.id] ?? 0
                      return (
                        <article key={product.id} className={`relative rounded-lg border bg-background p-3 ${count ? 'border-blue-700' : 'border-gray-400'}`}>
                          {count > 0 ? (
                            <span className="demo-stamp absolute right-2 top-2 rounded-sm bg-gray-1000 px-2 py-1 text-label-12 text-background">
                              Bought by Lucho
                            </span>
                          ) : null}
                          <p className="pr-16 text-label-16 leading-tight">{product.name}</p>
                          <p className="num mt-2 text-heading-20">{formatUsdc(BigInt(product.price))}</p>
                          {product.description ? <p className="mt-1 text-copy-13 text-gray-900">{product.description}</p> : null}
                        </article>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>
          )}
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

function badgeTone(step: DemoStep): 'gray' | 'blue' | 'green' | 'red' {
  if (step.tone === 'bad') return 'red'
  if (step.kind === 'paid' || step.kind === 'roundup') return 'green'
  if (step.kind === 'premium' || step.kind === 'cover' || step.kind === 'claim' || step.kind === 'released' || step.kind === 'quote') return 'blue'
  return 'gray'
}

function ChainScanner({ steps }: { steps: DemoStep[] }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] border-collapse text-left">
        <thead className="sticky top-0 bg-background text-label-12 text-gray-900">
          <tr className="border-b border-gray-400">
            <th className="py-2 pr-3 font-medium">Event</th>
            <th className="py-2 pr-3 font-medium">Tx</th>
            <th className="py-2 pr-3 font-medium">Party</th>
            <th className="py-2 pr-3 font-medium">Amount</th>
            <th className="py-2 pr-3 font-medium">Block</th>
            <th className="py-2 font-medium">Age</th>
          </tr>
        </thead>
        <tbody>
          {steps.map((step) => (
            <Fragment key={step.id}>
              <tr className="border-b border-gray-300 align-middle">
                <td className="py-2 pr-3"><Badge tone={badgeTone(step)}>{scannerBadge(step.kind)}</Badge></td>
                <td className="py-2 pr-3">
                  <a className="num text-label-13 text-blue-900" href={txUrl(step.txHash)} target="_blank" rel="noreferrer">
                    {shortHash(step.txHash)}
                  </a>
                </td>
                <td className="py-2 pr-3 text-copy-13">
                  {step.href ? (
                    <a className="text-blue-900" href={step.href} target="_blank" rel="noreferrer">{step.party ?? 'Community pool'}</a>
                  ) : (step.party ?? '—')}
                </td>
                <td className="num py-2 pr-3 text-copy-13">{step.amount ?? '—'}</td>
                <td className="num py-2 pr-3 text-copy-13">{step.blockNumber > 0n ? step.blockNumber.toString() : '—'}</td>
                <td className="py-2 text-copy-13 text-gray-900">{relativeAge(step.timestamp, now)}</td>
              </tr>
              {step.href ? (
                <tr className="border-b border-gray-300">
                  <td colSpan={6} className="pb-3 text-copy-13 text-gray-900">
                    {step.detail}{' '}
                    <a className="num text-blue-900" href={txUrl(step.txHash)} target="_blank" rel="noreferrer">{shortHash(step.txHash)}</a>
                    {' · '}
                    <a className="text-blue-900" href={step.href} target="_blank" rel="noreferrer">Community pool</a>
                  </td>
                </tr>
              ) : null}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Counter({ label, value, large = false }: { label: string; value: string; large?: boolean }) {
  return (
    <div className="rounded-lg border border-gray-400 bg-background px-3 py-2 shadow-material">
      <p className="text-label-12 text-gray-900">{label}</p>
      <p className={`num leading-tight ${large ? 'text-heading-32' : 'text-heading-24'}`}>{value}</p>
    </div>
  )
}
