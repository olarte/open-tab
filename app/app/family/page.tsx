'use client'

import { useAccount, useConnect, useDisconnect } from 'wagmi'
import Link from 'next/link'
import { config, formatUsdc, explorerUrl } from '@/lib/config'

export default function FamilyDashboard() {
  const { address, isConnected } = useAccount()
  const { connect, connectors } = useConnect()
  const { disconnect } = useDisconnect()

  if (!isConnected) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-lg shadow-xl p-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Connect Wallet</h2>
          <p className="text-gray-600 mb-6">
            Connect your wallet to access the family dashboard
          </p>
          {connectors.map((connector) => (
            <button
              key={connector.id}
              onClick={() => connect({ connector })}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors mb-3"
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
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="max-w-md mx-auto px-4 py-6 space-y-4">
        {/* Header */}
        <div className="bg-white rounded-lg shadow p-4 flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold text-gray-900">Family Dashboard</h1>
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

        {/* Balance Card */}
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-sm font-semibold text-gray-600 mb-2">Account Balance</h2>
          <p className="text-3xl font-bold text-gray-900">$0.00</p>
          <div className="mt-4 pt-4 border-t border-gray-200">
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Credit Used</span>
              <span className="font-semibold text-gray-900">$0.00 / $40.00</span>
            </div>
            <div className="mt-2 w-full bg-gray-200 rounded-full h-2">
              <div className="bg-green-500 h-2 rounded-full" style={{ width: '0%' }}></div>
            </div>
          </div>
        </div>

        {/* Monthly Budget */}
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-sm font-semibold text-gray-600 mb-4">Monthly Budget</h2>
          <div className="space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Spent</span>
              <span className="font-semibold text-gray-900">$0.00 / $200.00</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div className="bg-indigo-500 h-2 rounded-full" style={{ width: '0%' }}></div>
            </div>
            <div className="flex justify-between text-xs text-gray-500">
              <span>Review threshold: $60</span>
              <span>$200 remaining</span>
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-sm font-semibold text-gray-600 mb-4">Quick Actions</h2>
          <div className="space-y-3">
            <Link
              href="/family/chat"
              className="block w-full bg-indigo-100 hover:bg-indigo-200 text-indigo-700 font-medium py-3 px-4 rounded-lg transition-colors text-center"
            >
              💬 Chat with Agent
            </Link>
            <Link
              href="/family/rules"
              className="block w-full bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium py-3 px-4 rounded-lg transition-colors text-center"
            >
              ⚙️ Manage Rules
            </Link>
            <Link
              href="/family/activity"
              className="block w-full bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium py-3 px-4 rounded-lg transition-colors text-center"
            </Link>
          </div>
        </div>

        {/* Recent Activity */}
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-sm font-semibold text-gray-600 mb-4">Recent Activity</h2>
          <div className="text-center py-8 text-gray-400">
            <p>No recent activity</p>
            <p className="text-xs mt-2">Transactions will appear here</p>
          </div>
        </div>

        {/* Configuration Status */}
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <h3 className="text-sm font-semibold text-yellow-800 mb-2">⚠️ Setup Required</h3>
          <div className="text-xs text-yellow-700 space-y-1">
            <p>• Contracts need to be deployed to Sepolia</p>
            <p>• Bloxchain BasicAccount needs to be minted</p>
            <p>• Policy rules need to be configured</p>
            <p>• Merchants need to be allowlisted</p>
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
