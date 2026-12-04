'use client'

import Link from 'next/link'
import { useEnsAddress, useReadContract } from 'wagmi'
import { sepolia } from 'viem/chains'
import { zeroAddress } from 'viem'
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
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="max-w-md mx-auto px-4 py-6 space-y-4">
        <div className="bg-white rounded-lg shadow p-4">
          <p className="text-xs font-semibold text-indigo-700">Household</p>
          <h1 className="text-2xl font-bold text-gray-900">CasaOlarte</h1>
          <a className="text-sm text-indigo-700 break-all" href={`https://sepolia.app.ens.domains/${householdName}`}>
            {householdName}
          </a>
          <p className="text-sm text-gray-600 mt-2">
            {resolvingHousehold
              ? 'Resolving…'
              : household
                ? <a className="break-all" href={explorerUrl(household)}>Resolves to {short(household)}</a>
                : 'This name does not resolve yet'}
          </p>
          <p className="text-sm text-gray-900 mt-3">
            USDC: {balance !== undefined ? formatUsdc(balance) : 'reading…'}
          </p>
        </div>

        <div className="bg-white rounded-lg shadow p-4 space-y-1">
          <div className="flex justify-between gap-3">
            <h2 className="font-semibold text-gray-900">Lucho</h2>
            <span className="text-xs text-gray-500">{agent?.[6] ? 'active' : 'not registered yet'}</span>
          </div>
          <a className="text-xs text-indigo-700 break-all" href={`https://sepolia.app.ens.domains/${agentName}`}>
            {agentName}
          </a>
          <p className="text-xs text-gray-500">
            {resolvingAgent
              ? 'Resolving…'
              : agentAddress
                ? `Address ${short(agentAddress)}`
                : 'Address not published yet'}
          </p>
          {agent?.[6] ? (
            <>
              <p className="text-sm text-gray-600">{agent[2]}</p>
              <p className="text-sm text-gray-900">
                Spent {formatUsdc(agent[4])} of {formatUsdc(agent[3])} this month
              </p>
              <p className="text-sm text-gray-900">Credit cap {formatUsdc(agent[5])}</p>
            </>
          ) : (
            <p className="text-sm text-gray-600">
              The household owner registers Lucho on the policy. Until then this card shows the name only.
            </p>
          )}
        </div>

        <div className="bg-white rounded-lg shadow p-4 space-y-2">
          <h2 className="text-sm font-semibold text-gray-700">Credit and cover</h2>
          <p className="text-sm text-gray-900">Pool {pool !== undefined ? formatUsdc(pool) : 'reading…'}</p>
          {agentCoverSet ? (
            <p className="text-sm text-gray-900">AgentCover pool {agentPool ? formatUsdc(agentPool[0]) : 'reading…'}</p>
          ) : (
            <p className="text-sm text-gray-900">Reserve {reserve ? formatUsdc(reserve[0]) : 'reading…'}</p>
          )}
          <p className="text-sm text-gray-900">
            {active
              ? `Open tab ${formatUsdc(active.principal)}, premium ${formatUsdc(active.insurancePremium)}`
              : 'No open tab'}
          </p>
          <Link href="/family/insurance" className="block text-sm text-indigo-700 pt-1">
            {agentCoverSet ? 'Open cover' : 'Open the reserve'}
          </Link>
          <Link href="/family/savings" className="block text-sm text-indigo-700">
            Savings and round-up
          </Link>
        </div>

        <Link
          href="/family/chat"
          className="block w-full bg-indigo-600 text-white font-semibold py-3 px-4 rounded-lg text-center"
        >
          Talk to Lucho
        </Link>
        <Link href="/" className="block text-center text-sm text-gray-500">← Home</Link>
      </div>
    </div>
  )
}
