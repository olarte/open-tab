import type { ReactNode } from 'react'
import { protocolSteps } from '@/lib/pitch/protocol'

function Step({ n }: { n: number }) {
  return (
    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0f766e] text-[18px] font-semibold text-white">
      {n}
    </span>
  )
}

function Sketch({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex h-full flex-col justify-center rounded-2xl border-2 border-[#171717] bg-white px-4 py-4 text-[#171717]">
      <h2 className="text-[clamp(18px,1.5vw,26px)] font-semibold leading-tight tracking-[-0.02em]">{title}</h2>
      <div className="mt-2 text-[clamp(16px,1.25vw,20px)] leading-snug">{children}</div>
    </section>
  )
}

function Arrow() {
  return (
    <div className="flex h-full items-center justify-center text-[#171717]" aria-hidden>
      <svg viewBox="0 0 48 16" className="h-7 w-10">
        <line x1="2" y1="8" x2="32" y2="8" stroke="currentColor" strokeWidth="2.6" />
        <path d="M30 2 L46 8 L30 14" fill="currentColor" />
      </svg>
    </div>
  )
}

export function ProtocolDiagram() {
  return (
    <div className="pitch-protocol mt-4 grid min-h-0 flex-1 grid-rows-[minmax(min-content,1.35fr)_minmax(min-content,1fr)_auto] gap-4 text-[#171717]">
      <div className="grid h-full grid-cols-1 items-stretch gap-3 lg:grid-cols-[minmax(0,1fr)_40px_minmax(0,1fr)_40px_minmax(0,1fr)_40px_minmax(0,1fr)_40px_minmax(0,1fr)]">
        <Sketch title="Households">Deposit into the pool.</Sketch>
        <div className="hidden h-full lg:block"><Arrow /></div>
        <Sketch title="AgentCover pool">Premiums raise the share value.</Sketch>
        <div className="hidden h-full lg:block"><Arrow /></div>
        <Sketch title="Agent · Lucho">Asks for a quote.</Sketch>
        <div className="hidden h-full lg:block"><Arrow /></div>
        <Sketch title="Credit">Opens the tab.</Sketch>
        <div className="hidden h-full lg:block"><Arrow /></div>
        <Sketch title="Merchant">Paid instantly.</Sketch>
      </div>
      <div className="grid h-full grid-cols-1 gap-4 lg:grid-cols-2">
        <Sketch title="Repay">The family pays. The score rises.</Sketch>
        <Sketch title="Default">Collateral is slashed first.</Sketch>
      </div>
      <p className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[clamp(16px,1.3vw,20px)] font-medium">
        {protocolSteps.map((step) => (
          <span key={step.n} className="inline-flex items-center gap-2">
            <Step n={step.n} /> {step.title}
          </span>
        ))}
      </p>
    </div>
  )
}
