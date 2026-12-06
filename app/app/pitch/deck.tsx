'use client'

import { useEffect, useRef, useState } from 'react'
import { DemoScreen } from '@/app/demo/screen'
import { advancePitch, inputFromKey, slideFromHash, SLIDE_COUNT, type PitchState, type SlideNumber } from '@/lib/pitch/nav'
import { HederaSlide } from './hedera-slide'
import { Notes } from './notes'
import { CloseSlide, FiadoSlide, FronteSlide, InsureSlide, LuchoSlide, MerchantSlide, TabSlide, TitleSlide } from './slides'

const motion = `
@keyframes pitch-in { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
.pitch-in { animation: pitch-in 480ms cubic-bezier(.16,.84,.32,1) both; }
.pitch-arrive { animation: pitch-in 480ms cubic-bezier(.16,.84,.32,1) both; }
.pitch-node { opacity: 0; transform: translateY(8px); }
.pitch-node.on { opacity: 1; transform: none; transition: opacity 420ms cubic-bezier(.16,.84,.32,1), transform 420ms cubic-bezier(.16,.84,.32,1); }
@keyframes pitch-fade { from { opacity: 0; } to { opacity: 1; } }
.pitch-fade { animation: pitch-fade 280ms ease-out both; opacity: 1; filter: none; backdrop-filter: none; transform: none; }
.pitch-arrow { opacity: 0; }
.pitch-arrow.on { opacity: 1; transition: opacity 280ms ease; }
.pitch-arrow.on .pitch-arrow-line { stroke-dasharray: 1; stroke-dashoffset: 1; animation: pitch-draw 460ms cubic-bezier(.16,.84,.32,1) forwards; }
@keyframes pitch-draw { to { stroke-dashoffset: 0; } }
.pitch-protocol { opacity: 1; filter: none; backdrop-filter: none; transform: none; }
@media (prefers-reduced-motion: reduce) {
  .pitch-in, .pitch-arrive, .pitch-fade { animation: none; opacity: 1; }
  .pitch-node, .pitch-node.on, .pitch-arrow, .pitch-arrow.on { transition: none; }
  .pitch-arrow.on .pitch-arrow-line { animation: none; stroke-dashoffset: 0; }
  .pitch-protocol { opacity: 1; filter: none; transform: none; }
}
`

const slides = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const

