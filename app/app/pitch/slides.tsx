'use client'

import Image from 'next/image'
import { Diagram } from './diagram'
import { DIAGRAM_BEATS } from '@/lib/pitch/nav'

const features = [
  'US money-in',
  'Colombia money-in and money-out',
  'Venezuela money-out',
  'Virtual cards for online shopping',
  'Bill-payment continuity engine that keeps the household running',
  'Shared family accounts',
  'Small credit for due bills, underwritten on remittance behavior',
]

function FronteLogo({ className, label }: { className: string; label?: string }) {
  return (
    // The wordmark is an SVG. next/image does not suit a scalable mark.
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/pitch/fronte-logo.svg" alt={label ?? ''} className={`fronte-logo w-auto ${className}`} />
  )
}

function Phone() {
  return (
    <div className="mx-auto w-[min(280px,70vw)] rounded-[28px] bg-[#171717] p-2 shadow-material-md">
      <div className="mx-auto mb-1.5 mt-1 h-1.5 w-14 rounded-full bg-[#3a3a3a]" />
      <div className="relative aspect-[1179/2556] overflow-hidden rounded-[20px] bg-white">
        <Image
          src="/pitch/fronte-home.webp"
          alt="Fronte home"
          fill
          sizes="280px"
          className="object-cover object-top"
        />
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
      <p className="mt-10 flex items-center justify-center gap-2.5 text-label-14 text-gray-900">
        <FronteLogo className="h-5" />
        <span>by Fronte · ETHGlobal Agentic Markets</span>
      </p>
      <p className="mt-3 text-label-14">ENS · Uniswap · Bloxchain</p>
    </div>
  )
}

export function FronteSlide() {
  return (
    <div className="mx-auto grid h-full w-full max-w-5xl items-center gap-8 overflow-y-auto px-5 py-8 md:grid-cols-[auto_minmax(0,1fr)] md:px-8 md:py-6">
      <Phone />
      <div className="min-w-0 max-w-xl pb-16 md:pb-0">
        <FronteLogo className="h-8" label="Fronte" />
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
