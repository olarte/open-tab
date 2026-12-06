import { Badge } from '@/components/ui'
import { diagramNodes, type DiagramNode } from '@/lib/pitch/diagram'

function Box({ item, on }: { item: DiagramNode; on: boolean }) {
  return (
    <article
      aria-hidden={!on}
      className={`pitch-node flex min-w-0 flex-1 flex-col rounded-lg border bg-background p-3 shadow-material ${on ? 'on border-gray-400' : 'border-transparent shadow-none'}`}
    >
      <p className="text-label-12 text-gray-900">{item.kicker}</p>
      <h2 className="text-heading-16">{item.title}</h2>
      {item.ens ? (
        <p className="num mt-1 break-all text-label-12 text-blue-900">{item.ens}</p>
      ) : null}
      <p className="mt-1 text-copy-13 text-gray-900">{item.detail}</p>
      {item.mark ? <div className="mt-2"><Badge>{item.mark}</Badge></div> : null}
    </article>
  )
}

function Arrow({ on, direction }: { on: boolean; direction: 'right' | 'down' }) {
  const path = direction === 'right' ? 'M2 12h18M14 6l6 6-6 6' : 'M12 4v22M6 20l6 8 6-8'
  const horizontal = direction === 'right'
  return (
    <svg viewBox={horizontal ? '0 0 24 24' : '0 0 24 32'} className={`pitch-arrow shrink-0 text-gray-800 ${on ? 'on' : ''} ${horizontal ? 'h-5 w-6' : 'h-6 w-5'}`} aria-hidden>
      <path d={path} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function Row({ items, beat }: { items: DiagramNode[]; beat: number }) {
  return (
    <div className="flex items-stretch gap-1">
      {items.map((item, index) => (
        <div key={item.beat} className="flex min-w-0 flex-1 items-center gap-1">
          {index > 0 ? <Arrow on={beat >= item.beat} direction="right" /> : null}
          <Box item={item} on={beat >= item.beat} />
        </div>
      ))}
    </div>
  )
}

export function Diagram({ beat }: { beat: number }) {
  const first = diagramNodes.slice(0, 3)
  const second = diagramNodes.slice(3)

  return (
    <div className="w-full">
      <div className="flex flex-col gap-1 lg:hidden">
        {diagramNodes.map((item, index) => (
          <div key={item.beat}>
            {index > 0 ? <div className="flex justify-center py-1"><Arrow on={beat >= item.beat} direction="down" /></div> : null}
            <Box item={item} on={beat >= item.beat} />
          </div>
        ))}
      </div>
      <div className="hidden flex-col gap-3 lg:flex">
        <Row items={first} beat={beat} />
        <div className="flex justify-center"><Arrow on={beat >= 4} direction="down" /></div>
        <Row items={second} beat={beat} />
      </div>
    </div>
  )
}
