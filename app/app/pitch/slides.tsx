'use client'

import Image from 'next/image'
import { useEffect, useState, type ReactNode } from 'react'
import { zeroAddress } from 'viem'
import { Badge } from '@/components/ui'
import { config } from '@/lib/config'
import { demoSources, readDemoHeader } from '@/lib/demo/load'
import { formatDemoUsdc } from '@/lib/demo/story'
import { Diagram } from './diagram'
import { ProtocolDiagram } from './protocol'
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

const rules = ['Approved stores', 'Monthly budget', 'Per-purchase cap']

const stores: { name: string; kind: string; ens?: string }[] = [
  { name: "Charlie's", kind: 'Makes me a regular at the local restaurant', ens: 'charlies.opentab.eth' },
  { name: 'Neighborhood Store', kind: 'Keeps my pantry stocked', ens: 'elparaiso.opentab.eth' },
  { name: 'Online merchants', kind: 'Shops on the web', ens: 'adidasstore.opentab.eth' },
]

const callouts = [
  'No card terminal',
  'No card fees',
  'Paid instantly in digital dollars',
  'Even when the family pays later',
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
      <p className="mt-6 flex items-center justify-center gap-[0.35em] text-[clamp(18px,2vw,28px)] font-medium tracking-[-0.02em] text-gray-900">
        <span
          aria-hidden
          className="inline-block leading-none"
          style={{
            fontFamily: "'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif",
            fontSize: 'clamp(64px, 6.4vw, 96px)',
          }}
        >
          🚰
        </span>
        <span>Open Tab · ETHGlobal Agentic Markets</span>
      </p>
    </Frame>
  )
}

