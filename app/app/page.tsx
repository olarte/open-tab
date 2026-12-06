import Link from 'next/link'
import { Card } from '@/components/ui'
import { config } from '@/lib/config'

const steps = [
  { href: '/family', label: 'CasaOlarte', note: 'The household and Lucho' },
  { href: '/family/chat', label: 'Talk to Lucho', note: 'He can check, buy, or get refused' },
  { href: '/merchant', label: 'A shop', note: 'Name and how it gets paid' },
  { href: '/family/insurance', label: 'The reserve', note: 'Premiums and what has been paid out' },
  { href: '/family/savings', label: 'Savings', note: 'Round-up, empty until the vault is deployed' },
  { href: '/hedera', label: 'Hedera', note: 'Smart DCA on SaucerSwap testnet' },
]

export default function Home() {
  return (
    <div className="space-y-6">
      <header>
        <p className="text-label-12 text-gray-900">Open Tab</p>
        <h1 className="text-heading-32 mt-1">
          A household agent that buys what a family needs, on rules they set, paid in USDC.
        </h1>
        <p className="text-copy-16 mt-3 text-gray-900">
          CasaOlarte has one agent, Lucho. He speaks with the family and spends only where the chain allows.
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <Link href="/pitch" className="flex min-h-16 items-center justify-center rounded-xl bg-gray-1000 px-4 text-center text-heading-20 text-background">
            Watch the pitch
          </Link>
          <Link href="/try" className="flex min-h-16 items-center justify-center rounded-xl border-2 border-gray-1000 px-4 text-center text-heading-20">
            Try Lucho
          </Link>
        </div>
      </header>
      <Card className="divide-y divide-gray-400">
        {steps.map((step) => (
          <Link key={step.href} href={step.href} className="block min-h-11 px-4 py-3 hover:bg-gray-100">
            <span className="block text-label-16">{step.label}</span>
            <span className="block text-copy-14 text-gray-900">{step.note}</span>
          </Link>
        ))}
      </Card>
      <p className="text-center">
        <a className="text-label-14 text-blue-900 break-all" href={`https://sepolia.app.ens.domains/${config.ens.household}`}>
          {config.ens.household}
        </a>
      </p>
    </div>
  )
}
