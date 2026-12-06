'use client'

import { useEffect, useState } from 'react'
import { pitchNotes } from '@/lib/pitch/script'
import type { SlideNumber } from '@/lib/pitch/nav'

export function Notes({
  slide,
  open,
  corner,
  onClose,
}: {
  slide: SlideNumber
  open: boolean
  corner: boolean
  onClose: () => void
}) {
  const [inset, setInset] = useState(380)
  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get('inset')
    if (raw && /^\d+$/.test(raw)) setInset(Math.min(800, Number(raw)))
  }, [])
  if (!open) return null
  const note = pitchNotes.find((item) => item.slide === slide)
  if (!note) return null
  return (
    <aside
      className={corner
        ? 'absolute z-50 w-[min(300px,calc(100%-1.5rem))]'
        : 'absolute inset-x-3 bottom-12 z-50 mx-auto max-w-3xl'}
      style={corner ? { left: inset + 16, bottom: 72 } : undefined}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
    >
      <div className="rounded-lg border border-gray-400 bg-background/95 p-3 shadow-material">
        <div className="flex items-start justify-between gap-3">
          <p className="text-label-12 text-gray-900">{note.time} · {note.title}</p>
          <button type="button" className="text-label-12 text-gray-900" onClick={onClose}>Hide</button>
        </div>
        <p className={`mt-1 text-copy-13 text-gray-1000 ${corner ? 'max-h-28 overflow-y-auto' : ''}`}>{note.script}</p>
      </div>
    </aside>
  )
}
