import type { Metadata } from 'next'
import { Deck } from './pitch/deck'

export const metadata: Metadata = {
  title: 'Open Tab — pitch',
  description: 'The Open Tab story, then the live demo.',
}

export default function Home() {
  return <Deck />
}
