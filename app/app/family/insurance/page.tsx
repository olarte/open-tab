'use client'

import Link from 'next/link'
import { useEnsAddress } from 'wagmi'
import { sepolia } from 'viem/chains'
import { config, formatUsdc } from '@/lib/config'
import { useActiveLoan, useAgentCoverQuote, useAgentPool, useAgentProfile, useAgentScore, useInsuranceReserve, usePoolBalance } from '@/lib/hooks'

export default function InsurancePage() {
  const { data: reserve, isLoading } = useInsuranceReserve()
  const { data: pool } = usePoolBalance()
  const { data: household } = useEnsAddress({ name: config.ens.household, chainId: sepolia.id })
  const { data: loan } = useActiveLoan(household ?? undefined)
  const active = loan && loan[1].id !== 0n ? loan[1] : null
  const rate = reserve ? Number(reserve[3]) / 100 : undefined
  const poolDeployed = config.contracts.agentCover !== '0x0000000000000000000000000000000000000000'
  const { data: agentPool, isLoading: poolLoading } = useAgentPool()
  const { data: profile } = useAgentProfile(config.lucho)
  const { data: score } = useAgentScore(config.lucho)
  const { data: quote } = useAgentCoverQuote(config.lucho)
  const underwritten = profile?.[3] === true

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="max-w-md mx-auto px-4 py-6 space-y-4">
        <div className="bg-white rounded-lg shadow p-4">
          <p className="text-xs font-semibold text-indigo-700">Insurance</p>
          <h1 className="text-2xl font-bold text-gray-900">The reserve covers a missed payment</h1>
          <p className="text-sm text-gray-600 mt-2">
            A household tab still pays a small premium into the reserve. An agent tab will pay a score-based premium into the peer pool once AgentCover is deployed.
          </p>
        </div>

        <div className="bg-white rounded-lg shadow p-4 space-y-2">
          <h2 className="text-sm font-semibold text-gray-700">Live reserve</h2>
          {isLoading || !reserve ? (
            <p className="text-sm text-gray-500">Reading the reserve…</p>
          ) : (
            <>
              <p className="text-3xl font-bold text-gray-900">{formatUsdc(reserve[0])}</p>
              <p className="text-sm text-gray-700">Premiums collected {formatUsdc(reserve[1])}</p>
              <p className="text-sm text-gray-700">Paid out {formatUsdc(reserve[2])}</p>
              <p className="text-sm text-gray-700">Premium rate {rate?.toFixed(2)}%</p>
            </>
          )}
          <p className="text-sm text-gray-700">
            Credit pool {pool !== undefined ? formatUsdc(pool) : 'reading…'}
          </p>
          <p className="text-sm text-gray-900">
            {active
              ? `CasaOlarte has an open tab of ${formatUsdc(active.principal)} with premium ${formatUsdc(active.insurancePremium)}.`
              : 'CasaOlarte has no open tab.'}
          </p>
        </div>

        <div className="bg-white rounded-lg shadow p-4 space-y-2">
          <h2 className="text-sm font-semibold text-gray-700">Agent pool</h2>
          {!poolDeployed ? (
            <p className="text-sm text-gray-700">
              AgentCover is not on Sepolia yet. The card above is the live reserve. After the deploy script mines, set NEXT_PUBLIC_AGENT_COVER_ADDRESS.
            </p>
          ) : poolLoading || !agentPool ? (
            <p className="text-sm text-gray-500">Reading the pool…</p>
          ) : (
            <>
              <p className="text-3xl font-bold text-gray-900">{formatUsdc(agentPool[0])}</p>
              <p className="text-sm text-gray-700">Premiums earned {formatUsdc(agentPool[4])}</p>
              <p className="text-sm text-gray-700">Paid out {formatUsdc(agentPool[5])}</p>
              <p className="text-sm text-gray-700">Free to withdraw {formatUsdc(agentPool[3])}</p>
              {underwritten && score !== undefined && quote ? (
                <p className="text-sm text-gray-900">
                  Lucho&apos;s score is {score.toString()}. A $1 tab
                  {quote[3] ? ` costs ${formatUsdc(quote[0])} at ${(Number(quote[1]) / 100).toFixed(2)}%` : ' cannot be covered'}.
                </p>
              ) : (
                <p className="text-sm text-gray-900">Lucho is not underwritten on this pool yet.</p>
              )}
            </>
          )}
        </div>

        <Link href="/family" className="block text-center text-sm text-gray-500">← Household</Link>
      </div>
    </div>
  )
}
