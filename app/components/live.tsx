'use client'

import { useEffect, useState } from 'react'

export const LIVE_POLL_MS = 5_000

export function liveLabel(updatedAt: number, now: number): string {
  const seconds = Math.max(0, Math.floor((now - updatedAt) / 1000))
  return `live · updated ${seconds}s ago`
}

/** Poll immediately, then every `ms`, and stop while the tab is hidden. */
export function bindVisiblePoll(poll: () => void, ms: number): () => void {
  let timer = 0
  let stopped = false
  function start() {
    window.clearInterval(timer)
    if (stopped || document.visibilityState !== 'visible') return
    poll()
    timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      poll()
    }, ms)
  }
  function onVisibility() {
    if (document.visibilityState !== 'visible') {
      window.clearInterval(timer)
      timer = 0
      return
    }
    start()
  }
  document.addEventListener('visibilitychange', onVisibility)
  start()
  return () => {
    stopped = true
    window.clearInterval(timer)
    document.removeEventListener('visibilitychange', onVisibility)
  }
}

export function LiveMark({ at }: { at: number | null }) {
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => {
    if (at === null) return
    function tick() {
      if (document.visibilityState === 'visible') setNow(Date.now())
    }
    tick()
    const timer = window.setInterval(tick, 1_000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [at])
  if (at === null || now === null) return null
  return (
    <span className="inline-flex items-center gap-1.5 text-label-12 text-gray-900">
      <span className="inline-block h-1.5 w-1.5 rounded-full bg-green-700" aria-hidden />
      {liveLabel(at, now)}
    </span>
  )
}
