import { Badge } from '@/components/ui'
import { diagramNodes, type DiagramNode } from '@/lib/pitch/diagram'

function node(beat: number): DiagramNode {
  const found = diagramNodes.find((item) => item.beat === beat)
  if (!found) throw new Error(`Missing diagram beat ${beat}`)
  return found
}

function Box({ item, on }: { item: DiagramNode; on: boolean }) {
  return (
    <article
      aria-hidden={!on}
      className={`pitch-node flex min-w-0 flex-col rounded-lg border bg-background p-3 shadow-material ${on ? 'on border-gray-400' : 'border-transparent shadow-none'}`}
    >
      <p className="text-label-12 text-gray-900">{item.kicker}</p>
      <h2 className="text-heading-16">{item.title}</h2>
      {item.ens ? (
        <p className="num mt-1 text-label-12 text-blue-900">
          {item.ens.split('.').map((part, index, parts) => (
            <span key={`${part}-${index}`}>
              {part}
              {index < parts.length - 1 ? '.' : null}
              {index === 1 ? <wbr /> : null}
            </span>
          ))}
        </p>
      ) : null}
      <p className="mt-1 text-copy-13 text-gray-900">{item.detail}</p>
      {item.mark ? <div className="mt-2"><Badge>{item.mark}</Badge></div> : null}
    </article>
  )
}

function Arrow({ on, direction }: { on: boolean; direction: 'right' | 'left' | 'up' | 'down' }) {
  const path = direction === 'right'
    ? 'M2 12h18M14 6l6 6-6 6'
    : direction === 'left'
      ? 'M22 12H4M10 6l-6 6 6 6'
      : direction === 'up'
        ? 'M12 28V6M6 12l6-8 6 8'
        : 'M12 4v22M6 20l6 8 6-8'
  const horizontal = direction === 'right' || direction === 'left'
  return (
    <svg viewBox={horizontal ? '0 0 24 24' : '0 0 24 32'} className={`pitch-arrow text-gray-800 ${on ? 'on' : ''} ${horizontal ? 'h-5 w-8' : 'h-7 w-5'}`} aria-hidden>
      <path d={path} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function Diagram({ beat }: { beat: number }) {
  const family = node(1)
  const lucho = node(2)
  const policy = node(3)
  const tab = node(4)
  const cover = node(5)
  const roundup = node(6)
  const portfolio = node(7)

  return (
    <div className="w-full">
      <div className="flex flex-col gap-1 lg:hidden">
        <Box item={family} on={beat >= 1} />
        <div className="flex justify-center"><Arrow on={beat >= 2} direction="down" /></div>
        <Box item={lucho} on={beat >= 2} />
        <div className="flex justify-center"><Arrow on={beat >= 3} direction="down" /></div>
        <Box item={policy} on={beat >= 3} />
        <div className="flex justify-center"><Arrow on={beat >= 4} direction="down" /></div>
        <Box item={tab} on={beat >= 4} />
        <p className={`pitch-arrow text-center text-label-12 text-gray-900 ${beat >= 5 ? 'on' : ''}`}>Insures the tab</p>
        <div className="flex justify-center"><Arrow on={beat >= 5} direction="up" /></div>
        <Box item={cover} on={beat >= 5} />
        <div className="flex justify-center"><Arrow on={beat >= 6} direction="down" /></div>
        <Box item={roundup} on={beat >= 6} />
        <div className="flex justify-center"><Arrow on={beat >= 7} direction="down" /></div>
        <Box item={portfolio} on={beat >= 7} />
      </div>

      <div className="hidden w-full flex-col gap-4 lg:flex">
        <div className="grid grid-cols-[minmax(0,1fr)_28px_minmax(0,1fr)_28px_minmax(0,1fr)_28px_minmax(0,1.05fr)_32px_minmax(0,1.16fr)] items-center">
          <Box item={family} on={beat >= 1} />
          <div className="flex items-center justify-center"><Arrow on={beat >= 2} direction="right" /></div>
          <Box item={lucho} on={beat >= 2} />
          <div className="flex items-center justify-center"><Arrow on={beat >= 3} direction="right" /></div>
          <Box item={policy} on={beat >= 3} />
          <div className="flex items-center justify-center"><Arrow on={beat >= 4} direction="right" /></div>
          <Box item={tab} on={beat >= 4} />
          <div className="flex items-center justify-center"><Arrow on={beat >= 5} direction="left" /></div>
          <Box item={cover} on={beat >= 5} />
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_36px_minmax(0,1fr)] items-center">
          <Box item={roundup} on={beat >= 6} />
          <div className="flex items-center justify-center"><Arrow on={beat >= 7} direction="right" /></div>
          <Box item={portfolio} on={beat >= 7} />
        </div>
      </div>
    </div>
  )
}
