'use client'

import Image from 'next/image'
import { useEffect, useState, type ReactNode } from 'react'
import { zeroAddress } from 'viem'
import { Badge } from '@/components/ui'
import { config } from '@/lib/config'
import { demoSources, readDemoHeader } from '@/lib/demo/load'
import { formatDemoUsdc } from '@/lib/demo/story'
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

const sponsors = 'ENS · Uniswap · Bloxchain · Hedera'

const households = [
  { name: 'CasaOlarte', note: 'On stage', example: false },
  { name: 'Reyes', note: 'Example', example: true },
  { name: 'Navarro', note: 'Example', example: true },
  { name: 'Duarte', note: 'Example', example: true },
  { name: 'Salas', note: 'Example', example: true },
]

const rules = ['Approved stores', 'Monthly budget', 'Per-purchase cap']

const stores = [
  { name: 'La Cocina', kind: 'Corner shop' },
  { name: 'Diaper shop', kind: 'Neighborhood store' },
  { name: 'Online merchants', kind: 'Shops on the web' },
]

const callouts = [
  'No card terminal',
  'No card fees',
  'Paid instantly in digital dollars',
  'Even when the family pays later',
]

const coverNotes = [
  'Only registered households can join',
  "Premium 0.25%–2%, priced by the agent's score",
  "Agent's own collateral is slashed first",
  'Households earn the premiums',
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
    <div className="mx-auto w-[min(240px,62vw)] rounded-[28px] bg-[#171717] p-2 shadow-material-md md:w-[min(260px,34vw)]">
      <div className="mx-auto mb-1.5 mt-1 h-1.5 w-14 rounded-full bg-[#3a3a3a]" />
      <div className="relative aspect-[1179/2556] overflow-hidden rounded-[20px] bg-white">
        <Image
          src="/pitch/fronte-home.webp"
          alt="Fronte home"
          fill
          sizes="260px"
          className="object-cover object-top"
        />
      </div>
    </div>
  )
}

function Frame({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`mx-auto flex h-full min-h-0 w-full max-w-5xl flex-col justify-center overflow-y-auto px-5 py-8 pb-20 md:px-8 ${className}`}>
      {children}
    </div>
  )
}

export function TitleSlide() {
  return (
    <Frame className="items-center text-center">
      <h1 className="max-w-5xl text-balance text-[clamp(40px,5vw,68px)] font-semibold leading-[0.98] tracking-[-0.045em]">
        Agentic buy-now-pay-later
      </h1>
      <p className="mt-6 text-[clamp(18px,2vw,28px)] font-medium tracking-[-0.02em] text-gray-900">
        Open Tab · ETHGlobal Agentic Markets
      </p>
      <p className="mt-8 text-label-16">{sponsors}</p>
    </Frame>
  )
}

