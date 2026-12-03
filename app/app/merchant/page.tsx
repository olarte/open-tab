'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useEnsAddress, usePublicClient } from 'wagmi'
import { sepolia } from 'viem/chains'
import { config, formatUsdc } from '@/lib/config'
import { describePreference, merchantEnsName, readPaymentPreference } from '@/lib/ens'
import { useMerchantInfo } from '@/lib/hooks'

const starters = [
  { label: 'La Cocina', name: 'La Cocina' },
  { label: 'Diaper shop', name: 'Diaper shop' },
]

export default function MerchantPortal() {
  const [shopName, setShopName] = useState('La Cocina')
  const [opened, setOpened] = useState(false)
  const client = usePublicClient()
  const ensName = useMemo(() => (opened ? merchantEnsName(shopName) : null), [opened, shopName])
  const { data: resolved, isLoading: resolving } = useEnsAddress({
    name: ensName ?? undefined,
    chainId: sepolia.id,
    query: { enabled: Boolean(ensName) },
  })
  const { data: merchant } = useMerchantInfo(resolved ?? undefined)
  const [preference, setPreference] = useState('')

  useEffect(() => {
    if (!client || !ensName) {
      setPreference('')
      return
    }
    let cancelled = false
    readPaymentPreference(client, ensName)
      .then((entries) => {
        if (cancelled) return
        setPreference(
          entries.length
            ? entries.map((entry) => describePreference(entry, config.tokens.circleUsdc)).join(', ')
            : 'No payment preference published yet',
        )
      })
      .catch(() => {
        if (!cancelled) setPreference('Could not read the payment preference')
      })
    return () => {
      cancelled = true
    }
  }, [client, ensName])

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-100">
      <div className="max-w-md mx-auto px-4 py-6 space-y-4">
        <div className="bg-white rounded-lg shadow p-4">
          <p className="text-xs font-semibold text-green-700">Merchant</p>
          <h1 className="text-2xl font-bold text-gray-900">Open your shop in one step</h1>
          <p className="text-sm text-gray-600 mt-2">
            The name is an ENS name. How you get paid is read from that name, not typed in here.
          </p>
        </div>

        <div className="bg-white rounded-lg shadow p-4 space-y-3">
          <label className="block text-sm text-gray-700">
            Shop name
            <input
              value={shopName}
              onChange={(event) => {
                setShopName(event.target.value)
                setOpened(false)
              }}
              className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-3 text-base text-gray-900"
            />
          </label>
          <div className="flex gap-2">
            {starters.map((shop) => (
              <button
                key={shop.label}
                onClick={() => {
                  setShopName(shop.name)
                  setOpened(false)
                }}
                className="flex-1 text-sm bg-green-50 text-green-900 py-2 rounded-lg"
              >
                {shop.label}
              </button>
            ))}
          </div>
          <button
            onClick={() => setOpened(true)}
            disabled={!shopName.trim()}
            className="w-full bg-green-600 disabled:opacity-50 text-white font-semibold py-4 px-4 rounded-lg text-base"
          >
            {opened ? 'Shop is live' : `Set up ${shopName.trim() || 'this shop'}`}
          </button>
        </div>

        {opened && ensName && (
          <div className="bg-white rounded-lg shadow p-4 space-y-3 text-sm">
            <div>
              <p className="text-xs text-gray-500">Name</p>
              <a className="font-mono text-green-800 break-all" href={`https://sepolia.app.ens.domains/${ensName}`}>
                {ensName}
              </a>
            </div>
            <div>
              <p className="text-xs text-gray-500">Resolves to</p>
              <p className="break-all text-gray-900">
                {resolving ? 'Resolving…' : resolved ?? 'This name does not resolve yet'}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-500">Payment preference, from ENS</p>
              <p className="text-gray-900">{preference || 'Reading the payment preference…'}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500">Checkout</p>
              <p className="text-gray-900">
                {!resolved
                  ? 'Waiting for the name'
                  : !merchant
                    ? 'Reading checkout…'
                    : merchant.registered
                      ? `Registered. Received ${formatUsdc(merchant.totalReceived)}.`
                      : 'This name resolves, and checkout does not have it yet.'}
              </p>
            </div>
          </div>
        )}

        <Link href="/" className="block text-center text-sm text-gray-500">← Home</Link>
      </div>
    </div>
  )
}
