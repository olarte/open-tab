'use client'

import { useAccount, useConnect, useDisconnect } from 'wagmi'
import { useState } from 'react'
import Link from 'next/link'

export default function MerchantPortal() {
  const { address, isConnected } = useAccount()
  const { connect, connectors } = useConnect()
  const { disconnect } = useDisconnect()
  const [shopName, setShopName] = useState('')

  if (!isConnected) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-lg shadow-xl p-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Merchant Login</h2>
          <p className="text-gray-600 mb-6">
            Connect your wallet to start receiving payments
          </p>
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
          <h2 className="text-lg font-bold text-gray-900 mb-4">Start Receiving Payments</h2>
          <p className="text-sm text-gray-600 mb-4">
            Register your shop to receive USDC payments on Sepolia
          </p>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Shop Name
              </label>
              <input
                type="text"
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                placeholder="e.g., La Cocina"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
              />
              <p className="mt-1 text-xs text-gray-500">
                Your ENS name will be: {shopName.toLowerCase().replace(/\s+/g, '')}.opentab.eth
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Payout Address
              </label>
              <input
                type="text"
                value={address || ''}
                disabled
                className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-gray-50 text-gray-600"
              />
            </div>

            <button
              className="w-full bg-green-600 hover:bg-green-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={!shopName.trim()}
            >
              Register Shop
            </button>

            <p className="text-xs text-gray-500 text-center">
              ⚠️ ENS registration and merchant contracts need to be deployed first
            </p>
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
