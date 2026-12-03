'use client'

import Link from 'next/link'
import { useEnsAddress, useReadContract } from 'wagmi'
import { sepolia } from 'viem/chains'
import { config, explorerUrl, formatUsdc } from '@/lib/config'
import { LiveActivity } from '@/components/LiveActivity'
import {
  useHouseholdAgents,
  useInsuranceReserve,
  useLoan,
  usePoolBalance,
  useUsdcBalance,
} from '@/lib/hooks'
import { contracts } from '@/lib/contracts'

const namedAgents = [
  config.ens.agents.billy,
  config.ens.agents.diapers,
  config.ens.agents.dinner,
] as const

const householdActivity = config.demo.activity.slice(0, 2)

function short(address: string) {
  return `${address.slice(0, 6)}…${address.slice(-4)}`
}

function loanState(loan: {
  id: bigint
  principal: bigint
  insurancePremium: bigint
  repaid: boolean
  defaulted: boolean
}) {
  if (loan.id === 0n) return 'not on chain'
  if (loan.defaulted) return 'defaulted, covered'
  if (loan.repaid) return 'repaid'
  return 'open'
}

function LoanLine({ id }: { id: bigint }) {
  const { data, isLoading } = useLoan(id)
  if (isLoading || !data) return <p className="text-sm text-gray-500">Reading loan {id.toString()}…</p>
  return (
    <p className="text-sm text-gray-800">
      Loan {id.toString()}: {formatUsdc(data.principal)} · premium {formatUsdc(data.insurancePremium)} · {loanState(data)}
    </p>
  )
}

function AgentCard({ agent, ensName }: { agent: `0x${string}`; ensName?: string }) {
  const { data, isLoading } = useReadContract({
    address: contracts.policy.address,
    abi: contracts.policy.abi,
    functionName: 'getAgent',
    args: [agent],
    chainId: sepolia.id,
  })
  const resolved = useEnsAddress({
    name: ensName,
    chainId: sepolia.id,
    query: { enabled: Boolean(ensName) },
  })
  const matches = resolved.data && resolved.data.toLowerCase() === agent.toLowerCase()

  if (isLoading || !data) {
    return (
      <div className="bg-white rounded-lg shadow p-4">
        <p className="font-semibold text-gray-900">{ensName ?? short(agent)}</p>
        <p className="text-sm text-gray-500">Reading limits…</p>
      </div>
    )
  }

  const spent = data[4]
  const budget = data[3]
  return (
    <div className="bg-white rounded-lg shadow p-4 space-y-1">
      <div className="flex justify-between gap-3">
        <h3 className="font-semibold text-gray-900">{data[1]}</h3>
        <span className="text-xs text-gray-500">{data[6] ? 'active' : 'revoked'}</span>
      </div>
      <p className="text-xs text-indigo-700 break-all">
        {ensName ? (
          <a href={`https://sepolia.app.ens.domains/${ensName}`}>{ensName}</a>
        ) : (
          'No ENS name matched this agent'
        )}
      </p>
      {ensName && (
        <p className="text-xs text-gray-500">
          {resolved.isLoading ? 'Resolving…' : matches ? `Resolves to ${short(agent)}` : 'Name does not resolve to this agent'}
        </p>
      )}
      <p className="text-sm text-gray-600">{data[2]}</p>
      <p className="text-sm text-gray-900">
        Spent {formatUsdc(spent)} of {formatUsdc(budget)} this month
      </p>
      <p className="text-sm text-gray-900">Credit cap {formatUsdc(data[5])}</p>
    </div>
  )
}

export default function HouseholdPage() {
  const householdName = config.ens.household
  const { data: household, isLoading: resolvingHousehold } = useEnsAddress({
    name: householdName,
    chainId: sepolia.id,
  })
  const billy = useEnsAddress({ name: config.ens.agents.billy, chainId: sepolia.id })
  const diapers = useEnsAddress({ name: config.ens.agents.diapers, chainId: sepolia.id })
  const dinner = useEnsAddress({ name: config.ens.agents.dinner, chainId: sepolia.id })
  const { data: agents, isLoading: loadingAgents } = useHouseholdAgents(household ?? undefined)
  const { data: balance } = useUsdcBalance(household ?? undefined)
  const { data: pool } = usePoolBalance()
  const { data: reserve } = useInsuranceReserve()

  const ensByAddress = new Map<string, string>()
  const resolved = [
    [config.ens.agents.billy, billy.data],
    [config.ens.agents.diapers, diapers.data],
    [config.ens.agents.dinner, dinner.data],
  ] as const
  for (const [name, address] of resolved) {
    if (address) ensByAddress.set(address.toLowerCase(), name)
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="max-w-md mx-auto px-4 py-6 space-y-4">
        <div className="bg-white rounded-lg shadow p-4">
          <p className="text-xs font-semibold text-indigo-700">Household</p>
          <h1 className="text-2xl font-bold text-gray-900">
            <a href={`https://sepolia.app.ens.domains/${householdName}`}>{householdName}</a>
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            {resolvingHousehold
              ? 'Resolving…'
              : household
                ? <a className="break-all" href={explorerUrl(household)}>Resolves to {short(household)}</a>
                : 'This name does not resolve'}
          </p>
          <p className="text-sm text-gray-900 mt-3">
            USDC in the account: {balance !== undefined ? formatUsdc(balance) : 'reading…'}
          </p>
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-gray-700 px-1">Agents</h2>
          {loadingAgents && <p className="text-sm text-gray-500 px-1">Reading agents…</p>}
          {agents && agents.length > 0 && agents.map((agent) => (
            <AgentCard key={agent} agent={agent} ensName={ensByAddress.get(agent.toLowerCase())} />
          ))}
          {!loadingAgents && (!agents || agents.length === 0) && namedAgents.map((name) => (
            <div key={name} className="bg-white rounded-lg shadow p-4">
              <a className="font-semibold text-indigo-700 break-all" href={`https://sepolia.app.ens.domains/${name}`}>{name}</a>
              <p className="text-sm text-gray-500">Waiting for the household list.</p>
            </div>
          ))}
        </div>

        <div className="bg-white rounded-lg shadow p-4 space-y-2">
          <h2 className="text-sm font-semibold text-gray-700">Credit and cover</h2>
          <p className="text-sm text-gray-900">
            Pool {pool !== undefined ? formatUsdc(pool) : 'reading…'}
          </p>
          <p className="text-sm text-gray-900">
            Reserve {reserve ? formatUsdc(reserve[0]) : 'reading…'}
          </p>
          <LoanLine id={1n} />
          <LoanLine id={2n} />
          <Link href="/family/insurance" className="block text-sm text-indigo-700 pt-1">
            Open the insurance panel
          </Link>
        </div>

        <div className="space-y-3">
          <div className="flex justify-between items-baseline px-1">
            <h2 className="text-sm font-semibold text-gray-700">Recent activity</h2>
            <Link href="/family/activity" className="text-xs text-indigo-700">All executions</Link>
          </div>
          <LiveActivity items={householdActivity} />
        </div>

        <Link
          href="/family/chat"
          className="block w-full bg-indigo-600 text-white font-semibold py-3 px-4 rounded-lg text-center"
        >
          Talk to Billy
        </Link>
        <Link href="/" className="block text-center text-sm text-gray-500">← Home</Link>
      </div>
    </div>
  )
}
