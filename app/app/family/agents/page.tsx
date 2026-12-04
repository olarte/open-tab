import Link from 'next/link'
import { config } from '@/lib/config'

export default function AgentsPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="max-w-md mx-auto px-4 py-6 space-y-4">
        <div className="bg-white rounded-lg shadow p-4 space-y-2">
          <h1 className="text-2xl font-bold text-gray-900">One agent</h1>
          <p className="text-sm text-gray-700">
            CasaOlarte has a single agent, Lucho. His name is {config.ens.agent}. The household owner registers him. The app does not create more agents.
          </p>
          <Link href="/family/chat" className="block text-sm text-indigo-700">Talk to Lucho</Link>
        </div>
        <Link href="/family" className="block text-center text-sm text-gray-500">← Household</Link>
      </div>
    </div>
  )
}
