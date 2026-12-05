export const SLIDE_COUNT = 4
export const DIAGRAM_BEATS = 7

export type SlideNumber = 1 | 2 | 3 | 4
export type PitchInput = 'next' | 'back' | SlideNumber
export type PitchState = { slide: SlideNumber; beat: number }

export function slideFromHash(hash: string): SlideNumber | null {
  const match = /^#([1-4])$/.exec(hash.trim())
  if (!match) return null
  return Number(match[1]) as SlideNumber
}

export function inputFromKey(key: string): PitchInput | null {
  if (key === 'ArrowRight' || key === ' ' || key === 'Spacebar') return 'next'
  if (key === 'ArrowLeft') return 'back'
  if (key === '1' || key === '2' || key === '3' || key === '4') return Number(key) as SlideNumber
  return null
}

export function advancePitch(state: PitchState, input: PitchInput): PitchState {
  if (input === 'next') {
    if (state.slide === 3 && state.beat < DIAGRAM_BEATS) return { slide: 3, beat: state.beat + 1 }
    if (state.slide >= SLIDE_COUNT) return state
    return { slide: (state.slide + 1) as SlideNumber, beat: 0 }
  }
  if (input === 'back') {
    if (state.slide === 3 && state.beat > 0) return { slide: 3, beat: state.beat - 1 }
    if (state.slide <= 1) return state
    const slide = (state.slide - 1) as SlideNumber
    return { slide, beat: slide === 3 ? DIAGRAM_BEATS : 0 }
  }
  if (input === state.slide) return state
  return { slide: input, beat: 0 }
}
