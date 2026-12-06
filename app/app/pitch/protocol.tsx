'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { zeroAddress } from 'viem'
import { config } from '@/lib/config'
import { demoSources, readDemoHeader } from '@/lib/demo/load'
import { formatDemoUsdc } from '@/lib/demo/story'
import {
  formatBps,
  premiumBps,
  quotePolicy,
  scoreAfterOneOnTimeRepayment,
  usdcUnits,
} from '@/lib/pitch/cover'
import { INSURE_BEATS } from '@/lib/pitch/nav'

function Mark({ n }: { n: number }) {
  return (
    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#171717] text-[13px] font-semibold text-white">
      {n}
    </span>
  )
}

function Person() {
  return (
    <svg viewBox="0 0 48 48" className="h-8 w-8" aria-hidden>
      <circle cx="24" cy="16" r="8" fill="#fff" stroke="#171717" strokeWidth="2.6" />
      <path d="M8 44c2.2-11 8-16 16-16s13.8 5 16 16" fill="#fff" stroke="#171717" strokeWidth="2.6" />
    </svg>
  )
}

function Jar() {
  return (
    <svg viewBox="0 0 140 168" className="h-24 w-16" aria-hidden>
      <path d="M50 34h40M46 34v-8h48v8" fill="none" stroke="#171717" strokeWidth="3" strokeLinecap="round" />
      <path d="M34 42h72c4 0 8 4 8 8v6H26v-6c0-4 4-8 8-8z" fill="#fff" stroke="#171717" strokeWidth="3" />
      <path d="M30 62h80v70c0 18-16 30-40 30S30 150 30 132V62z" fill="#fff" stroke="#171717" strokeWidth="3" />
      <ellipse cx="58" cy="104" rx="11" ry="6.5" fill="none" stroke="#0f766e" strokeWidth="3" />
      <ellipse cx="80" cy="118" rx="11" ry="6.5" fill="none" stroke="#0f766e" strokeWidth="3" />
      <ellipse cx="64" cy="132" rx="11" ry="6.5" fill="none" stroke="#171717" strokeWidth="3" />
    </svg>
  )
}

function Card({ n, title, on, children }: { n: number; title: string; on: boolean; children: ReactNode }) {
  return (
    <section
      className={`rounded-xl border-2 border-[#171717] bg-white px-3 py-2 text-[#171717] ${on ? '' : 'invisible'}`}
      aria-hidden={on ? undefined : true}
    >
      <h2 className="flex items-center gap-2 text-[16px] font-semibold leading-tight tracking-[-0.02em]">
        <Mark n={n} />
        {title}
      </h2>
      <div className="mt-1.5 text-[15px] leading-snug">{children}</div>
    </section>
  )
}

function Gauge() {
  return (
    <div className="mt-2">
      <svg viewBox="0 0 280 28" className="h-7 w-full" aria-hidden>
        <line x1="4" y1="14" x2="276" y2="14" stroke="#171717" strokeWidth="2.6" />
        <line x1="72" y1="6" x2="72" y2="22" stroke="#171717" strokeWidth="2.6" />
        <line x1="221" y1="4" x2="221" y2="24" stroke="#0f766e" strokeWidth="2.8" />
      </svg>
      <div className="flex justify-between gap-3 text-[13px] font-semibold leading-tight">
        <span>250 · 2% · small cover</span>
        <span className="text-right">800+ · 0.25% · bigger cover</span>
      </div>
    </div>
  )
}

function StepChart() {
  const steps = [
    { score: '300', fee: '2%', height: 16 },
    { score: '500', fee: '1%', height: 28 },
    { score: '800', fee: '0.25%', height: 42 },
  ]
  return (
    <div className="mt-2 flex items-end gap-3">
      {steps.map((step) => (
        <div key={step.score} className="flex flex-col items-center">
          <div className="w-8 border-2 border-[#171717] bg-white" style={{ height: step.height }} />
          <p className="num mt-1 text-[13px] font-semibold leading-none">{step.score}</p>
          <p className="text-[12px] font-medium leading-tight">{step.fee}</p>
        </div>
      ))}
      <p className="mb-1 text-[13px] font-semibold text-[#0f766e]">example</p>
    </div>
  )
}

