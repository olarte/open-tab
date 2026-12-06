export const SLIDE_COUNT = 10
export const DIAGRAM_SLIDE = 6
export const DIAGRAM_BEATS = 6
export const INSURE_SLIDE = 7
export const INSURE_BEATS = 3

export type SlideNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10
export type PitchInput = 'next' | 'back' | SlideNumber
export type PitchState = { slide: SlideNumber; beat: number }

export function slideFromHash(hash: string): SlideNumber | null {
  const match = /^#(10|[1-9])$/.exec(hash.trim())
  if (!match) return null
  return Number(match[1]) as SlideNumber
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
    if (state.slide === DIAGRAM_SLIDE && state.beat < DIAGRAM_BEATS) {
      return { slide: DIAGRAM_SLIDE, beat: state.beat + 1 }
    }
    if (state.slide === INSURE_SLIDE && state.beat < INSURE_BEATS) {
      return { slide: INSURE_SLIDE, beat: state.beat + 1 }
    }
    if (state.slide >= SLIDE_COUNT) return state
    return { slide: (state.slide + 1) as SlideNumber, beat: 0 }
  }
  if (input === 'back') {
    if (state.slide === DIAGRAM_SLIDE && state.beat > 0) {
      return { slide: DIAGRAM_SLIDE, beat: state.beat - 1 }
    }
    if (state.slide === INSURE_SLIDE && state.beat > 0) {
      return { slide: INSURE_SLIDE, beat: state.beat - 1 }
    }
    if (state.slide <= 1) return state
    const slide = (state.slide - 1) as SlideNumber
    const beat = slide === DIAGRAM_SLIDE ? DIAGRAM_BEATS : slide === INSURE_SLIDE ? INSURE_BEATS : 0
    return { slide, beat }
  }
  if (input === state.slide) return state
  return { slide: input, beat: 0 }
}
