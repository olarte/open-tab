'use client'

import { useEffect, useState } from 'react'
import { zeroAddress } from 'viem'
import { config } from '@/lib/config'
import { demoSources, readDemoHeader } from '@/lib/demo/load'
import { formatDemoUsdc } from '@/lib/demo/story'
import { Diagram } from './diagram'
import { insureNodes } from '@/lib/pitch/diagram'
import {
  formatBps,
  premiumBps,
  quotePolicy,
  scoreAfterOneOnTimeRepayment,
  usdcUnits,
} from '@/lib/pitch/cover'

const INSURE_FRAME = 'relative mx-auto hidden h-[min(500px,calc(100dvh-14rem))] w-full max-w-[860px] md:block'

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
        className="mt-0.5 h-6 w-full accent-gray-1000"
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
      className="rounded-2xl border border-gray-400 bg-background px-4 py-3 text-gray-1000 shadow-material"
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <h2 className="text-[17px] font-semibold tracking-[-0.02em]">Policy calculator</h2>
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

export function ProtocolDiagram() {
  const [live, setLive] = useState<string | null>(null)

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
    <div className="flex h-full min-h-0 flex-col overflow-y-auto px-4 py-4 pb-28 md:px-8 md:py-3">
      <h1 className="text-[clamp(26px,3vw,36px)] font-semibold tracking-[-0.03em]">Families insure each other</h1>
      <div className="mt-2 grid items-center gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(280px,0.7fr)]">
        <Diagram nodes={insureNodes} frameClassName={INSURE_FRAME} />
        <PolicyCalculator />
      </div>
      <p className="mt-3 text-center text-[clamp(15px,1.3vw,18px)] font-medium leading-snug">
        If an agent doesn&apos;t repay, its own deposit is taken first. The pool covers the rest.
      </p>
      {live ? <p className="mt-1 text-center text-label-14 text-gray-900">{live}</p> : null}
    </div>
  )
}
