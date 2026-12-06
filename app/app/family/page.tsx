'use client'

import Link from 'next/link'
import { useEnsAddress, useReadContract } from 'wagmi'
import { sepolia } from 'viem/chains'
import { zeroAddress } from 'viem'
import { Badge, Card, Entity, StatusDot } from '@/components/ui'
import { config, explorerUrl, formatUsdc } from '@/lib/config'
import { contracts } from '@/lib/contracts'
import { useActiveLoan, useAgentPool, useInsuranceReserve, usePoolBalance, useUsdcBalance } from '@/lib/hooks'

function short(address: string) {
  return `${address.slice(0, 6)}…${address.slice(-4)}`
}

export default function HouseholdPage() {
  const householdName = config.ens.household
  const agentName = config.ens.agent
  const { data: household, isLoading: resolvingHousehold } = useEnsAddress({
    name: householdName,
    chainId: sepolia.id,
  })
  const { data: resolvedAgent, isLoading: resolvingAgent } = useEnsAddress({
    name: agentName,
    chainId: sepolia.id,
  })
  const published = config.lucho !== zeroAddress ? config.lucho : undefined
  const agentAddress = published ?? resolvedAgent ?? undefined
  const { data: agent } = useReadContract({
    address: contracts.policy.address,
    abi: contracts.policy.abi,
    functionName: 'getAgent',
    args: agentAddress ? [agentAddress] : undefined,
    chainId: sepolia.id,
    query: { enabled: Boolean(agentAddress) },
  })
  const { data: balance } = useUsdcBalance(household ?? undefined)
  const { data: pool } = usePoolBalance()
  const { data: reserve } = useInsuranceReserve()
  const agentCoverSet = config.contracts.agentCover !== zeroAddress
  const { data: agentPool } = useAgentPool()
  const { data: loan } = useActiveLoan(household ?? undefined)
  const active = loan && loan[1].id !== 0n ? loan[1] : null

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <p className="text-label-12 text-gray-900">Household</p>
        <h1 className="text-heading-24">CasaOlarte</h1>
        <a className="text-copy-14 text-blue-900 break-all" href={`https://sepolia.app.ens.domains/${householdName}`}>
          {householdName}
        </a>
        <p className="text-copy-14 mt-2 text-gray-900">
          {resolvingHousehold
            ? 'Resolving…'
            : household
              ? <a className="break-all" href={explorerUrl(household)}>Resolves to {short(household)}</a>
              : 'This name does not resolve yet'}
        </p>
        <p className="num mt-3 text-heading-20">
          {balance !== undefined ? formatUsdc(balance) : 'reading…'}
        </p>
        <p className="text-label-12 text-gray-900">USDC</p>
      </Card>

      <Card className="space-y-2 p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-heading-16">Lucho</h2>
          <StatusDot tone={agent?.[6] ? 'green' : 'gray'} label={agent?.[6] ? 'active' : 'not registered yet'} />
        </div>
        <a className="text-copy-13 text-blue-900 break-all" href={`https://sepolia.app.ens.domains/${agentName}`}>
          {agentName}
        </a>
        <p className="text-copy-13 text-gray-900">
          {resolvingAgent
            ? 'Resolving…'
            : agentAddress
              ? `Address ${short(agentAddress)}`
              : 'Address not published yet'}
        </p>
        {agent?.[6] ? (
          <>
            <p className="text-copy-14 text-gray-900">{agent[2]}</p>
            <Entity title="Spent this month" value={`${formatUsdc(agent[4])} of ${formatUsdc(agent[3])}`} />
            <Entity title="Credit cap" value={formatUsdc(agent[5])} />
          </>
        ) : (
          <p className="text-copy-14 text-gray-900">
            The household owner registers Lucho on the policy. Until then this card shows the name only.
          </p>
        )}
      </Card>

      <Card className="p-4">
        <h2 className="text-heading-16">Credit and cover</h2>
        <Entity title="Pool" value={pool !== undefined ? formatUsdc(pool) : 'reading…'} />
        {agentCoverSet ? (
          <Entity title="AgentCover pool" value={agentPool ? formatUsdc(agentPool[0]) : 'reading…'} />
        ) : (
          <Entity title="Reserve" value={reserve ? formatUsdc(reserve[0]) : 'reading…'} />
        )}
        <p className="text-copy-14 text-gray-1000">
          {active
            ? `Open tab ${formatUsdc(active.principal)}, premium ${formatUsdc(active.insurancePremium)}`
            : 'No open tab'}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Badge tone="blue">{agentCoverSet ? 'Cover' : 'Reserve'}</Badge>
          <Link href="/family/insurance" className="inline-flex min-h-11 items-center text-label-14 text-blue-900">
            {agentCoverSet ? 'Open cover' : 'Open the reserve'}
          </Link>
          <Link href="/family/savings" className="inline-flex min-h-11 items-center text-label-14 text-blue-900">
            Savings and round-up
          </Link>
        </div>
      </Card>

      <Link href="/family/chat" className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-gray-1000 px-4 text-label-14 text-background">
        Talk to Lucho
      </Link>
    </div>
  )
}
