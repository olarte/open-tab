import type { ReactNode } from 'react'
import { protocolHouseholds, protocolSteps } from '@/lib/pitch/protocol'

function Step({ n }: { n: number }) {
  return (
    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#0f766e] text-[15px] font-semibold text-white">
      {n}
    </span>
  )
}

function Sketch({ title, children, className = '' }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={`flex h-full flex-col rounded-2xl border-2 border-[#171717] bg-white px-3 py-2.5 text-[#171717] ${className}`}>
      <h2 className="text-[clamp(17px,1.35vw,20px)] font-semibold leading-tight tracking-[-0.02em]">{title}</h2>
      <div className="mt-1.5 flex flex-1 flex-col justify-center gap-1.5 text-[clamp(14px,1.05vw,16px)] leading-snug">{children}</div>
    </section>
  )
}

function Dash({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border-2 border-dashed border-[#171717] px-2 py-1">{children}</div>
}

function Arrow({ label }: { label?: string }) {
  return (
    <div className="flex h-full items-center justify-center text-[#171717]" aria-hidden>
      <svg viewBox="0 0 48 16" className="h-6 w-12">
        <line x1="2" y1="8" x2="34" y2="8" stroke="currentColor" strokeWidth="2.4" />
        <path d="M32 2.5 L46 8 L32 13.5" fill="currentColor" />
      </svg>
      {label ? <span className="sr-only">{label}</span> : null}
    </div>
  )
}

export function ProtocolDiagram({ pool }: { pool: { assets: string; premiums: string } | null }) {
  return (
    <div className="pitch-protocol mt-2 grid min-h-0 flex-1 grid-rows-[minmax(min-content,1.2fr)_minmax(min-content,1fr)_minmax(min-content,0.7fr)_auto] gap-2.5 text-[#171717]">
      <div className="grid h-full grid-cols-1 items-stretch gap-2.5 lg:grid-cols-[minmax(0,1.15fr)_48px_minmax(0,1.15fr)_minmax(0,1fr)]">
        <Sketch title="Households">
          <div className="grid grid-cols-2 gap-1.5">
            {protocolHouseholds.map((home) => (
              <Dash key={home.name}>
                <p><span className="font-semibold">{home.name}</span> · {home.note}</p>
              </Dash>
            ))}
          </div>
          <p>Registered smart accounts. <span className="font-semibold">deposit</span> USDC, receive shares, <span className="font-semibold">withdraw</span> unlocked assets anytime.</p>
          <p className="flex items-center gap-2"><Step n={1} /> Households deposit</p>
        </Sketch>
        <Arrow />
        <Sketch title="AgentCover pool">
          <Dash>
            <p className="font-semibold">Vault</p>
            <p>assets · shares · premiums added to assets, so share value rises</p>
          </Dash>
          <Dash>
            <p className="font-semibold">Liquidity lock</p>
            <p>Open cover (activeCoverage) cannot be withdrawn.</p>
          </Dash>
          {pool ? (
            <p className="font-semibold">Live · {pool.assets} assets · {pool.premiums} premiums</p>
          ) : (
            <p>Illustrative households. CasaOlarte is the one on stage.</p>
          )}
        </Sketch>
        <Sketch title="Score and pricing" className="lg:col-start-4">
          <Dash>
            <p>Payments, on-time repayment, funding, collateral, AUM.</p>
          </Dash>
          <p>Premium <span className="font-semibold">0.25%–2%</span> (25–200 bps) by score. 800+ is 0.25%. Below 250 is uninsurable.</p>
          <p>Max cover = credit limit × score / 1000.</p>
        </Sketch>
      </div>

      <div className="grid h-full grid-cols-1 items-stretch gap-2.5 lg:grid-cols-[minmax(0,0.85fr)_44px_minmax(0,1fr)_44px_minmax(0,1.05fr)_44px_minmax(0,0.95fr)]">
        <Sketch title="Attester">
          <Dash>
            <p className="font-semibold">setHousehold</p>
            <p>Allows a smart account into the pool.</p>
          </Dash>
          <Dash>
            <p className="font-semibold">setAgentAccounts</p>
            <p>Links household and vault. Auto-registers the household.</p>
          </Dash>
        </Sketch>
        <div className="hidden h-full lg:block"><Arrow /></div>
        <Sketch title="Agent · Lucho">
          <p className="font-semibold text-[#0068d6]">lucho.casaolarte.opentab.eth</p>
          <Dash>
            <p>Own collateral via <span className="font-semibold">depositCollateral</span>. Slashed before the pool.</p>
          </Dash>
          <p className="flex items-center gap-2"><Step n={2} /> Requests a tab. Cover is quoted.</p>
        </Sketch>
        <div className="hidden h-full lg:block"><Arrow /></div>
        <Sketch title="Credit">
          <Dash>
            <p className="font-semibold">drawForAgent</p>
            <p>Checkout only. One open tab. Amount inside the credit limit.</p>
          </Dash>
          <p>Monthly budget is the wallet funding target.</p>
          <p className="flex items-center gap-2"><Step n={3} /> Premium in, tab opens.</p>
        </Sketch>
        <div className="hidden h-full lg:block"><Arrow /></div>
        <Sketch title="Checkout → merchant">
          <Dash>
            <p className="font-semibold">payAsAgentWithItem</p>
            <p>Policy check, then the merchant is paid instantly.</p>
          </Dash>
          <p>Round-up: <span className="font-semibold">quoteChange</span> and <span className="font-semibold">depositChange</span> into RoundUpVault.</p>
          <p className="font-semibold text-[#0068d6]">charlies.opentab.eth</p>
        </Sketch>
      </div>

      <div className="grid h-full grid-cols-1 gap-2.5 lg:grid-cols-2">
        <Sketch title="Repay path">
          <p className="flex items-center gap-2"><Step n={4} /> Family pays the tab.</p>
          <Dash>
            <p><span className="font-semibold">Credit.repay</span> then <span className="font-semibold">releaseCoverage</span>. On time, the repayment score rises.</p>
          </Dash>
        </Sketch>
        <Sketch title="Default path">
          <p className="flex items-center gap-2"><Step n={4} /> Or the tab is overdue.</p>
          <Dash>
            <p><span className="font-semibold">settleDefault</span>: the agent&apos;s collateral is slashed first. The pool pays only the remainder.</p>
          </Dash>
        </Sketch>
      </div>

      <p className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[clamp(14px,1.15vw,17px)] font-medium">
        {protocolSteps.map((step) => (
          <span key={step.n} className="inline-flex items-center gap-2">
            <Step n={step.n} /> {step.title}
          </span>
        ))}
      </p>
    </div>
  )
}
