import Link from 'next/link'
import { config } from '@/lib/config'

const steps = [
  { href: '/family', label: 'CasaOlarte', note: 'The household and Lucho' },
  { href: '/family/chat', label: 'Talk to Lucho', note: 'He can check, buy, or get refused' },
  { href: '/merchant', label: 'A shop', note: 'Name and how it gets paid' },
  { href: '/family/insurance', label: 'The reserve', note: 'Premiums and what has been paid out' },
  { href: '/family/savings', label: 'Savings', note: 'Round-up, empty until the vault is deployed' },
]

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="max-w-md w-full space-y-6">
        <div>
          <p className="text-sm font-semibold text-indigo-700">Open Tab</p>
          <h1 className="text-3xl font-bold text-gray-900 mt-1 leading-tight">
            A household agent that buys what a family needs, on rules they set, paid in USDC.
          </h1>
          <p className="text-sm text-gray-600 mt-3">
            CasaOlarte has one agent, Lucho. He speaks with the family and spends only where the chain allows.
          </p>
        </div>

        <div className="bg-white rounded-lg shadow-xl p-4 space-y-3">
          {steps.map((step) => (
            <Link
              key={step.href}
              href={step.href}
              className="block rounded-lg border border-gray-200 px-4 py-3 hover:border-indigo-400"
            >
              <span className="block font-semibold text-gray-900">{step.label}</span>
              <span className="block text-sm text-gray-500">{step.note}</span>
            </Link>
          ))}
        </div>

        <p className="text-sm text-gray-500 text-center break-all py-2">
          <a className="text-indigo-700" href={`https://sepolia.app.ens.domains/${config.ens.household}`}>
            {config.ens.household}
          </a>
        </p>
      </div>
    </div>
  )
}