export function FiadoSlide() {
  const lines = ['Rice', 'Diapers', 'Cooking oil', '… pay on Friday']
  return (
    <Frame>
      <div className="grid items-center gap-8 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div
          className="rotate-[-1.5deg] rounded-md border border-gray-400 bg-background px-5 py-4 shadow-material"
          style={{ backgroundImage: 'repeating-linear-gradient(to bottom, transparent, transparent 31px, var(--ds-gray-300) 32px)' }}
        >
          <p className="text-label-12 text-gray-900">Open Tab</p>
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

const emojiFont = "'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif"

/** Original line doodles. Not WhatsApp's wallpaper art. */
function ChatWallpaper() {
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
      <defs>
        <pattern id="pitch-wa-doodles" width="88" height="88" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="#e9edef" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" opacity="0.22">
            <path d="M8 22h12l-1 8H9zM10 22v-4h8v4" />
            <path d="M46 14c3 0 5 2 5 5 2-1 5 1 5 4 0 4-4 6-10 6s-10-3-10-7c0-3 3-5 6-4 1-2 3-4 4-4z" />
            <path d="M70 18l2 4 4 .4-3 3 .8 4.2L70 28l-3.8 1.6.8-4.2-3-3 4-.4z" />
            <circle cx="22" cy="58" r="6" />
            <path d="M19 57c.6 1 1.6 1.6 3 1.6s2.4-.6 3-1.6" />
            <path d="M52 48v14M46 54h12" />
            <path d="M74 62c0-5 4-8 8-4 2 2 1 6-2 8l-6 3 1-5c-1-.6-1-1.4-1-2z" />
            <path d="M34 78c4-6 10-6 14 0" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#pitch-wa-doodles)" />
    </svg>
  )
}

function ChatIcon({ d, size = 16 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden className="shrink-0 text-[#aebac1]">
      <path d={d} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function ReadTicks() {
  return (
    <svg viewBox="0 0 16 11" className="h-[11px] w-4" aria-hidden>
      <path d="M1 6.2 3.6 9 8.2 3" fill="none" stroke="#53bdeb" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5.2 6.2 7.8 9 13.4 3" fill="none" stroke="#53bdeb" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function Stamp({ time, out }: { time: string; out?: boolean }) {
  return (
    <span className={`float-right ml-2 mt-1 inline-flex items-center gap-0.5 text-[9px] leading-none ${out ? 'text-[#ffffff99]' : 'text-[#ffffff80]'}`}>
      {time}
      {out ? <ReadTicks /> : null}
    </span>
  )
}

function Avatar({ letter, tone }: { letter: string; tone: string }) {
  return (
    <span className="mb-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold text-[#111b21]" style={{ background: tone }}>
      {letter}
    </span>
  )
}

function WhatsApp() {
  return (
    <div className="relative mx-auto w-[min(318px,100%)]">
      <div className="rounded-[28px] bg-[#0e1418] p-[7px] shadow-material-md">
        <div className="mx-auto mb-1 mt-1 h-1.5 w-16 rounded-full bg-[#2a3136]" />
        <div className="flex flex-col overflow-hidden rounded-[20px] bg-[#0b141a] text-[#e9edef]">
          <header className="flex items-center gap-2 bg-[#202c33] px-2 py-1.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#6e4b32] text-[15px]" style={{ fontFamily: emojiFont }} aria-hidden>
              🏠
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold leading-tight">Casa Olarte 🏠</p>
              <p className="truncate text-[10px] leading-tight text-[#8696a0]">Mamá, Papá, Susi, Tío Jaime, Lucho</p>
            </div>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden className="shrink-0 text-[#aebac1]">
              <rect x="3" y="7" width="12" height="10" rx="2" stroke="currentColor" strokeWidth="1.7" />
              <path d="M15 10.5 21 7.5v9l-6-3z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
            </svg>
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden className="shrink-0 text-[#aebac1]">
              <circle cx="12" cy="5" r="1.6" fill="currentColor" />
              <circle cx="12" cy="12" r="1.6" fill="currentColor" />
              <circle cx="12" cy="19" r="1.6" fill="currentColor" />
            </svg>
          </header>

          <div className="relative">
            <ChatWallpaper />
            <div className="relative space-y-1.5 px-1.5 py-2">
              <div className="flex items-end gap-1">
                <Avatar letter="M" tone="#f07ab5" />
                <div className="max-w-[86%] rounded-lg rounded-tl-sm bg-[#202c33] px-2 py-1">
                  <p className="text-[11px] font-semibold leading-tight text-[#f07ab5]">Mamá</p>
                  <p className="text-[12px] leading-snug">
                    <Stamp time="8:14 PM" />
                    Lucho, se acabaron los pañales 😩
                  </p>
                </div>
              </div>

              <div className="flex items-end gap-1">
                <Avatar letter="L" tone="#53bdeb" />
                <div className="max-w-[86%] rounded-lg rounded-tl-sm bg-[#202c33] px-2 py-1">
                  <p className="flex items-center gap-1 text-[11px] font-semibold leading-tight text-[#53bdeb]">
                    Lucho
                    <span className="rounded-full border border-[#53bdeb]/50 px-1 text-[8px] font-medium uppercase tracking-wide text-[#8fd4f5]">agent</span>
                  </p>
                  <p className="text-[12px] leading-snug">
                    <Stamp time="8:14 PM" />
                    Listo. Pedí pañales en la Tienda del Barrio, $9.50, al fiado 🚰. Se paga el viernes.
                  </p>
                </div>
              </div>

              <div className="flex justify-end">
                <div className="max-w-[82%] rounded-lg rounded-tr-sm bg-[#005c4b] px-2 py-1">
                  <p className="text-[12px] leading-snug">
                    <Stamp time="8:15 PM" out />
                    Gracias Lucho 🙌
                  </p>
                </div>
              </div>

              <div className="flex items-end gap-1">
                <Avatar letter="J" tone="#f0b429" />
                <div className="max-w-[86%] rounded-lg rounded-tl-sm bg-[#202c33] px-2 py-1">
                  <p className="text-[11px] font-semibold leading-tight text-[#f0b429]">Tío Jaime</p>
                  <div className="my-1 rounded bg-[#0b141a] px-1.5 py-1" style={{ borderLeft: '3px solid #53bdeb' }}>
                    <p className="text-[10px] font-semibold text-[#53bdeb]">Lucho</p>
                    <p className="truncate text-[10px] text-[#d1d7db]">Listo. Pedí pañales en la Tienda del Barrio…</p>
                  </div>
                  <p className="text-[12px] leading-snug">
                    <Stamp time="8:16 PM" />
                    ¿Y el mercado del sábado?
                  </p>
                </div>
              </div>

              <div className="flex items-end gap-1 pb-3">
                <Avatar letter="L" tone="#53bdeb" />
                <div className="relative max-w-[86%] rounded-lg rounded-tl-sm bg-[#202c33] px-2 py-1">
                  <p className="flex items-center gap-1 text-[11px] font-semibold leading-tight text-[#53bdeb]">
                    Lucho
                    <span className="rounded-full border border-[#53bdeb]/50 px-1 text-[8px] font-medium uppercase tracking-wide text-[#8fd4f5]">agent</span>
                  </p>
                  <p className="text-[12px] leading-snug">
                    <Stamp time="8:16 PM" />
                    Ya está en la lista. Charlie&apos;s también nos guarda la mesa 😉
                  </p>
                  <span className="absolute -bottom-3 left-2 rounded-full bg-[#1d282f] px-1.5 py-0.5 text-[12px] leading-none shadow" style={{ fontFamily: emojiFont }}>
                    ❤️
                  </span>
                </div>
              </div>
            </div>
          </div>

          <footer className="flex items-center gap-2 bg-[#202c33] px-2 py-1.5">
            <ChatIcon d="M12 5v14M5 12h14" size={20} />
            <div className="flex h-8 min-w-0 flex-1 items-center rounded-full bg-[#2a3942] px-3">
              <span className="h-4 w-px bg-[#00a884]" />
            </div>
            <ChatIcon d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01" size={20} />
            <ChatIcon d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM8 11a4 4 0 0 0 8 0M12 15v3" size={18} />
          </footer>
        </div>
      </div>
      <p className="absolute -right-4 top-5 z-10 rotate-[-12deg] rounded-md border-2 border-gray-1000 bg-[#fde68a] px-2.5 py-1.5 text-label-14 shadow-material">
        Lucho lives on WhatsApp
      </p>
    </div>
  )
}

export function LuchoSlide() {
  return (
    <Frame>
      <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(280px,340px)]">
        <div>
          <p className="text-label-14 text-gray-900">The family agent</p>
          <h1 className="mt-2 text-[clamp(32px,4vw,52px)] font-semibold leading-none tracking-[-0.03em]">Meet Lucho</h1>
          <div className="mt-5 max-w-xl rounded-2xl rounded-tl-sm border border-gray-400 bg-background px-4 py-3 shadow-material">
            <p className="text-label-14">Lucho</p>
            <p className="num mt-1 break-all text-copy-14 text-blue-900">lucho.casaolarte.opentab.eth</p>
            <p className="mt-3 text-copy-16">I can restock the house. I only buy where you said I can.</p>
          </div>
          <p className="mt-4 text-copy-16">
            Household smart account <span className="font-medium">CasaOlarte</span> <Badge>Bloxchain</Badge>
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {rules.map((rule) => <Badge key={rule} tone="blue">{rule}</Badge>)}
          </div>
        </div>
        <WhatsApp />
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
              {store.ens ? <p className="num text-label-12 text-blue-900">{store.ens}</p> : null}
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
    <div className="pitch-protocol mx-auto flex h-full min-h-0 w-full max-w-[1320px] flex-col overflow-y-auto bg-[#fafafa] px-4 py-3 pb-16 text-[#171717] md:px-5" style={{ opacity: 1, filter: 'none', transform: 'none' }}>
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="text-[clamp(28px,3.2vw,44px)] font-semibold leading-none tracking-[-0.03em] text-[#171717]">
          Families insure each other
        </h1>
        <p className="text-[15px] font-medium text-[#171717]">AgentCover · Credit · Checkout</p>
      </div>
      <ProtocolDiagram pool={pool} />
    </div>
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
      <p className="mt-8 text-[clamp(28px,3vw,40px)] font-semibold tracking-[-0.03em]">Open Tab 🚰</p>
    </Frame>
  )
}
