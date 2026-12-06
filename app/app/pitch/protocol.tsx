import { poolArrows, poolCaption, poolCollateral, poolNodes, poolPayout, poolTitle } from '@/lib/pitch/pool'

function Node({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="w-[min(300px,26vw)] text-center 2xl:w-[420px]">
      <h2 className="text-[clamp(26px,2vw,36px)] font-semibold leading-tight tracking-[-0.03em]">{title}</h2>
      <p className="mt-3 text-[clamp(16px,1.35vw,22px)] leading-snug text-gray-900">{detail}</p>
    </div>
  )
}

function FlowArrow({ label }: { label: string }) {
  return (
    <div className="mx-2 flex w-[108px] shrink-0 flex-col items-center pt-3 2xl:mx-4 2xl:w-[140px]">
      <p className="text-[clamp(15px,1.2vw,18px)] font-medium text-gray-900">{label}</p>
      <div className="mt-2 flex w-full items-center text-gray-1000">
        <div className="h-px flex-1 bg-current" />
        <svg className="h-3 w-3 shrink-0" viewBox="0 0 12 12" aria-hidden>
          <path d="M1 1.5 L9.5 6 L1 10.5" fill="none" stroke="currentColor" strokeWidth="1.25" />
        </svg>
      </div>
    </div>
  )
}

export function ProtocolDiagram() {
  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden px-6 pt-2 pb-16 md:px-12">
      <h1 className="shrink-0 text-[clamp(28px,2.8vw,48px)] font-semibold leading-none tracking-[-0.03em]">
        {poolTitle}
      </h1>
      <div className="hidden min-h-0 flex-1 flex-col items-center justify-center md:flex">
        <div className="flex items-start justify-center">
          <Node title={poolNodes.families.title} detail={poolNodes.families.detail} />
          <FlowArrow label={poolArrows.premium} />
          <div className="flex flex-col items-center">
            <Node title={poolNodes.pool.title} detail={poolNodes.pool.detail} />
            <div className="mt-8 flex flex-col items-center text-gray-1000">
              <div className="h-10 w-px bg-current" />
              <svg className="-mt-px h-3 w-3" viewBox="0 0 12 12" aria-hidden>
                <path d="M1.5 1 L6 9.5 L10.5 1" fill="none" stroke="currentColor" strokeWidth="1.25" />
              </svg>
            </div>
            <p className="mt-3 max-w-[420px] text-center text-[clamp(16px,1.3vw,20px)] font-medium leading-snug">{poolPayout}</p>
            <p className="mt-1 text-center text-[clamp(15px,1.15vw,18px)] text-gray-900">({poolCollateral})</p>
          </div>
          <FlowArrow label={poolArrows.earnings} />
          <Node title={poolNodes.investors.title} detail={poolNodes.investors.detail} />
        </div>
      </div>
      <div className="mt-8 flex flex-col items-center gap-6 overflow-y-auto text-center md:hidden">
        <Node title={poolNodes.families.title} detail={poolNodes.families.detail} />
        <p className="text-[16px] font-medium text-gray-900">{poolArrows.premium}</p>
        <Node title={poolNodes.pool.title} detail={poolNodes.pool.detail} />
        <p className="max-w-xs text-[16px] font-medium">{poolPayout} ({poolCollateral})</p>
        <p className="text-[16px] font-medium text-gray-900">{poolArrows.earnings}</p>
        <Node title={poolNodes.investors.title} detail={poolNodes.investors.detail} />
      </div>
      <p className="shrink-0 pb-2 text-center text-[clamp(18px,1.6vw,26px)] font-medium leading-snug">{poolCaption}</p>
    </div>
  )
}