export function FiadoSlide() {
  const lines = ['Arroz', 'Pañales', 'Aceite', '… paga el viernes']
  return (
    <Frame>
      <div className="grid items-center gap-8 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div
          className="rotate-[-1.5deg] rounded-md border border-gray-400 bg-background px-5 py-4 shadow-material"
          style={{ backgroundImage: 'repeating-linear-gradient(to bottom, transparent, transparent 31px, var(--ds-gray-300) 32px)' }}
        >
          <p className="text-label-12 text-gray-900">Fiado · La esquina</p>
          <ul className="mt-3 space-y-2">
            {lines.map((line) => (
              <li key={line} className="border-b border-gray-400 pb-1 text-[clamp(22px,2.4vw,32px)] leading-8 tracking-[-0.02em]">
                {line}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-label-14 text-gray-900">The problem</p>
          <h1 className="mt-2 text-[clamp(32px,4vw,56px)] font-semibold leading-[1.02] tracking-[-0.03em]">
            The corner-store tab runs on trust
          </h1>
        </div>
      </div>
    </Frame>
  )
}

export function FronteSlide() {
  return (
    <div className="mx-auto grid h-full w-full max-w-5xl items-center gap-8 overflow-y-auto px-5 py-8 pb-20 md:grid-cols-[auto_minmax(0,1fr)] md:px-8 md:py-6">
      <Phone />
      <div className="min-w-0 max-w-xl">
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

export function LuchoSlide() {
  return (
    <Frame>
      <p className="text-label-14 text-gray-900">The family agent</p>
      <h1 className="mt-2 text-[clamp(32px,4vw,52px)] font-semibold leading-none tracking-[-0.03em]">Meet Lucho</h1>
      <div className="mt-6 max-w-xl rounded-2xl rounded-tl-sm border border-gray-400 bg-background px-4 py-3 shadow-material">
        <p className="text-label-14">Lucho</p>
        <p className="num mt-1 break-all text-copy-14 text-blue-900">lucho.casaolarte.opentab.eth</p>
        <p className="mt-3 text-copy-16">I can restock the house. I only buy where you said I can.</p>
      </div>
      <p className="mt-5 text-copy-16">
        Household smart account <span className="font-medium">CasaOlarte</span> <Badge>Bloxchain</Badge>
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {rules.map((rule) => <Badge key={rule} tone="blue">{rule}</Badge>)}
      </div>
    </Frame>
  )
}

export function MerchantSlide() {
  return (
    <Frame>
      <p className="text-label-14 text-gray-900">The other side</p>
      <h1 className="mt-2 max-w-3xl text-[clamp(28px,3.4vw,48px)] font-semibold leading-[1.02] tracking-[-0.03em]">
        Stores accept the agent, not a card
      </h1>
      <div className="mt-6 grid items-stretch gap-3 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        <div className="rounded-lg border border-gray-400 bg-background p-4">
          <p className="text-label-12 text-gray-900">Family agents</p>
          <p className="text-heading-20 mt-2">Lucho</p>
          <p className="text-copy-13 text-gray-900">And every household agent on the network.</p>
        </div>
        <div className="flex items-center justify-center">
          <div className="rounded-full border border-gray-400 bg-background px-3 py-2 text-center text-label-12">
            Open Tab Checkout
          </div>
        </div>
        <div className="space-y-2">
          {stores.map((store) => (
            <div key={store.name} className="rounded-lg border border-gray-400 bg-background px-4 py-2">
              <p className="text-label-14">{store.name}</p>
              <p className="text-copy-13 text-gray-900">{store.kind}</p>
            </div>
          ))}
        </div>
      </div>
      <ul className="mt-5 flex flex-wrap gap-2">
        {callouts.map((item) => <li key={item}><Badge>{item}</Badge></li>)}
      </ul>
    </Frame>
  )
}

export function TabSlide({ beat }: { beat: number }) {
  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto px-4 py-5 pb-20 md:px-8 md:py-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
        <h1 className="text-[clamp(26px,3vw,36px)] font-semibold tracking-[-0.03em]">How a tab works</h1>
        <p className="text-label-14 text-gray-900">
          {beat >= DIAGRAM_BEATS ? 'Next, who insures it.' : beat === 0 ? 'Click to build it.' : `${beat} of ${DIAGRAM_BEATS}`}
        </p>
      </div>
      <div className="py-4 lg:flex lg:min-h-0 lg:flex-1 lg:items-center">
        <Diagram beat={beat} />
      </div>
    </div>
  )
}

export function InsureSlide() {
  const [pool, setPool] = useState<{ assets: string; premiums: string } | null>(null)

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
      setPool({
        assets: formatDemoUsdc(header.poolAssets),
        premiums: header.premiums === null ? '—' : formatDemoUsdc(header.premiums),
      })
    }).catch(() => {
      // The pool read is optional. The picture still explains the idea.
    })
    return () => {
      stop = true
    }
  }, [])

  return (
    <Frame>
      <p className="text-label-14 text-gray-900">AgentCover</p>
      <h1 className="mt-2 text-[clamp(28px,3.4vw,48px)] font-semibold leading-[1.02] tracking-[-0.03em]">
        Families insure each other
      </h1>
      <div className="mt-5 grid gap-3 md:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {households.map((home) => (
              <div key={home.name} className="rounded-lg border border-gray-400 bg-background px-3 py-2">
                <p className="text-label-14">{home.name}</p>
                <p className="text-copy-13 text-gray-900">{home.example ? 'Example household' : 'This household'}</p>
              </div>
            ))}
          </div>
          <p className="pitch-arrow on mt-3 text-center text-label-12 text-gray-900">Premiums flow back as yield</p>
          <div className="mt-2 rounded-lg border border-gray-400 bg-blue-100 px-4 py-3 text-center">
            <p className="text-label-12 text-blue-900">AgentCover pool</p>
            <p className="text-heading-20 text-blue-1000">Households pool USDC</p>
            {pool ? (
              <p className="mt-1 text-copy-14 text-blue-900">
                Live on Sepolia · {pool.assets} in the pool · {pool.premiums} premiums earned
              </p>
            ) : (
              <p className="mt-1 text-copy-13 text-blue-900">Illustrative households. CasaOlarte is the one on stage.</p>
            )}
          </div>
          <p className="mt-3 text-center text-label-12 text-gray-900">↓ An agent&apos;s tab draws cover</p>
          <div className="mx-auto mt-2 max-w-sm rounded-lg border border-gray-400 bg-background px-4 py-2 text-center">
            <p className="text-label-14">Lucho&apos;s tab</p>
            <p className="text-copy-13 text-gray-900">Cover comes out of the pool. His collateral is first in line.</p>
          </div>
        </div>
        <ul className="space-y-2">
          {coverNotes.map((note) => (
            <li key={note} className="rounded-lg border border-gray-400 bg-background px-3 py-2 text-copy-14">{note}</li>
          ))}
        </ul>
      </div>
    </Frame>
  )
}

export function CloseSlide() {
  return (
    <Frame className="items-center text-center">
      <h1 className="max-w-4xl text-[clamp(32px,4.6vw,64px)] font-semibold leading-[1.02] tracking-[-0.035em]">
        Families already trust each other with credit.
      </h1>
      <p className="mt-5 max-w-3xl text-[clamp(20px,2.2vw,32px)] leading-snug tracking-[-0.02em] text-gray-900">
        We gave that trust to their agent, and let the families earn from it.
      </p>
      <p className="mt-8 text-[clamp(28px,3vw,40px)] font-semibold tracking-[-0.03em]">Open Tab</p>
      <p className="mt-3 text-label-16">{sponsors}</p>
    </Frame>
  )
}