export function Deck() {
  const [ready, setReady] = useState(false)
  const [notes, setNotes] = useState(false)
  const [state, setState] = useState<PitchState>({ slide: 1, beat: 0 })
  const origin = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const slide = slideFromHash(window.location.hash) ?? 1
      const params = new URLSearchParams(window.location.search)
      setNotes(params.get('notes') === '1')
      setState({ slide, beat: 0 })
      setReady(true)
    })
    return () => window.cancelAnimationFrame(frame)
  }, [])

  useEffect(() => {
    if (!ready) return
    const next = `#${state.slide}`
    if (window.location.hash === next) return
    const url = `${window.location.pathname}${window.location.search}${next}`
    window.history.replaceState(null, '', url)
  }, [ready, state.slide])

  useEffect(() => {
    function onHash() {
      const slide = slideFromHash(window.location.hash)
      if (!slide) return
      setState((current) => (current.slide === slide ? current : { slide, beat: 0 }))
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target
      if (target instanceof HTMLElement) {
        const tag = target.tagName
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) return
        if ((event.key === ' ' || event.key === 'Enter') && target.closest('a, button')) return
      }
      if (target instanceof HTMLElement && target.closest('[data-pitch-control]')) return
      if (event.key === 'n' || event.key === 'N') {
        event.preventDefault()
        setNotes((open) => !open)
        return
      }
      const input = inputFromKey(event.key)
      if (!input) return
      event.preventDefault()
      setState((current) => advancePitch(current, input))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  function go(input: Parameters<typeof advancePitch>[1]) {
    setState((current) => advancePitch(current, input))
  }

  const slide = ready ? state.slide : 1
  const beat = ready ? state.beat : 0
  const demo = slide === 8

  return (
    <div
      className={`relative flex min-h-0 flex-1 flex-col bg-background-200 text-gray-1000 ${demo ? '' : 'cursor-pointer select-none'}`}
      data-slide={slide}
      data-beat={beat}
      data-notes={notes ? 'open' : 'closed'}
      onPointerDown={(event) => {
        const blocked = event.target instanceof Element && event.target.closest('[data-pitch-control], input, textarea, select, a, button')
        origin.current = blocked ? null : { x: event.clientX, y: event.clientY }
      }}
      onPointerUp={(event) => {
        const start = origin.current
        if (!start) return
        const dx = event.clientX - start.x
        const dy = event.clientY - start.y
        if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy)) return
        go(dx < 0 ? 'next' : 'back')
      }}
      onClick={(event) => {
        if (demo) return
        const start = origin.current
        if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8) return
        if (event.target instanceof Element && event.target.closest('a, button, input, aside, [data-pitch-control]')) return
        go('next')
      }}
    >
      <style>{motion}</style>
      <p className="sr-only" aria-live="polite">Slide {slide} of {SLIDE_COUNT}</p>
      <div className="flex h-12 shrink-0 items-center justify-end px-3">
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation()
            go(demo ? 1 : 8)
          }}
          className="inline-flex min-h-11 items-center rounded-full bg-gray-1000 px-4 text-label-14 text-background"
        >
          {demo ? 'Jump to 1st Page' : 'Jump to Demo'}
        </button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col">
        {demo ? <DemoScreen focus="agent" /> : (
          <div key={slide === 7 ? 'insure' : `${slide}-${beat === 0 ? 'open' : 'built'}`} className={`${slide === 7 ? 'pitch-fade' : 'pitch-in'} flex min-h-0 flex-1 flex-col`}>
            {slide === 1 ? <TitleSlide /> : null}
            {slide === 2 ? <FiadoSlide /> : null}
            {slide === 3 ? <FronteSlide /> : null}
            {slide === 4 ? <LuchoSlide /> : null}
            {slide === 5 ? <MerchantSlide /> : null}
            {slide === 6 ? <TabSlide beat={beat} /> : null}
            {slide === 7 ? <InsureSlide beat={beat} /> : null}
            {slide === 9 ? <HederaSlide /> : null}
            {slide === 10 ? <CloseSlide /> : null}
          </div>
        )}
      </div>
      <Notes slide={slide as SlideNumber} open={notes} corner={demo} onClose={() => setNotes(false)} />
      <nav className="pointer-events-none absolute inset-x-0 bottom-2 z-40 flex items-center justify-between px-3" aria-label="Slides">
        <button
          type="button"
          aria-label="Previous slide"
          onClick={(event) => {
            event.stopPropagation()
            go('back')
          }}
          className="pointer-events-auto flex h-12 w-12 items-center justify-center rounded-full border border-gray-400 bg-background text-[28px] leading-none text-gray-1000 shadow-material"
        >
          ‹
        </button>
        <div className="pointer-events-auto flex items-center rounded-full border border-gray-400 bg-background/90 px-1 shadow-material">
          {slides.map((number) => (
            <button
              key={number}
              type="button"
              aria-label={`Slide ${number}`}
              aria-current={number === slide ? 'true' : undefined}
              onClick={(event) => {
                event.stopPropagation()
                go(number)
              }}
              className="flex h-11 w-7 items-center justify-center sm:w-8"
            >
              <span className={`h-1.5 rounded-full ${number === slide ? 'w-5 bg-gray-1000' : 'w-1.5 bg-gray-500'}`} />
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-label="Next slide"
          onClick={(event) => {
            event.stopPropagation()
            go('next')
          }}
          className="pointer-events-auto flex h-12 w-12 items-center justify-center rounded-full border border-gray-400 bg-background text-[28px] leading-none text-gray-1000 shadow-material"
        >
          ›
        </button>
      </nav>
    </div>
  )
}
