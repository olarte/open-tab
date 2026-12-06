import type { ReactNode } from 'react'
import { protocolHouseholds, protocolSteps } from '@/lib/pitch/protocol'

function Step({ n }: { n: number }) {
  return (
    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0f766e] text-[11px] font-semibold text-white">
      {n}
    </span>
  )
}

function Sketch({ title, children, className = '' }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border-2 border-gray-800 bg-background px-2.5 py-2 ${className}`}>
      <h2 className="text-[13px] font-semibold leading-none tracking-[-0.02em] md:text-label-14">{title}</h2>
      <div className="mt-1.5 text-[12px] leading-snug text-gray-900 md:text-[12.5px]">{children}</div>
    </section>
  )
}

function Dash({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-dashed border-gray-700 px-2 py-1">{children}</div>
}

function Arrow({ label }: { label?: string }) {
  return (
    <div className="flex items-center justify-center text-gray-800" aria-hidden>
      <svg viewBox="0 0 48 16" className="h-4 w-10">
        <line x1="2" y1="8" x2="36" y2="8" stroke="currentColor" strokeWidth="1.4" strokeDasharray="2 3" />
        <path d="M34 3.5 L44 8 L34 12.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
      </svg>
      {label ? <span className="sr-only">{label}</span> : null}
    </div>
  )
}

export function ProtocolDiagram({ pool }: { pool: { assets: string; premiums: string } | null }) {
  return (
    <div className="mt-2">
      <div className="grid grid-cols-1 items-stretch gap-1.5 lg:grid-cols-[minmax(0,1.15fr)_40px_minmax(0,1.15fr)_minmax(0,1fr)]">
        <Sketch title="Households">
          <div className="grid grid-cols-2 gap-1">
            {protocolHouseholds.map((home) => (
              <Dash key={home.name}>
                <p className="font-medium text-gray-1000">{home.name}</p>
                <p>{home.note}</p>
              </Dash>
            ))}
          </div>
          <p className="mt-1.5">Registered smart accounts. <span className="font-medium text-gray-1000">deposit</span> USDC, receive shares, <span className="font-medium text-gray-1000">withdraw</span> unlocked assets anytime.</p>
          <p className="mt-1 flex items-center gap-1.5 text-gray-1000"><Step n={1} /> Households deposit</p>
        </Sketch>
        <Arrow />
        <Sketch title="AgentCover pool">
          <Dash>
            <p className="font-medium text-gray-1000">Vault</p>
            <p>assets · shares · premiums added to assets, so share value rises</p>
          </Dash>
          <Dash>
            <p className="mt-1 font-medium text-gray-1000">Liquidity lock</p>
            <p>Open cover (activeCoverage) cannot be withdrawn.</p>
          </Dash>
          {pool ? (
            <p className="mt-1.5 font-medium text-gray-1000">Live · {pool.assets} assets · {pool.premiums} premiums</p>
          ) : (
            <p className="mt-1.5">Illustrative households. CasaOlarte is the one on stage.</p>
          )}
        </Sketch>
        <Sketch title="Score and pricing" className="lg:col-start-4">
          <Dash>
            <p>Payments, on-time repayment, funding, collateral, AUM.</p>
          </Dash>
          <p className="mt-1.5">Premium <span className="font-medium text-gray-1000">0.25%–2%</span> (25–200 bps) by score. 800+ is 0.25%. Below 250 is uninsurable.</p>
          <p className="mt-1">Max cover = credit limit × score / 1000.</p>
        </Sketch>
      </div>

      <div className="mt-1.5 grid grid-cols-1 items-stretch gap-1.5 lg:grid-cols-[minmax(0,0.85fr)_40px_minmax(0,1fr)_40px_minmax(0,1.05fr)_40px_minmax(0,0.9fr)]">
        <Sketch title="Attester">
          <Dash>
            <p className="font-medium text-gray-1000">setHousehold</p>
            <p>Allows a smart account into the pool.</p>
          </Dash>
          <Dash>
            <p className="mt-1 font-medium text-gray-1000">setAgentAccounts</p>
            <p>Links household and vault. Auto-registers the household.</p>
          </Dash>
        </Sketch>
        <div className="hidden lg:block"><Arrow /></div>
        <Sketch title="Agent · Lucho">
          <p className="break-all font-medium text-blue-900">lucho.casaolarte.opentab.eth</p>
          <Dash>
            <p className="mt-1">Own collateral via <span className="font-medium text-gray-1000">depositCollateral</span>. Slashed before the pool.</p>
          </Dash>
          <p className="mt-1.5 flex items-center gap-1.5 text-gray-1000"><Step n={2} /> Requests a tab. Cover is quoted.</p>
        </Sketch>
        <div className="hidden lg:block"><Arrow /></div>
        <Sketch title="Credit">
          <Dash>
            <p className="font-medium text-gray-1000">drawForAgent</p>
            <p>Checkout only. One open tab. Amount inside the credit limit.</p>
          </Dash>
          <p className="mt-1.5">Monthly budget is the wallet funding target.</p>
          <p className="mt-1 flex items-center gap-1.5 text-gray-1000"><Step n={3} /> Premium in, tab opens.</p>
        </Sketch>
        <div className="hidden lg:block"><Arrow /></div>
        <Sketch title="Checkout → merchant">
          <Dash>
            <p className="font-medium text-gray-1000">payAsAgentWithItem</p>
            <p>Policy check, then the merchant is paid instantly.</p>
          </Dash>
          <p className="mt-1.5">Round-up: <span className="font-medium text-gray-1000">quoteChange</span> and <span className="font-medium text-gray-1000">depositChange</span> into RoundUpVault.</p>
          <p className="mt-1 break-all font-medium text-gray-1000">charlies.opentab.eth</p>
        </Sketch>
      </div>

      <div className="mt-1.5 grid grid-cols-1 gap-1.5 lg:grid-cols-2">
        <Sketch title="Repay path">
          <p className="flex items-center gap-1.5 text-gray-1000"><Step n={4} /> Family pays the tab.</p>
          <Dash>
            <p className="mt-1"><span className="font-medium text-gray-1000">Credit.repay</span> then <span className="font-medium text-gray-1000">releaseCoverage</span>. On time, the repayment score rises.</p>
          </Dash>
        </Sketch>
        <Sketch title="Default path">
          <p className="flex items-center gap-1.5 text-gray-1000"><Step n={4} /> Or the tab is overdue.</p>
          <Dash>
            <p className="mt-1"><span className="font-medium text-gray-1000">settleDefault</span>: the agent&apos;s collateral is slashed first. The pool pays only the remainder.</p>
          </Dash>
        </Sketch>
      </div>

      <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-gray-900">
        {protocolSteps.map((step) => (
          <span key={step.n} className="inline-flex items-center gap-1">
            <Step n={step.n} /> {step.title}
          </span>
        ))}
      </p>
    </div>
  )
}
