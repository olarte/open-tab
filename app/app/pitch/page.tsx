import type { Metadata } from 'next'
import { Deck } from './deck'

export const metadata: Metadata = {
  title: 'Open Tab — pitch',
  description: 'The Open Tab story for the ETHGlobal video, then the live demo and Hedera.',
}

export default function PitchPage() {
  return <Deck />
}
