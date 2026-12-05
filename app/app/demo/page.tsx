import type { Metadata } from 'next'
import { DemoScreen } from './screen'

export const metadata: Metadata = {
  title: 'Open Tab — live demo',
  description: 'Lucho’s Sepolia purchases, on chain, next to the store.',
}

export default function DemoPage() {
  return <DemoScreen />
}
