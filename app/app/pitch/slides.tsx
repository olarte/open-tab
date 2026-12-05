'use client'

import { useState } from 'react'
import { Diagram } from './diagram'
import { DIAGRAM_BEATS } from '@/lib/pitch/nav'

const logos = [
  '/pitch/fronte-logo.svg',
  '/pitch/fronte-logo.png',
  '/pitch/logo.svg',
  '/pitch/logo.png',
  '/pitch/fronte.svg',
  '/pitch/fronte.png',
]

const features = [
  'US money-in',
  'Colombia money-in and money-out',
  'Venezuela money-out',
  'Virtual cards for online shopping',
  'Bill-payment continuity engine that keeps the household running',
  'Shared family accounts',
  'Small credit for due bills, underwritten on remittance behavior',
]

function Brand() {
  const [index, setIndex] = useState(0)
  const [logo, setLogo] = useState<string | null>(null)
  return (
    <div className="flex min-h-8 items-center">
      {logo ? (
        // Optional wordmark. A plain img so a missing file can fall through to the next name.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} alt="Fronte" className="h-8 w-auto" />
      ) : <p className="text-label-14 text-gray-900">Fronte</p>}
      {!logo && index < logos.length ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logos[index]}
          alt=""
          className="hidden"
          onLoad={() => setLogo(logos[index])}
          onError={() => setIndex((value) => value + 1)}
        />
      ) : null}
    </div>
  )
}

function PhoneSketch() {
  return (
    <div className="flex h-full flex-col bg-background px-4 pb-4 pt-5 text-gray-1000">
      <p className="text-label-14">Fronte</p>
      <p className="mt-5 text-label-12 text-gray-900">Household</p>
      <p className="num text-heading-32">$1,240</p>
      <ul className="mt-4 space-y-2">
        {[
          ['United States', 'Money in'],
          ['Colombia', 'Money in and out'],
          ['Venezuela', 'Money out'],
        ].map(([title, detail]) => (
          <li key={title} className="rounded-md border border-gray-400 px-3 py-2">
            <p className="text-label-13">{title}</p>
            <p className="text-copy-13 text-gray-900">{detail}</p>
          </li>
        ))}
      </ul>
      <div className="mt-3 rounded-lg bg-gray-1000 px-3 py-3 text-background">
        <p className="text-label-12 opacity-80">Virtual card</p>
        <p className="num mt-4 text-label-14">•••• 4412</p>
      </div>
      <div className="mt-3 rounded-md border border-gray-400 px-3 py-2">
        <p className="text-label-13">Electricity</p>
        <p className="text-copy-13 text-gray-900">Due Friday · continuity on</p>
      </div>
    </div>
  )
}

function Phone() {
  const [failed, setFailed] = useState(false)
  const [ready, setReady] = useState(false)
  return (
    <div className="mx-auto w-[min(280px,70vw)] rounded-[28px] bg-[#171717] p-2 shadow-material-md">
      <div className="mx-auto mb-1.5 mt-1 h-1.5 w-14 rounded-full bg-[#3a3a3a]" />
      <div className="relative aspect-[9/19] overflow-hidden rounded-[20px] bg-background">
        <PhoneSketch />
        {failed ? null : (
          <>
            {/* Optional home shot. A plain img so a missing file keeps the phone sketch. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/pitch/fronte-home.png"
              alt="Fronte home"
              className={`absolute inset-0 h-full w-full object-cover object-top ${ready ? '' : 'opacity-0'}`}
              onLoad={() => setReady(true)}
              onError={() => setFailed(true)}
            />
          </>
        )}
      </div>
    </div>
  )
}

export function TitleSlide() {
  return (
    <div className="flex h-full flex-col items-center justify-center px-6 text-center">
      <h1 className="text-[clamp(56px,8vw,92px)] font-semibold leading-none tracking-[-0.045em]">Open Tab</h1>
      <p className="mt-6 max-w-3xl text-[clamp(22px,2.6vw,34px)] font-medium leading-tight tracking-[-0.02em]">
        Agentic buy-now-pay-later for migrant families
      </p>
      <p className="mt-4 max-w-2xl text-[clamp(16px,1.6vw,20px)] leading-snug text-gray-900">
        Your family&apos;s agent can put it on the tab, and families insure each other.
      </p>
      <p className="mt-10 text-label-14 text-gray-900">by Fronte · ETHGlobal Agentic Markets</p>
      <p className="mt-3 text-label-14">ENS · Uniswap · Bloxchain</p>
    </div>
  )
}

export function FronteSlide() {
  return (
    <div className="mx-auto grid h-full w-full max-w-5xl items-center gap-8 overflow-y-auto px-5 py-8 md:grid-cols-[auto_minmax(0,1fr)] md:px-8 md:py-6">
      <Phone />
      <div className="min-w-0 max-w-xl pb-16 md:pb-0">
        <Brand />
        <h1 className="mt-3 text-[clamp(28px,3vw,40px)] font-semibold leading-tight tracking-[-0.03em]">
          The financial operating system for migrant families
        </h1>
        <ul className="mt-5 space-y-2">
          {features.map((feature) => (
            <li key={feature} className="flex gap-3 text-copy-14 md:text-[15px]">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gray-1000" aria-hidden />
              <span>{feature}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

export function SystemSlide({ beat }: { beat: number }) {
  if (beat === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center px-6 text-center">
        <p className="text-label-14 text-gray-900">The system</p>
        <h1 className="mt-3 max-w-4xl text-[clamp(36px,5vw,64px)] font-semibold leading-tight tracking-[-0.03em]">How it fits together</h1>
        <p className="mt-4 max-w-2xl text-[clamp(16px,1.6vw,20px)] leading-snug text-gray-900">
          A household agent spends on rules. Families pool USDC to insure the tab.
        </p>
      </div>
    )
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto px-4 py-5 md:overflow-hidden md:px-8 md:py-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
        <h1 className="text-heading-24">How it fits together</h1>
        <p className="text-label-14 text-gray-900">
          {beat >= DIAGRAM_BEATS ? 'Next is the live demo.' : `${beat} of ${DIAGRAM_BEATS}`}
        </p>
      </div>
      <div className="py-3 pb-16 lg:flex lg:min-h-0 lg:flex-1 lg:items-center lg:pb-3">
        <Diagram beat={beat} />
      </div>
    </div>
  )
}
