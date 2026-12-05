import Link from 'next/link'
import { Card } from '@/components/ui'
import { config } from '@/lib/config'

export default function AgentsPage() {
  return (
    <div className="space-y-4">
      <Card className="space-y-2 p-4">
        <p className="text-label-12 text-gray-900">Policy</p>
        <h1 className="text-heading-24">One agent</h1>
        <p className="text-copy-14 text-gray-900">
          CasaOlarte has a single agent, Lucho. His name is {config.ens.agent}. The household owner registers him. The app does not create more agents.
        </p>
        <Link href="/family/chat" className="inline-flex min-h-11 items-center text-label-14 text-blue-900">Talk to Lucho</Link>
      </Card>
      <Link href="/family" className="inline-flex min-h-11 items-center text-label-14 text-gray-900">Household</Link>
    </div>
  )
}
