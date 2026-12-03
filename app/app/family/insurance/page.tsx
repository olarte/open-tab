'use client'

import Link from 'next/link'
import { config, formatUsdc, txUrl } from '@/lib/config'
import { useInsuranceReserve, useLoan, usePoolBalance } from '@/lib/hooks'

function loanLabel(loan: { id: bigint; repaid: boolean; defaulted: boolean }) {
  if (loan.id === 0n) return 'not on chain'
  if (loan.defaulted) return 'defaulted, covered by the reserve'
  if (loan.repaid) return 'repaid'
  return 'open'
}

export default function InsurancePage() {
  const { data: reserve, isLoading } = useInsuranceReserve()
  const { data: pool } = usePoolBalance()
  const { data: loan1 } = useLoan(1n)
  const { data: loan2 } = useLoan(2n)
  const rate = reserve ? Number(reserve[3]) / 100 : undefined

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="max-w-md mx-auto px-4 py-6 space-y-4">
        <div className="bg-white rounded-lg shadow p-4">
          <p className="text-xs font-semibold text-indigo-700">Insurance</p>
          <h1 className="text-2xl font-bold text-gray-900">The reserve covers a missed payment</h1>
          <p className="text-sm text-gray-600 mt-2">
            Each loan pays a small premium into the reserve. If the loan is not repaid, the reserve pays the pool back.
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
        </div>

        <div className="bg-white rounded-lg shadow p-4 space-y-3">
          <h2 className="text-sm font-semibold text-gray-700">The two demo loans</h2>
          {loan1 ? (
            <p className="text-sm text-gray-800">
              Loan 1: {formatUsdc(loan1.principal)}, premium {formatUsdc(loan1.insurancePremium)}. {loanLabel(loan1)}.
            </p>
          ) : (
            <p className="text-sm text-gray-500">Reading loan 1…</p>
          )}
          {loan2 ? (
            <p className="text-sm text-gray-800">
              Loan 2: {formatUsdc(loan2.principal)}, premium {formatUsdc(loan2.insurancePremium)}. {loanLabel(loan2)}.
            </p>
          ) : (
            <p className="text-sm text-gray-500">Reading loan 2…</p>
          )}
          <a href={txUrl(config.demo.defaultCovered)} className="block text-sm text-indigo-700">
            The default was covered on Sepolia. View the transaction.
          </a>
        </div>

        <Link href="/family" className="block text-center text-sm text-gray-500">← Household</Link>
      </div>
    </div>
  )
}
