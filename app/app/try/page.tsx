import type { Metadata } from 'next'
import { FamilyGroupChat } from '@/components/family-group-chat'

export const metadata: Metadata = {
  title: 'Try Lucho',
  description: 'Talk to Lucho in the Olarte family group. Testnet only.',
}

export default function TryPage() {
  return <FamilyGroupChat variant="page" />
}
