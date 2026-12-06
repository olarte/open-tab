import { diagramNodes, type DiagramNode } from '@/lib/pitch/diagram'
import { DIAGRAM_BEATS } from '@/lib/pitch/nav'

function Node({ item, on }: { item: DiagramNode; on: boolean }) {
  return (
    <article
      aria-hidden={!on}
      className={`pitch-node w-full rounded-2xl border bg-background px-3 py-2.5 shadow-material ${on ? 'on border-gray-400' : 'border-transparent shadow-none'}`}
    >
      <p className="text-label-12 text-gray-900">{item.beat}. {item.kicker}</p>
      <h2 className="text-[15px] font-semibold leading-tight tracking-[-0.02em] md:text-[17px]">{item.title}</h2>
      <p className="mt-1 text-copy-13 text-gray-900">{item.detail}</p>
    </article>
  )
}

function place(index: number, radiusX = 38, radiusY = 36): { left: string; top: string; angle: number } {
  const angle = (-90 + index * 60) * (Math.PI / 180)
  return {
    left: `${50 + radiusX * Math.cos(angle)}%`,
    top: `${50 + radiusY * Math.sin(angle)}%`,
    angle,
  }
}

export function Diagram({ beat }: { beat: number }) {
  const closed = beat >= DIAGRAM_BEATS
  return (
    <div className="w-full">
      <div className="relative mx-auto hidden h-[min(540px,calc(100dvh-8.5rem))] w-full max-w-[920px] md:block">
        <svg className="pointer-events-none absolute left-1/2 top-1/2 h-[58%] w-[46%] -translate-x-1/2 -translate-y-1/2 text-gray-800" viewBox="0 0 100 100" aria-hidden>
          <defs>
            <marker id="pitch-cycle-head" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
              <path d="M0 0 L6 3 L0 6" fill="none" stroke="currentColor" strokeWidth="1.2" />
            </marker>
          </defs>
          <circle
            className={`pitch-cycle ${closed ? 'on' : ''}`}
            cx="50"
            cy="50"
            r="42"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            markerEnd={closed ? 'url(#pitch-cycle-head)' : undefined}
          />
        </svg>
        {closed ? (
          <p className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-label-14 text-gray-900">
            Again
          </p>
        ) : null}
        {diagramNodes.map((item, index) => {
          const spot = place(index)
          return (
            <div
              key={item.beat}
              className="absolute w-[min(230px,26%)]"
              style={{ left: spot.left, top: spot.top, transform: 'translate(-50%, -50%)' }}
            >
              <Node item={item} on={beat >= item.beat} />
            </div>
          )
        })}
      </div>
      <div className="flex flex-col gap-2 md:hidden">
        {diagramNodes.map((item) => (
          <Node key={item.beat} item={item} on={beat >= item.beat} />
        ))}
        {closed ? <p className="text-center text-label-14 text-gray-900">Back to the start.</p> : null}
      </div>
    </div>
  )
}