function Slider({
  label,
  min,
  max,
  step,
  value,
  display,
  onChange,
}: {
  label: string
  min: number
  max: number
  step: number
  value: number
  display: string
  onChange: (value: number) => void
}) {
  const id = `policy-${label.toLowerCase().replace(/\s+/g, '-')}`
  return (
    <label htmlFor={id} className="block">
      <span className="flex items-baseline justify-between gap-2 text-[14px] font-semibold">
        <span>{label}</span>
        <span className="num">{display}</span>
      </span>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-0.5 h-6 w-full accent-[#0f766e]"
      />
    </label>
  )
}

function PolicyCalculator() {
  const [score, setScore] = useState(640)
  const [tab, setTab] = useState(80)
  const [limit, setLimit] = useState(200)
  const quote = quotePolicy({ score, amount: usdcUnits(tab), creditLimit: usdcUnits(limit) })
  const next = scoreAfterOneOnTimeRepayment(score)
  const reason = score < 250
    ? 'Below 250 is not insurable.'
    : quote.insurable
      ? null
      : 'The tab is over the cover limit.'

  return (
    <section
      data-pitch-control
      className="rounded-xl border-2 border-[#171717] bg-white px-3 py-2 text-[#171717]"
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <h2 className="text-[16px] font-semibold tracking-[-0.02em]">Policy calculator</h2>
      <div className="mt-1 grid grid-cols-1 gap-x-4 sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div>
          <Slider label="Score" min={0} max={1000} step={10} value={score} display={String(score)} onChange={setScore} />
          <Slider label="Tab" min={10} max={500} step={10} value={tab} display={`$${tab}`} onChange={setTab} />
          <Slider label="Credit limit" min={40} max={500} step={10} value={limit} display={`$${limit}`} onChange={setLimit} />
        </div>
        <dl className="mt-1 flex flex-col justify-center gap-0.5">
          <Out k="Insurable" v={quote.insurable ? 'Yes' : 'No'} />
          <Out k="Fee" v={formatBps(quote.rateBps)} />
          <Out k="Premium" v={formatDemoUsdc(quote.premium)} />
          <Out k="Max cover" v={formatDemoUsdc(quote.maxCover)} />
          <Out k="Covered" v={formatDemoUsdc(quote.covered)} />
          <Out k="To the pool" v={formatDemoUsdc(quote.toPool)} />
          {reason ? <p className="pt-0.5 text-[13px] font-medium leading-tight">{reason}</p> : null}
        </dl>
      </div>
      <p className="mt-1 text-[13px] leading-snug">
        After one on-time repayment: score {next.score}, fee {formatBps(premiumBps(next.score))}. Adds 20 unless repayment points are already at 200. The score stops at 1000.
      </p>
    </section>
  )
}

function Out({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-[14px] leading-tight">
      <dt>{k}</dt>
      <dd className="num font-semibold">{v}</dd>
    </div>
  )
}

export function ProtocolDiagram({ beat }: { beat: number }) {
  const [live, setLive] = useState<string | null>(null)
  const hint = beat <= 0 ? 'Click to build it.' : beat >= INSURE_BEATS ? 'Next, the live demo.' : `${beat} of ${INSURE_BEATS}`

  useEffect(() => {
    const cover = config.contracts.agentCover
    if (!cover || cover === zeroAddress) return
    const vault = config.contracts.roundupVault === zeroAddress ? null : config.contracts.roundupVault
    let stop = false
    readDemoHeader(demoSources(), {
      cover,
      credit: config.contracts.credit,
      vault,
      household: config.bloxchain.basicAccount,
      agent: config.lucho,
    }).then((header) => {
      if (stop || header.poolAssets === null) return
      const pool = formatDemoUsdc(header.poolAssets)
      const fees = header.premiums === null ? null : formatDemoUsdc(header.premiums)
      setLive(fees ? `Live on Sepolia · pool ${pool} · fees earned ${fees}` : `Live on Sepolia · pool ${pool}`)
    }).catch(() => {
      // No live line unless the pool read succeeds.
    })
    return () => {
      stop = true
    }
  }, [])

  return (
    <div className="pitch-protocol flex min-h-0 flex-1 flex-col justify-center px-4 py-3 pb-16 text-[#171717] md:px-6" style={{ opacity: 1, filter: 'none', transform: 'none' }}>
      <div className="flex items-baseline justify-between gap-4">
        <h1 className="text-[clamp(26px,2.8vw,36px)] font-semibold leading-none tracking-[-0.03em]">Families insure each other</h1>
        <p className="shrink-0 text-[14px] font-medium">{hint}</p>
      </div>
      <div className="mt-3 grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_5.5rem_minmax(0,1.15fr)]">
        <Card n={1} title="Peer-to-peer insurance" on={beat >= 1}>
          <p>Families pool savings into one jar. It covers their agents&apos; tabs, and families earn the tab fees.</p>
          <div className="mt-2 flex gap-1">
            <Person />
            <Person />
            <Person />
          </div>
        </Card>
        <div className="flex h-full flex-col items-center justify-center">
          <Jar />
        </div>
        <Card n={2} title="Every agent has a score" on={beat >= 2}>
          <p>0–1000, from payments, on-time repayment, funding, and savings. It sets the fee, 0.25–2%, and the cover.</p>
          <Gauge />
          <p className="mt-1 text-[13px] font-medium leading-tight">Below 250, not insurable. Cover is the credit limit × score / 1000.</p>
        </Card>
        <div className="lg:col-span-2">
          <Card n={3} title="Every paid tab raises the score" on={beat >= 3}>
            <p>Pay on time, the score goes up, the fee gets cheaper, and the next tab can be bigger.</p>
            <StepChart />
          </Card>
        </div>
        <div className="lg:col-start-3">
          <PolicyCalculator />
        </div>
      </div>
      <div className="mt-4 text-center">
        <p className="text-[clamp(15px,1.3vw,18px)] font-medium leading-snug">
          If an agent doesn&apos;t repay, its own deposit is taken first. The pool covers the rest.
        </p>
        {live ? <p className="mt-1 text-[14px] font-medium">{live}</p> : null}
      </div>
    </div>
  )
}
