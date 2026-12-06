'use client'

import { poolAvatars, poolBenefits, poolClaim, poolPool, poolReturn, poolRingLabel, poolSteps } from '@/lib/pitch/pool'

function avatarStyle(index: number, count: number): { left: string; top: string } {
  const angle = (-90 + index * (360 / count)) * (Math.PI / 180)
  return {
    left: `${50 + 38 * Math.cos(angle)}%`,
    top: `${50 + 38 * Math.sin(angle)}%`,
  }
}

function FamilyRing() {
  return (
    <div className="relative aspect-square w-full">
      <svg className="absolute inset-[12%] h-[76%] w-[76%] text-gray-700" viewBox="0 0 100 100" aria-hidden>
        <circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" strokeWidth="1.4" strokeDasharray="3.2 2.4" />
      </svg>
      <p className="absolute top-1/2 left-1/2 w-[46%] -translate-x-1/2 -translate-y-1/2 text-center text-[clamp(13px,1.05vw,16px)] font-semibold leading-snug">
        {poolRingLabel}
      </p>
      {poolAvatars.map((family, index) => (
        <div
          key={family.id}
          className="absolute -translate-x-1/2 -translate-y-1/2"
          style={avatarStyle(index, poolAvatars.length)}
          title={family.name}
        >
          <span className="flex h-[clamp(44px,4.6vw,68px)] w-[clamp(44px,4.6vw,68px)] items-center justify-center rounded-full border border-gray-400 bg-background text-[clamp(24px,2.4vw,36px)] shadow-material">
            <span aria-hidden>{family.emoji}</span>
            <span className="sr-only">{family.name}</span>
          </span>
        </div>
      ))}
    </div>
  )
}

function Arrow() {
  return (
    <div className="flex h-full items-center">
      <svg className="h-8 w-full text-gray-1000" viewBox="0 0 64 24" aria-hidden>
        <path d="M2 12 H50" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M46 5 L58 12 L46 19 Z" fill="currentColor" />
      </svg>
    </div>
  )
}

function PoolCard() {
  return (
    <article className="pitch-node on flex h-full max-h-[280px] flex-col items-center justify-center rounded-2xl border border-gray-400 bg-background px-4 py-4 text-center shadow-material">
      <p className="text-[clamp(36px,3.4vw,52px)] leading-none" aria-hidden>
        {poolPool.emoji}
      </p>
      <h2 className="mt-2 text-[clamp(18px,1.5vw,24px)] font-semibold leading-tight tracking-[-0.02em]">{poolPool.title}</h2>
      <p className="mt-1 text-[clamp(14px,1.15vw,18px)] font-medium leading-snug">{poolPool.detail}</p>
    </article>
  )
}

function ClaimCard() {
  return (
    <article className="pitch-node on flex h-full max-h-[280px] flex-col items-center justify-center rounded-2xl border border-gray-400 bg-background px-4 py-4 text-center shadow-material">
      <p className="text-[clamp(36px,3.4vw,52px)] leading-none" aria-hidden>
        {poolClaim.emoji}
      </p>
      <p className="mt-2 text-[clamp(15px,1.2vw,18px)] font-semibold leading-snug">{poolClaim.detail}</p>
    </article>
  )
}

export function ProtocolDiagram() {
  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden px-5 pt-1 pb-16 md:px-8 md:pb-[4.75rem]">
      <h1 className="shrink-0 text-[clamp(28px,2.5vw,40px)] font-semibold leading-none tracking-[-0.03em]">
        Families insure each other and earn from it
      </h1>
      <div className="mt-3 hidden min-h-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(240px,300px)] gap-4 md:grid">
        <div className="grid min-h-0 grid-rows-[minmax(0,1fr)_auto]">
          <div className="grid h-full min-h-0 grid-cols-[minmax(0,1.15fr)_48px_minmax(180px,240px)_48px_minmax(200px,280px)] gap-1">
            <div className="flex h-full w-full items-center justify-center">
              <div className="w-[min(100%,48vh)] max-w-[520px]">
                <FamilyRing />
              </div>
            </div>
            <Arrow />
            <div className="flex h-full items-center">
              <div className="h-[min(100%,260px)] w-full">
                <PoolCard />
              </div>
            </div>
            <Arrow />
            <div className="flex h-full items-center">
              <div className="h-[min(100%,260px)] w-full">
                <ClaimCard />
              </div>
            </div>
          </div>
          <div className="relative mt-1 h-[88px]">
            <svg className="absolute inset-0 h-full w-full text-gray-1000" viewBox="0 0 1000 88" preserveAspectRatio="none" aria-hidden>
              <path d="M860 8 C 860 62, 620 78, 360 70 C 180 64, 80 40, 70 18" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              <path d="M70 18 L 82 30 L 86 12 Z" fill="currentColor" />
            </svg>
            <p className="absolute top-8 left-1/2 max-w-[640px] -translate-x-1/2 rounded-full border border-gray-400 bg-background px-4 py-1.5 text-center text-[clamp(13px,1.1vw,16px)] font-semibold leading-snug shadow-material">
              {poolReturn}
            </p>
          </div>
        </div>
        <ol className="flex min-h-0 flex-col justify-between gap-2 py-1">
          {poolSteps.map((step) => (
            <li key={step.n} className="flex gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-gray-400 bg-background text-[15px] font-semibold">
                {step.n}
              </span>
              <p className="text-[clamp(14px,1.15vw,17px)] leading-snug">
                <span className="font-semibold">{step.title}</span>
                <span className="text-gray-900"> {step.detail}</span>
              </p>
            </li>
          ))}
        </ol>
      </div>
      <div className="mt-4 flex flex-col gap-3 overflow-y-auto md:hidden">
        <div className="mx-auto w-[min(100%,280px)]">
          <FamilyRing />
        </div>
        <PoolCard />
        <ClaimCard />
        <p className="rounded-full border border-gray-400 bg-background px-4 py-2 text-center text-[15px] font-semibold">{poolReturn}</p>
        <ol className="space-y-2">
          {poolSteps.map((step) => (
            <li key={step.n} className="text-[16px] leading-snug">
              <span className="font-semibold">{step.n}. {step.title}</span> {step.detail}
            </li>
          ))}
        </ol>
      </div>
      <div className="mt-2 hidden shrink-0 items-center gap-3 rounded-2xl border border-gray-400 bg-background px-4 py-2.5 shadow-material md:flex">
        <p className="shrink-0 text-[clamp(16px,1.3vw,20px)] font-semibold leading-tight">Key benefits</p>
        <ul className="grid min-w-0 flex-1 grid-cols-4 gap-2">
          {poolBenefits.map((item) => (
            <li key={item.text} className="text-[clamp(13px,1.1vw,16px)] font-semibold leading-snug">
              <span aria-hidden>{item.emoji} </span>
              {item.text}
            </li>
          ))}
        </ul>
      </div>
      <ul className="mt-3 space-y-1 md:hidden">
        {poolBenefits.map((item) => (
          <li key={item.text} className="text-[16px] font-semibold">
            <span aria-hidden>{item.emoji} </span>
            {item.text}
          </li>
        ))}
      </ul>
    </div>
  )
}
