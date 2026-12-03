import Link from 'next/link'

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">Open Tab</h1>
          <p className="text-lg text-gray-600">
            Agentic family payments with on-chain rules
          </p>
          <p className="text-sm text-gray-500 mt-2">
            ETHGlobal Agentic Markets • Testnet Demo
          </p>
        </div>

        <div className="bg-white rounded-lg shadow-xl p-8 space-y-4">
          <Link
            href="/family"
            className="block w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-4 px-6 rounded-lg transition-colors text-center"
          >
            Family Dashboard
          </Link>

          <Link
            href="/merchant"
            className="block w-full bg-green-600 hover:bg-green-700 text-white font-semibold py-4 px-6 rounded-lg transition-colors text-center"
          >
            Merchant Portal
          </Link>

          <div className="pt-4 border-t border-gray-200">
            <p className="text-xs text-gray-500 text-center">
              ⚠️ Sepolia testnet only • Not for production use
            </p>
          </div>
        </div>

        <div className="text-center space-y-2">
          <p className="text-sm text-gray-600">
            <span className="font-semibold">What is Open Tab?</span>
          </p>
          <p className="text-sm text-gray-500">
            A family agent that can restock your house and open tabs at restaurants,
            with on-chain spending rules, credit lines, and micro-insurance.
          </p>
        </div>
      </div>
    </div>
  )
}
