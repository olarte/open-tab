'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import { poolCaption, poolFair, poolFamilies, poolFlows, poolStore } from '@/lib/pitch/pool'

type Point = { x: number; y: number }
type Drawn = { key: string; line: string; head: string; label: string; labelAt: Point }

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

function flowArrow(fromBox: DOMRect, toBox: DOMRect, origin: DOMRect, label: string, key: string): Drawn | null {
  const fromCenter = {
    x: fromBox.left - origin.left + fromBox.width / 2,
    y: fromBox.top - origin.top + fromBox.height / 2,
  }
  const toCenter = {
    x: toBox.left - origin.left + toBox.width / 2,
    y: toBox.top - origin.top + toBox.height / 2,
  }
  const start = borderPoint(fromBox, origin, toCenter, 16)
  const tip = borderPoint(toBox, origin, fromCenter, 18)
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
  const bulge = Math.min(42, Math.max(18, chord * 0.18))
  const control = { x: mid.x + nx * sign * bulge, y: mid.y + ny * sign * bulge }
  const end = pull(control, tip, 12)
  const labelAt = {
    x: 0.25 * start.x + 0.5 * control.x + 0.25 * end.x,
    y: 0.25 * start.y + 0.5 * control.y + 0.25 * end.y,
  }
  return {
    key,
    line: `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} Q ${control.x.toFixed(1)} ${control.y.toFixed(1)} ${end.x.toFixed(1)} ${end.y.toFixed(1)}`,
    head: headPath(tip, control, 13),
    label,
    labelAt,
  }
}

function Card({ emoji, name, role, detail }: { emoji: string; name: string; role: string; detail: string }) {
  return (
    <article className="pitch-node on relative z-10 w-full rounded-2xl border border-gray-400 bg-background px-4 py-3 shadow-material">
      <h2 className="text-[20px] font-semibold leading-tight tracking-[-0.02em]">
        <span aria-hidden>{emoji} </span>
        {name}
      </h2>
      <p className="mt-1 text-[17px] font-medium leading-snug">{role}</p>
      <p className="text-[16px] leading-snug text-gray-900">{detail}</p>
    </article>
  )
}

export function ProtocolDiagram() {
  const frame = useRef<HTMLDivElement>(null)
  const [arrows, setArrows] = useState<Drawn[]>([])

  useLayoutEffect(() => {
    function measure() {
      const root = frame.current
      if (!root) return
      const origin = root.getBoundingClientRect()
      const boxOf = (id: string) => root.querySelector(`[data-pool="${id}"]`)?.getBoundingClientRect() ?? null
      const next: Drawn[] = []
      for (const flow of poolFlows) {
        const from = boxOf(flow.from)
        const to = boxOf(flow.to)
        if (!from || !to) continue
        const drawn = flowArrow(from, to, origin, flow.label, `${flow.from}-${flow.to}`)
        if (drawn) next.push(drawn)
      }
      setArrows(next)
    }
    const root = frame.current
    if (!root) return
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(root)
    return () => observer.disconnect()
  }, [])

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto px-6 py-4 pb-24 md:px-10 md:py-4">
      <h1 className="text-[clamp(32px,3vw,52px)] font-semibold leading-none tracking-[-0.03em]">
        Families insure each other and earn from it
      </h1>
      <div className="mt-3 hidden md:block">
        <div ref={frame} className="relative mx-auto h-[min(560px,calc(100dvh-18rem))] w-full max-w-[1500px]">
          <svg className="pointer-events-none absolute inset-0 h-full w-full text-gray-1000" aria-hidden>
            {arrows.map((arrow) => (
              <g key={arrow.key} className="pitch-arrow on">
                <path className="pitch-arrow-line" d={arrow.line} pathLength={1} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                <path d={arrow.head} fill="currentColor" />
              </g>
            ))}
          </svg>
          {arrows.map((arrow) => (
            <p
              key={`${arrow.key}-label`}
              className="absolute z-20 -translate-x-1/2 -translate-y-1/2 rounded-full border border-gray-400 bg-background px-3 py-1 text-[15px] font-semibold"
              style={{ left: arrow.labelAt.x, top: arrow.labelAt.y }}
            >
              {arrow.label}
            </p>
          ))}
          {poolFamilies.map((family) => (
            <div
              key={family.id}
              data-pool={family.id}
              className="absolute w-[min(280px,24%)]"
              style={{ left: family.place.left, top: family.place.top, transform: 'translate(-50%, -50%)' }}
            >
              <Card emoji={family.emoji} name={family.name} role={family.role} detail={family.detail} />
            </div>
          ))}
          <div
            data-pool="pool"
            className="absolute top-1/2 left-1/2 w-[min(240px,20%)] -translate-x-1/2 -translate-y-1/2"
          >
            <article className="pitch-node on rounded-2xl border border-gray-400 bg-background px-4 py-4 text-center shadow-material">
              <p className="text-[42px] leading-none" aria-hidden>🫙</p>
              <h2 className="mt-2 text-[20px] font-semibold leading-tight tracking-[-0.02em]">Community pool</h2>
              <p className="mt-1 text-[16px] leading-snug text-gray-900">No company in between.</p>
            </article>
          </div>
          <div
            data-pool={poolStore.id}
            className="absolute w-[min(280px,24%)]"
            style={{ left: poolStore.place.left, top: poolStore.place.top, transform: 'translate(-50%, -50%)' }}
          >
            <Card emoji={poolStore.emoji} name={poolStore.name} role={poolStore.role} detail={poolStore.detail} />
          </div>
        </div>
      </div>
      <div className="mt-4 flex flex-col gap-2 md:hidden">
        {poolFamilies.map((family) => (
          <Card key={family.id} emoji={family.emoji} name={family.name} role={family.role} detail={family.detail} />
        ))}
        <article className="rounded-2xl border border-gray-400 bg-background px-4 py-4 text-center shadow-material">
          <p className="text-[42px] leading-none" aria-hidden>🫙</p>
          <h2 className="mt-2 text-[20px] font-semibold">Community pool</h2>
          <p className="mt-1 text-[16px] text-gray-900">No company in between.</p>
        </article>
        <Card emoji={poolStore.emoji} name={poolStore.name} role={poolStore.role} detail={poolStore.detail} />
      </div>
      <ul className="mt-3 flex flex-wrap justify-center gap-2">
        {poolFair.map((item) => (
          <li key={item.text} className="rounded-full border border-gray-400 bg-background px-4 py-2 text-[17px] font-semibold">
            <span aria-hidden>{item.emoji} </span>
            {item.text}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-center text-[clamp(16px,1.4vw,22px)] font-medium leading-snug">{poolCaption}</p>
    </div>
  )
}
