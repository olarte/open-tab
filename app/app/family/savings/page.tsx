'use client'

import Link from 'next/link'
import { useEnsAddress, useReadContract } from 'wagmi'
import { sepolia } from 'viem/chains'
import { config, formatUsdc } from '@/lib/config'
import { parseStockTokens, roundupVaultAddress, VAULT_NOT_DEPLOYED } from '@/lib/agent/vault-abi'
import { roundUpVaultAbi } from '@/lib/portfolio'

function tokenAmount(amount: bigint): string {
  const scale = 10n ** 18n
  const whole = amount / scale
  const frac = (amount % scale).toString().padStart(18, '0').slice(0, 4)
  return `${whole.toString()}.${frac}`
}

export default function SavingsPage() {
  const vault = roundupVaultAddress()
  const { data: resolved, isLoading: resolving } = useEnsAddress({
    name: config.ens.household,
    chainId: sepolia.id,
  })
  const household = resolved ?? (!resolving ? config.bloxchain.basicAccount : undefined)
  const enabled = Boolean(vault && household)
  const saved = useReadContract({
    address: vault ?? undefined,
    abi: roundUpVaultAbi,
    functionName: 'savedChange',
    args: household ? [household] : undefined,
    chainId: sepolia.id,
    query: { enabled },
  })
  const swapped = useReadContract({
    address: vault ?? undefined,
    abi: roundUpVaultAbi,
    functionName: 'totalDca',
    args: household ? [household] : undefined,
    chainId: sepolia.id,
    query: { enabled },
  })
  const portfolio = useReadContract({
    address: vault ?? undefined,
    abi: roundUpVaultAbi,
    functionName: 'portfolioOf',
    args: household ? [household] : undefined,
    chainId: sepolia.id,
    query: { enabled },
  })
  const holdings = useReadContract({
    address: vault ?? undefined,
    abi: roundUpVaultAbi,
    functionName: 'holdingsOf',
    args: household ? [household] : undefined,
    chainId: sepolia.id,
    query: { enabled },
  })
  const directory = parseStockTokens(config.stockTokens)

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="max-w-md mx-auto px-4 py-6 space-y-4">
        <div className="bg-white rounded-lg shadow p-4">
          <p className="text-xs font-semibold text-indigo-700">Savings</p>
          <h1 className="text-2xl font-bold text-gray-900">Round-up and portfolio</h1>
          <p className="text-sm text-gray-600 mt-2">
            Spare change from household payments can sit in a vault and buy a mix of tokenized stocks. This page reads that vault.
          </p>
        </div>

        <div className="bg-white rounded-lg shadow p-4 space-y-2">
          <h2 className="text-sm font-semibold text-gray-700">Round-up change saved</h2>
          {!vault ? (
            <p className="text-sm text-gray-700">
              {VAULT_NOT_DEPLOYED} Set NEXT_PUBLIC_ROUNDUP_VAULT_ADDRESS after the contract is on Sepolia. Until then this page stays empty.
            </p>
          ) : saved.isLoading ? (
            <p className="text-sm text-gray-500">Reading the vault…</p>
          ) : saved.isError || saved.data === undefined ? (
            <p className="text-sm text-gray-700">
              The vault address is set, but savedChange is not available yet.
            </p>
          ) : (
            <>
              <p className="text-3xl font-bold text-gray-900">{formatUsdc(saved.data)}</p>
              <p className="text-sm text-gray-700">
                Swapped into the basket {swapped.data !== undefined ? formatUsdc(swapped.data) : 'reading…'}
              </p>
            </>
          )}
        </div>

        <div className="bg-white rounded-lg shadow p-4 space-y-2">
          <h2 className="text-sm font-semibold text-gray-700">Portfolio weights and holdings</h2>
          {!vault ? (
            <p className="text-sm text-gray-700">No weights or holdings until the vault is deployed.</p>
          ) : portfolio.isLoading ? (
            <p className="text-sm text-gray-500">Reading the portfolio…</p>
          ) : portfolio.isError || !portfolio.data ? (
            <p className="text-sm text-gray-700">The vault address is set, but portfolioOf is not available yet.</p>
          ) : portfolio.data[0].length === 0 ? (
            <p className="text-sm text-gray-700">No portfolio is set on the vault yet.</p>
          ) : (
            <ul className="space-y-2">
              {portfolio.data[0].map((token, index) => {
                const symbol = directory.find((item) => item.address.toLowerCase() === token.toLowerCase())?.symbol
                const weight = portfolio.data[1][index] ?? 0
                const heldIndex = holdings.data?.[0].findIndex((item) => item.toLowerCase() === token.toLowerCase()) ?? -1
                const balance = heldIndex >= 0 ? holdings.data?.[1][heldIndex] ?? 0n : 0n
                return (
                  <li key={token} className="text-sm text-gray-900">
                    <span className="font-medium">{symbol ?? `${token.slice(0, 6)}…${token.slice(-4)}`}</span>
                    {' '}{Number(weight) / 100}% · {tokenAmount(balance)} tokens
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <Link href="/family/chat" className="block text-sm text-indigo-700">Ask Lucho about the budget</Link>
        <Link href="/family" className="block text-sm text-gray-500">← Household</Link>
      </div>
    </div>
  )
}
