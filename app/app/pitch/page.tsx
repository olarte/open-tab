import type { Metadata } from 'next'
import { Deck } from './deck'

export const metadata: Metadata = {
  title: 'Open Tab — pitch',
  description: 'The Open Tab story, then the live Sepolia demo.',
}

export default function PitchPage() {
  return <Deck />
}
