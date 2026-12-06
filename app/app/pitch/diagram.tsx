'use client'

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { type DiagramNode } from '@/lib/pitch/diagram'

function Node({ item, on }: { item: DiagramNode; on: boolean }) {
  return (
    <article
      aria-hidden={!on}
      className={`pitch-node relative z-10 w-full rounded-2xl border bg-background px-3 py-2.5 shadow-material ${on ? 'on border-gray-400' : 'border-transparent shadow-none'}`}
    >
      <p className="text-label-12 text-gray-900">{item.beat}. {item.kicker}</p>
      <h2 className="text-[15px] font-semibold leading-tight tracking-[-0.02em] md:text-[17px]">{item.title}</h2>
      <p className="mt-1 text-copy-13 text-gray-900">{item.detail}</p>
    </article>
  )
}

function place(index: number, count: number): { left: string; top: string } {
  const radiusX = count <= 4 ? 34 : 38
  const radiusY = count <= 4 ? 36 : 36
  const angle = (-90 + index * (360 / count)) * (Math.PI / 180)
  return {
    left: `${50 + radiusX * Math.cos(angle)}%`,
    top: `${50 + radiusY * Math.sin(angle)}%`,
  }
}

/** Clockwise around the pool: left-top, right-top, right-bottom, left-bottom. */
function placeSides(index: number): { left: string; top: string } {
  const spots = [
    { left: '24%', top: '34%' },
    { left: '76%', top: '34%' },
    { left: '76%', top: '74%' },
    { left: '24%', top: '74%' },
  ]
  return spots[index] ?? spots[0]
}

type Point = { x: number; y: number }
type ArrowPath = { key: string; line: string; head: string; on: boolean }

function borderPoint(box: DOMRect, origin: DOMRect, toward: Point, pad: number): Point {
  const cx = box.left - origin.left + box.width / 2
  const cy = box.top - origin.top + box.height / 2
  const dx = toward.x - cx
  const dy = toward.y - cy
  const hw = box.width / 2
  const hh = box.height / 2
  const tx = Math.abs(dx) < 0.01 ? Infinity : hw / Math.abs(dx)
  const ty = Math.abs(dy) < 0.01 ? Infinity : hh / Math.abs(dy)
  const dist = Math.hypot(dx, dy) || 1
  const t = Math.min(tx, ty) + pad / dist
  return { x: cx + dx * t, y: cy + dy * t }
}

function pull(from: Point, tip: Point, distance: number): Point {
  const dx = tip.x - from.x
  const dy = tip.y - from.y
  const len = Math.hypot(dx, dy) || 1
  return { x: tip.x - (dx / len) * distance, y: tip.y - (dy / len) * distance }
}

function headPath(tip: Point, from: Point, size: number): string {
  const dx = tip.x - from.x
  const dy = tip.y - from.y
  const len = Math.hypot(dx, dy) || 1
  const ux = dx / len
  const uy = dy / len
  const base = { x: tip.x - ux * size, y: tip.y - uy * size }
  const wing = size * 0.48
  return `M ${tip.x.toFixed(1)} ${tip.y.toFixed(1)} L ${(base.x + -uy * wing).toFixed(1)} ${(base.y + ux * wing).toFixed(1)} L ${(base.x - -uy * wing).toFixed(1)} ${(base.y - ux * wing).toFixed(1)} Z`
}

function loopArrow(fromBox: DOMRect, toBox: DOMRect, origin: DOMRect): { line: string; head: string } | null {
  const fromCenter = {
    x: fromBox.left - origin.left + fromBox.width / 2,
    y: fromBox.top - origin.top + fromBox.height / 2,
  }
  const toCenter = {
    x: toBox.left - origin.left + toBox.width / 2,
    y: toBox.top - origin.top + toBox.height / 2,
  }
  const start = borderPoint(fromBox, origin, toCenter, 14)
  const tip = borderPoint(toBox, origin, fromCenter, 16)
  const chord = Math.hypot(tip.x - start.x, tip.y - start.y)
  if (chord < 8) return null
  const mid = { x: (start.x + tip.x) / 2, y: (start.y + tip.y) / 2 }
  const dx = tip.x - start.x
  const dy = tip.y - start.y
  const len = Math.hypot(dx, dy) || 1
  const nx = -dy / len
  const ny = dx / len
  const away = nx * (mid.x - origin.width / 2) + ny * (mid.y - origin.height / 2)
  const sign = away >= 0 ? 1 : -1
  const bulge = Math.min(34, Math.max(16, chord * 0.28))
  const control = { x: mid.x + nx * sign * bulge, y: mid.y + ny * sign * bulge }
  const end = pull(control, tip, 11)
  return {
    line: `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} Q ${control.x.toFixed(1)} ${control.y.toFixed(1)} ${end.x.toFixed(1)} ${end.y.toFixed(1)}`,
    head: headPath(tip, control, 12),
  }
}

