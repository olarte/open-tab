import { Diagram } from './diagram'
import { insureNodes, insureSides } from '@/lib/pitch/diagram'

const INSURE_FRAME = 'relative mx-auto hidden h-[min(460px,calc(100dvh-13rem))] w-full max-w-[1080px] md:block'

function PoolMark() {
  return (
    <div className="pitch-node on mx-auto w-[132px] rounded-2xl border border-gray-400 bg-background px-3 py-3 text-center shadow-material">
      <p className="text-[40px] leading-none" aria-hidden>🫙</p>
      <p className="mt-1 text-[15px] font-semibold leading-tight">Shared pool</p>
    </div>
  )
}

export function ProtocolDiagram() {
  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto px-4 py-4 pb-24 md:px-8 md:py-3">
      <h1 className="text-[clamp(26px,3vw,36px)] font-semibold tracking-[-0.03em]">Families insure each other</h1>
      <p className="mt-1 text-[clamp(16px,1.6vw,22px)] font-medium tracking-[-0.02em] text-gray-1000">
        Families insure each other and earn from it.
      </p>
      <div className="mt-2">
        <Diagram
          nodes={insureNodes}
          frameClassName={INSURE_FRAME}
          layout="sides"
          sideLabels={[insureSides[0].label, insureSides[1].label]}
          center={<PoolMark />}
        />
      </div>
      <p className="mt-3 text-center text-label-12 text-gray-900">Testnet prototype, not an insurance policy.</p>
    </div>
  )
}
