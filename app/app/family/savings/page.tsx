'use client'

import Link from 'next/link'
import { useEnsAddress, useReadContract } from 'wagmi'
import { sepolia } from 'viem/chains'
import { Card, Entity, Skeleton } from '@/components/ui'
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
    <div className="space-y-4">
      <header>
        <p className="text-label-12 text-gray-900">Savings</p>
        <h1 className="text-heading-24">Round-up and portfolio</h1>
        <p className="text-copy-14 mt-2 text-gray-900">
          Spare change from household payments can sit in a vault and buy a mix of tokenized stocks. This page reads that vault.
        </p>
      </header>

      <Card className="p-4">
        <h2 className="text-heading-16">Round-up change saved</h2>
        {!vault ? (
          <p className="text-copy-14 mt-2 text-gray-900">
            {VAULT_NOT_DEPLOYED} Set NEXT_PUBLIC_ROUNDUP_VAULT_ADDRESS after the contract is on Sepolia. Until then this page stays empty.
          </p>
        ) : saved.isLoading ? (
          <div className="mt-3 space-y-2">
            <Skeleton className="h-8 w-24" />
            <p className="text-copy-14 text-gray-900">Reading the vault…</p>
          </div>
        ) : saved.isError || saved.data === undefined ? (
          <p className="text-copy-14 mt-2 text-gray-900">
            The vault address is set, but savedChange is not available yet.
          </p>
        ) : (
          <>
            <p className="num text-heading-32 mt-2">{formatUsdc(saved.data)}</p>
            <Entity title="Swapped into the basket" value={swapped.data !== undefined ? formatUsdc(swapped.data) : 'reading…'} />
          </>
        )}
      </Card>

      <Card className="p-4">
        <h2 className="text-heading-16">Portfolio weights and holdings</h2>
        {!vault ? (
          <p className="text-copy-14 mt-2 text-gray-900">No weights or holdings until the vault is deployed.</p>
        ) : portfolio.isLoading ? (
          <p className="text-copy-14 mt-2 text-gray-900">Reading the portfolio…</p>
        ) : portfolio.isError || !portfolio.data ? (
          <p className="text-copy-14 mt-2 text-gray-900">The vault address is set, but portfolioOf is not available yet.</p>
        ) : portfolio.data[0].length === 0 ? (
          <p className="text-copy-14 mt-2 text-gray-900">No portfolio is set on the vault yet.</p>
        ) : (
          <div>
            {portfolio.data[0].map((token, index) => {
              const symbol = directory.find((item) => item.address.toLowerCase() === token.toLowerCase())?.symbol
              const weight = portfolio.data[1][index] ?? 0
              const heldIndex = holdings.data?.[0].findIndex((item) => item.toLowerCase() === token.toLowerCase()) ?? -1
              const balance = heldIndex >= 0 ? holdings.data?.[1][heldIndex] ?? 0n : 0n
              return (
                <Entity
                  key={token}
                  title={symbol ?? `${token.slice(0, 6)}…${token.slice(-4)}`}
                  detail={`${Number(weight) / 100}%`}
                  value={`${tokenAmount(balance)} tokens`}
                />
              )
            })}
          </div>
        )}
      </Card>

      <Link href="/family/chat" className="inline-flex min-h-11 items-center text-label-14 text-blue-900">Ask Lucho about the budget</Link>
      <Link href="/family" className="inline-flex min-h-11 items-center text-label-14 text-gray-900">Household</Link>
    </div>
  )
}