const TAB_FRAME = 'relative mx-auto hidden h-[min(540px,calc(100dvh-8.5rem))] w-full max-w-[920px] md:block'

export function Diagram({
  nodes,
  frameClassName = TAB_FRAME,
  layout = 'ring',
  center,
  sideLabels,
}: {
  nodes: DiagramNode[]
  frameClassName?: string
  layout?: 'ring' | 'sides'
  center?: ReactNode
  sideLabels?: readonly [string, string]
}) {
  const frame = useRef<HTMLDivElement>(null)
  const [arrows, setArrows] = useState<ArrowPath[]>([])
  const cardClass = layout === 'sides' ? 'absolute w-[min(250px,30%)]' : nodes.length <= 4 ? 'absolute w-[min(220px,40%)]' : 'absolute w-[min(230px,26%)]'

  useLayoutEffect(() => {
    function measure() {
      const root = frame.current
      if (!root) return
      const cards = [...root.querySelectorAll('article')]
      if (cards.length !== nodes.length) return
      const origin = root.getBoundingClientRect()
      const boxes = cards.map((card) => card.getBoundingClientRect())
      const next: ArrowPath[] = []
      for (let index = 0; index < boxes.length; index += 1) {
        const to = (index + 1) % boxes.length
        const drawn = loopArrow(boxes[index], boxes[to], origin)
        if (!drawn) continue
        next.push({
          key: `${index}-${to}`,
          line: drawn.line,
          head: drawn.head,
          on: true,
        })
      }
      setArrows(next)
    }
    const root = frame.current
    if (!root) return
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(root)
    return () => observer.disconnect()
  }, [nodes])

  return (
    <div className="w-full">
      <div ref={frame} className={frameClassName}>
        <svg className="pointer-events-none absolute inset-0 h-full w-full text-gray-1000" aria-hidden>
          {arrows.map((arrow) => (
            <g key={arrow.key} className={`pitch-arrow ${arrow.on ? 'on' : ''}`}>
              <path className="pitch-arrow-line" d={arrow.line} pathLength={1} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
              <path d={arrow.head} fill="currentColor" />
            </g>
          ))}
        </svg>
        {layout === 'sides' && sideLabels ? (
          <>
            <p className="absolute top-[7%] left-[24%] z-10 -translate-x-1/2 text-center text-[15px] font-semibold tracking-[-0.02em]">{sideLabels[0]}</p>
            <p className="absolute top-[7%] left-[76%] z-10 -translate-x-1/2 text-center text-[15px] font-semibold tracking-[-0.02em]">{sideLabels[1]}</p>
          </>
        ) : null}
        {center ? (
          <div className="absolute top-1/2 left-1/2 z-10 -translate-x-1/2 -translate-y-1/2">{center}</div>
        ) : null}
        {nodes.map((item, index) => {
          const spot = layout === 'sides' ? placeSides(index) : place(index, nodes.length)
          return (
            <div
              key={item.beat}
              className={cardClass}
              style={{ left: spot.left, top: spot.top, transform: 'translate(-50%, -50%)' }}
            >
              <Node item={item} on />
            </div>
          )
        })}
      </div>
      <div className="flex flex-col gap-2 md:hidden">
        {layout === 'sides' && sideLabels ? (
          <>
            <p className="text-center text-[15px] font-semibold">{sideLabels[0]}</p>
            {nodes.filter((item) => item.beat === 1 || item.beat === 4).map((item) => (
              <Node key={item.beat} item={item} on />
            ))}
            {center}
            <p className="mt-2 text-center text-[15px] font-semibold">{sideLabels[1]}</p>
            {nodes.filter((item) => item.beat === 2 || item.beat === 3).map((item) => (
              <Node key={item.beat} item={item} on />
            ))}
          </>
        ) : nodes.map((item) => (
          <Node key={item.beat} item={item} on />
        ))}
        <p className="text-center text-label-14 text-gray-900">Back to the start.</p>
      </div>
    </div>
  )
}
