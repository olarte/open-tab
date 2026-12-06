'use client'

import { useEffect, useState } from 'react'
import { zeroAddress } from 'viem'
import { config } from '@/lib/config'
import { demoSources, readDemoHeader } from '@/lib/demo/load'
import { formatDemoUsdc } from '@/lib/demo/story'

const motion = `
@keyframes pitch-fee-in {
  0% { transform: translateX(0); opacity: 0; }
  18% { opacity: 1; }
  100% { transform: translateX(var(--pitch-fee-x)); opacity: 0; }
}
.pitch-fee { animation: pitch-fee-in 1.7s ease-in infinite; }
@media (prefers-reduced-motion: reduce) {
  .pitch-fee { animation: none; opacity: 0; }
}
`

function Person() {
  return (
    <svg viewBox="0 0 48 48" className="h-12 w-12" aria-hidden>
      <circle cx="24" cy="16" r="8" fill="#fff" stroke="#171717" strokeWidth="2.4" />
      <path d="M8 44c2.2-11 8-16 16-16s13.8 5 16 16" fill="#fff" stroke="#171717" strokeWidth="2.4" />
    </svg>
  )
}

function Flow({ toward }: { toward: 'right' | 'left' }) {
  const flip = toward === 'left' ? 'scaleX(-1)' : undefined
  return (
    <svg viewBox="0 0 72 16" className="h-4 w-16 text-[#171717]" style={{ transform: flip }} aria-hidden>
      <line x1="2" y1="8" x2="54" y2="8" stroke="currentColor" strokeWidth="2.4" />
      <path d="M50 2.5 66 8 50 13.5" fill="currentColor" />
    </svg>
  )
}

function Coin({ side, delay, top }: { side: 'left' | 'right'; delay: string; top: string }) {
  const travel = side === 'left' ? '64px' : '-64px'
  return (
    <span
      className="pitch-fee absolute h-3.5 w-3.5 rounded-full border-2 border-[#0f766e] bg-white"
      style={{
        [side]: '-3.25rem',
        top,
        animationDelay: delay,
        ['--pitch-fee-x' as string]: travel,
      }}
      aria-hidden
    />
  )
}

function Jar() {
  return (
    <svg viewBox="0 0 140 168" className="h-40 w-[8.5rem]" aria-hidden>
      <path d="M50 34h40M46 34v-8h48v8" fill="none" stroke="#171717" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M34 42h72c4 0 8 4 8 8v6H26v-6c0-4 4-8 8-8z" fill="#fff" stroke="#171717" strokeWidth="2.6" />
      <path d="M30 62h80v70c0 18-16 30-40 30S30 150 30 132V62z" fill="#fff" stroke="#171717" strokeWidth="2.6" />
      <ellipse cx="58" cy="104" rx="11" ry="6.5" fill="none" stroke="#0f766e" strokeWidth="2.4" />
      <ellipse cx="80" cy="116" rx="11" ry="6.5" fill="none" stroke="#0f766e" strokeWidth="2.4" />
      <ellipse cx="64" cy="128" rx="11" ry="6.5" fill="none" stroke="#171717" strokeWidth="2.4" />
    </svg>
  )
}

function shareText(cents: number): string {
  const whole = Math.floor(cents / 100)
  const frac = String(cents % 100).padStart(2, '0')
  return `$${whole}.${frac}`
}

export function ProtocolDiagram() {
  const [cents, setCents] = useState(100)
  const [live, setLive] = useState<string | null>(null)

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) {
      setCents(108)
      return
    }
    const timer = window.setInterval(() => {
      setCents((current) => (current >= 124 ? current : current + 1))
    }, 800)
    return () => window.clearInterval(timer)
  }, [])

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
    <div className="pitch-protocol flex min-h-0 flex-1 flex-col items-center justify-center px-6 text-center text-[#171717]">
      <style>{motion}</style>
      <h1 className="max-w-4xl text-[clamp(36px,4.4vw,60px)] font-semibold leading-[1.05] tracking-[-0.03em]">
        Families back each other&apos;s tabs and earn from it
      </h1>
      <div className="mt-14 flex flex-wrap items-center justify-center gap-x-8 gap-y-8">
        <div className="flex flex-col items-center gap-3">
          <div className="flex gap-3">
            <Person />
            <Person />
            <Person />
          </div>
          <p className="text-[clamp(22px,2vw,28px)] font-semibold tracking-[-0.02em]">savings</p>
        </div>
        <Flow toward="right" />
        <div className="relative">
          <Coin side="left" delay="0s" top="34%" />
          <Coin side="left" delay="0.55s" top="58%" />
          <Coin side="right" delay="0.2s" top="40%" />
          <Coin side="right" delay="0.85s" top="64%" />
          <Jar />
        </div>
        <Flow toward="left" />
        <div className="flex max-w-[18rem] flex-col items-center gap-2">
          <span className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#171717] bg-white text-[22px] font-semibold">L</span>
          <p className="text-[clamp(22px,2vw,28px)] font-semibold tracking-[-0.02em]">Lucho</p>
          <p className="text-[clamp(18px,1.5vw,22px)] leading-snug">tab fee 0.25–2% based on score</p>
        </div>
      </div>
      <p className="num mt-8 text-[clamp(40px,4vw,56px)] font-semibold leading-none tracking-[-0.03em]">{shareText(cents)}</p>
      <p className="mt-2 text-[clamp(20px,1.8vw,26px)] font-medium tracking-[-0.02em]">your share grows</p>
      <p className="mt-1 text-[15px] font-semibold text-[#0f766e]">example</p>
      {live ? <p className="mt-3 text-[15px] font-medium">{live}</p> : null}
      <p className="mt-12 max-w-3xl text-[clamp(16px,1.4vw,20px)] leading-snug">
        If an agent doesn&apos;t repay, its own deposit is taken first. The pool covers the rest.
      </p>
    </div>
  )
}
