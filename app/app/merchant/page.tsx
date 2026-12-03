'use client'

import { useAccount, useConnect, useDisconnect, useEnsAddress, usePublicClient } from 'wagmi'
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { sepolia } from 'viem/chains'
import { config } from '@/lib/config'
import { describePreference, merchantEnsName, readPaymentPreference } from '@/lib/ens'

export default function MerchantPortal() {
  const { address, isConnected } = useAccount()
  const { connect, connectors } = useConnect()
  const { disconnect } = useDisconnect()
  const [shopName, setShopName] = useState('')
  const client = usePublicClient()
  const ensName = useMemo(() => merchantEnsName(shopName), [shopName])
  const { data: resolved, isLoading: resolving } = useEnsAddress({
    name: ensName ?? undefined,
    chainId: sepolia.id,
    query: { enabled: Boolean(ensName) },
  })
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

  if (!isConnected) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-lg shadow-xl p-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Merchant Login</h2>
          <p className="text-gray-600 mb-4">
            Connect your wallet to start receiving payments
          </p>
          <label className="block text-xs text-gray-500 mb-4">
            Shop name
            <input
              value={shopName}
              onChange={(event) => setShopName(event.target.value)}
              placeholder="La Cocina"
              className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900"
            />
          </label>
          {ensName && (
            <div className="mb-4 text-xs text-green-800 space-y-1">
              <p className="font-mono">{ensName}</p>
              <p>{resolving ? 'Resolving…' : resolved ? `Resolves to ${resolved}` : 'This name does not resolve yet'}</p>
              {preference && <p>Payment preference: {preference}</p>}
            </div>
          )}
          {connectors.map((connector) => (
            <button
              key={connector.id}
              onClick={() => connect({ connector })}
              className="w-full bg-green-600 hover:bg-green-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors mb-3"
            >
              Connect with {connector.name}
            </button>
          ))}
          <Link
            href="/"
            className="block text-center text-sm text-gray-500 hover:text-gray-700 mt-4"
          >
            ← Back to home
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-100">
      <div className="max-w-md mx-auto px-4 py-6 space-y-4">
        {/* Header */}
        <div className="bg-white rounded-lg shadow p-4 flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold text-gray-900">Merchant Portal</h1>
            <p className="text-xs text-gray-500">
              {address?.slice(0, 6)}...{address?.slice(-4)}
            </p>
          </div>
          <button
            onClick={() => disconnect()}
            className="text-sm text-gray-600 hover:text-gray-900"
          >
            Disconnect
          </button>
        </div>

        {/* Start Receiving */}
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-bold text-gray-900 mb-4">🚀 Start Receiving Payments</h2>
          <p className="text-sm text-gray-600 mb-4">
            Three simple steps to start accepting USDC payments
          </p>

          <div className="space-y-4">
            {/* Step 1 */}
            <div className="bg-green-50 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <div className="flex-shrink-0 w-6 h-6 bg-green-600 text-white rounded-full flex items-center justify-center text-xs font-bold">
                  1
                </div>
                <div className="flex-1">
                  <h3 className="text-sm font-semibold text-green-900 mb-1">Choose Your Shop Name</h3>
                  <input
                    type="text"
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    placeholder="e.g., La Cocina"
                    className="w-full px-4 py-2 border border-green-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                  {ensName && (
                    <div className="mt-2 text-xs text-green-700 space-y-1">
                      <p className="font-medium">Name: <span className="font-mono">{ensName}</span></p>
                      <p>
                        {resolving
                          ? 'Resolving…'
                          : resolved
                            ? `Resolves to ${resolved}`
                            : 'This name does not resolve yet'}
                      </p>
                      {preference && <p>Payment preference: {preference}</p>}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Step 2 */}
            <div className="bg-green-50 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <div className="flex-shrink-0 w-6 h-6 bg-green-600 text-white rounded-full flex items-center justify-center text-xs font-bold">
                  2
                </div>
                <div className="flex-1">
                  <h3 className="text-sm font-semibold text-green-900 mb-1">Your Payout Address</h3>
                  <div className="bg-white px-4 py-2 border border-green-300 rounded-lg text-sm font-mono text-gray-700">
                    {address ? `${address.slice(0, 10)}...${address.slice(-8)}` : 'Not connected'}
                  </div>
                  <p className="mt-2 text-xs text-green-700">
                    ✓ USDC will be sent here after each payment
                  </p>
                </div>
              </div>
            </div>

            {/* Step 3 */}
            <div className="bg-green-50 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <div className="flex-shrink-0 w-6 h-6 bg-green-600 text-white rounded-full flex items-center justify-center text-xs font-bold">
                  3
                </div>
                <div className="flex-1">
                  <h3 className="text-sm font-semibold text-green-900 mb-2">Complete Registration</h3>
                  <button
                    className="w-full bg-green-600 hover:bg-green-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
                    disabled={!shopName.trim()}
                  >
                    {shopName.trim() ? '✓ Register My Shop' : 'Enter Shop Name to Continue'}
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
              <p className="text-xs text-yellow-800">
                <span className="font-semibold">⚠️ Setup Required:</span><br />
                ENS registration and merchant contracts will be deployed by Ze's bot. This interface will be fully functional once deployment is complete.
              </p>
            </div>
          </div>
        </div>

        {/* What You Get */}
        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <h3 className="text-sm font-semibold text-green-800 mb-2">✨ What You Get</h3>
          <div className="text-xs text-green-700 space-y-1">
            <p>• Your own .eth name (e.g., yourshop.opentab.eth)</p>
            <p>• Instant USDC payments after each order</p>
            <p>• 0.7% cashback bonus on every payment</p>
            <p>• Real-time order notifications</p>
            <p>• Zero setup fees or monthly charges</p>
          </div>
        </div>

        {/* Payment Info */}
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-sm font-semibold text-gray-600 mb-4">Payment Details</h2>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-600">Total Received</span>
              <span className="font-semibold text-gray-900">$0.00</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Bonus Earned</span>
              <span className="font-semibold text-green-600">$0.00</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Total Orders</span>
              <span className="font-semibold text-gray-900">0</span>
            </div>
          </div>
        </div>

        {/* Fee Structure */}
        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <h3 className="text-sm font-semibold text-green-800 mb-2">💰 Fee Structure</h3>
          <div className="text-xs text-green-700 space-y-1">
            <p>• Total interchange: 2% of payment</p>
            <p>• You receive: 0.7% bonus back</p>
            <p>• Net effective rate: 1.3%</p>
            <p className="pt-2 text-green-600">
              Lower than traditional card processing!
            </p>
          </div>
        </div>

        {/* Incoming Orders */}
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-sm font-semibold text-gray-600 mb-4">Incoming Orders</h2>
          <div className="text-center py-8 text-gray-400">
            <p>No incoming orders</p>
            <p className="text-xs mt-2">Paid orders will appear here</p>
          </div>
        </div>

        <Link
          href="/"
          className="block text-center text-sm text-gray-500 hover:text-gray-700"
        >
          ← Back to home
        </Link>
      </div>
    </div>
  )
}
