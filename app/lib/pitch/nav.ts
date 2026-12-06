export const SLIDE_COUNT = 10
export const DIAGRAM_SLIDE = 6
export const DIAGRAM_BEATS = 6
export const INSURE_SLIDE = 7

export type SlideNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10
export type PitchInput = 'next' | 'back' | SlideNumber
export type PitchState = { slide: SlideNumber }

export function slideFromHash(hash: string): SlideNumber | null {
  const match = /^#(10|[1-9])$/.exec(hash.trim())
  if (!match) return null
  return Number(match[1]) as SlideNumber
}

const TYPING_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT'])

/** True when a pitch shortcut must not run because the user is typing. */
export function typingBlocksPitchKeys(node: { tagName?: string; isContentEditable?: boolean } | null | undefined): boolean {
  if (!node) return false
  if (node.isContentEditable) return true
  const tag = node.tagName?.toUpperCase()
  return Boolean(tag && TYPING_TAGS.has(tag))
}

export function inputFromKey(key: string): PitchInput | null {
  if (key === 'ArrowRight' || key === ' ' || key === 'Spacebar') return 'next'
  if (key === 'ArrowLeft') return 'back'
  if (key === '0') return 10
  if (/^[1-9]$/.test(key)) return Number(key) as SlideNumber
  return null
}

export function advancePitch(state: PitchState, input: PitchInput): PitchState {
  if (input === 'next') {
    if (state.slide >= SLIDE_COUNT) return state
    return { slide: (state.slide + 1) as SlideNumber }
  }
  if (input === 'back') {
    if (state.slide <= 1) return state
    return { slide: (state.slide - 1) as SlideNumber }
  }
  if (input === state.slide) return state
  return { slide: input }
}
