'use client'

import Link from 'next/link'
import { useEnsAddress } from 'wagmi'
import { sepolia } from 'viem/chains'
import { Card, Entity, Skeleton } from '@/components/ui'
import { config, formatUsdc } from '@/lib/config'
import { useActiveLoan, useAgentAum, useAgentCoverQuote, useAgentPool, useAgentProfile, useAgentScore, useAgentScoreBreakdown, useInsuranceReserve, usePoolBalance } from '@/lib/hooks'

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
  const breakdown = useAgentScoreBreakdown(config.lucho)
  const aum = useAgentAum(config.lucho)
  const underwritten = profile?.[3] === true
  const parts = breakdown.data
  const signed = (value: bigint) => (value > 0n ? `+${value.toString()}` : value.toString())

  return (
    <div className="space-y-4">
      <header>
        <p className="text-label-12 text-gray-900">Insurance</p>
        <h1 className="text-heading-24">{poolDeployed ? 'AgentCover covers an agent tab' : 'The reserve covers a missed payment'}</h1>
        <p className="text-copy-14 mt-2 text-gray-900">
          {poolDeployed
            ? 'Registered households pool USDC to insure each other\u2019s agents and earn the premiums. An agent tab pays a score-based premium into that pool.'
            : 'A household tab still pays a small premium into the reserve. Once AgentCover is deployed, registered households pool funds to insure each other\u2019s agents and earn the premiums.'}
        </p>
      </header>

      {!poolDeployed && <Card className="p-4">
        <h2 className="text-heading-16">Live reserve</h2>
        {isLoading || !reserve ? (
          <div className="mt-3 space-y-2">
            <Skeleton className="h-8 w-24" />
            <p className="text-copy-14 text-gray-900">Reading the reserve…</p>
          </div>
        ) : (
          <>
            <p className="num text-heading-32 mt-2">{formatUsdc(reserve[0])}</p>
            <Entity title="Premiums collected" value={formatUsdc(reserve[1])} />
            <Entity title="Paid out" value={formatUsdc(reserve[2])} />
            <Entity title="Premium rate" value={`${rate?.toFixed(2)}%`} />
          </>
        )}
        <Entity title="Credit pool" value={pool !== undefined ? formatUsdc(pool) : 'reading…'} />
        <p className="text-copy-14 text-gray-1000">
          {active
            ? `CasaOlarte has an open tab of ${formatUsdc(active.principal)} with premium ${formatUsdc(active.insurancePremium)}.`
            : 'CasaOlarte has no open tab.'}
        </p>
      </Card>}

      <Card className="p-4">
        <h2 className="text-heading-16">Agent pool</h2>
        {!poolDeployed ? (
          <p className="text-copy-14 mt-2 text-gray-900">
            AgentCover is not on Sepolia yet. The card above is the live reserve. After the deploy script mines, set NEXT_PUBLIC_AGENT_COVER_ADDRESS.
          </p>
        ) : poolLoading || !agentPool ? (
          <div className="mt-3 space-y-2">
            <Skeleton className="h-8 w-28" />
            <p className="text-copy-14 text-gray-900">Reading the pool…</p>
          </div>
        ) : (
          <>
            <p className="num text-heading-32 mt-2">{formatUsdc(agentPool[0])}</p>
            <Entity title="Shares" value={agentPool[1].toString()} />
            <Entity title="Premiums earned" value={formatUsdc(agentPool[4])} />
            <Entity title="Paid out" value={formatUsdc(agentPool[5])} />
            <Entity title="Locked" value={formatUsdc(agentPool[2])} />
            <Entity title="Free to withdraw" value={formatUsdc(agentPool[3])} />
            {parts ? (
              <div>
                <Entity title="Lucho's score" value={parts[6].toString()} />
                <Entity title="Initial" value={parts[0].toString()} />
                <Entity title="Payments" value={signed(parts[1])} />
                <Entity title="Loans" value={signed(parts[2])} />
                <Entity title="Funding" value={signed(parts[3])} />
                <Entity title="Collateral" value={signed(parts[4])} />
                <Entity title="AUM" value={`${signed(parts[5])}${aum.data !== undefined ? ` (${formatUsdc(aum.data)} of assets)` : ''}`} />
              </div>
            ) : breakdown.isError ? (
              <p className="text-copy-14 text-gray-900">
                Score breakdown is not on this deployment yet.
                {score !== undefined ? ` Total score ${score.toString()}.` : ''}
              </p>
            ) : poolDeployed ? (
              <p className="text-copy-14 text-gray-900">Reading the score…</p>
            ) : null}
            {underwritten && score !== undefined && quote ? (
              <p className="text-copy-14 text-gray-1000">
                Lucho&apos;s score is {score.toString()}. A $1 tab
                {quote[3] ? ` costs ${formatUsdc(quote[0])} at ${(Number(quote[1]) / 100).toFixed(2)}%` : ' cannot be covered'}.
              </p>
            ) : (
              <p className="text-copy-14 text-gray-1000">Lucho is not underwritten on this pool yet.</p>
            )}
          </>
        )}
      </Card>

      <Link href="/family" className="inline-flex min-h-11 items-center text-label-14 text-gray-900">Household</Link>
    </div>
  )
}
