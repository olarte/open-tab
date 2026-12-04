'use client'

import Link from 'next/link'
import { useEnsAddress } from 'wagmi'
import { sepolia } from 'viem/chains'
import { config, formatUsdc } from '@/lib/config'
import { useActiveLoan, useInsuranceReserve, usePoolBalance } from '@/lib/hooks'

export default function InsurancePage() {
  const { data: reserve, isLoading } = useInsuranceReserve()
  const { data: pool } = usePoolBalance()
  const { data: household } = useEnsAddress({ name: config.ens.household, chainId: sepolia.id })
  const { data: loan } = useActiveLoan(household ?? undefined)
  const active = loan && loan[1].id !== 0n ? loan[1] : null
  const rate = reserve ? Number(reserve[3]) / 100 : undefined

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="max-w-md mx-auto px-4 py-6 space-y-4">
        <div className="bg-white rounded-lg shadow p-4">
          <p className="text-xs font-semibold text-indigo-700">Insurance</p>
          <h1 className="text-2xl font-bold text-gray-900">The reserve covers a missed payment</h1>
          <p className="text-sm text-gray-600 mt-2">
            When Lucho opens a tab, a small premium goes into the reserve. If the tab is not repaid, the reserve pays the pool back.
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

        <Link href="/family" className="block text-center text-sm text-gray-500">← Household</Link>
      </div>
    </div>
  )
}
