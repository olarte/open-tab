'use client'

import { useState } from 'react'
import { useAccount } from 'wagmi'
import Link from 'next/link'
import { handleQuery, planDiaperRestock, planUsualMeal, planBlockedPurchase, formatNotification, type FamilyState, type AgentDecision } from '@/lib/agent'
import { formatUsdc } from '@/lib/config'

export default function ChatWithBilly() {
  const { address, isConnected } = useAccount()
  const [messages, setMessages] = useState<{ role: 'user' | 'billy'; content: string; decision?: AgentDecision }[]>([
    { role: 'billy', content: "Hi! I'm Billy, your family agent. I can help restock diapers, order your usual from La Cocina, or answer questions about your budget." },
  ])
  const [input, setInput] = useState('')
  const [isThinking, setIsThinking] = useState(false)

  // Mock family state (would come from contracts in production)
  const familyState: FamilyState = {
    balance: 50_000000, // $50
    creditUsed: 0,
    creditLimit: 40_000000, // $40
    monthlySpent: 0,
    monthlyCap: 200_000000, // $200
    reviewThreshold: 60_000000, // $60
  }

  const handleDemoScenario = (scenario: 'diapers' | 'usual' | 'blocked') => {
    setIsThinking(true)
    
    setTimeout(() => {
      let decision: AgentDecision
      let userMessage: string
      
      switch (scenario) {
        case 'diapers':
          userMessage = "We're low on diapers"
          decision = planDiaperRestock(familyState)
          break
        case 'usual':
          userMessage = "Heading to La Cocina, the usual"
          decision = planUsualMeal(familyState)
          break
        case 'blocked':
          userMessage = "Buy that expensive thing from Unknown Shop"
          decision = planBlockedPurchase(familyState)
          break
      }
      
      setMessages(prev => [
        ...prev,
        { role: 'user', content: userMessage },
        { role: 'billy', content: formatNotification(decision), decision },
      ])
      setIsThinking(false)
    }, 800)
  }

  const handleSend = () => {
    if (!input.trim()) return
    
    const userMessage = input.trim()
    setInput('')
    setIsThinking(true)
    
    setMessages(prev => [...prev, { role: 'user', content: userMessage }])
    
    setTimeout(() => {
      const response = handleQuery(userMessage, familyState)
      setMessages(prev => [...prev, { role: 'billy', content: response }])
      setIsThinking(false)
    }, 500)
  }

  if (!isConnected) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-lg shadow-xl p-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Chat with Billy</h2>
          <p className="text-gray-600 mb-6">Please connect your wallet first</p>
          <Link
            href="/family"
            className="block text-center text-sm text-indigo-600 hover:text-indigo-700"
          >
            ← Back to dashboard
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="max-w-2xl mx-auto px-4 py-6 h-screen flex flex-col">
        {/* Header */}
        <div className="bg-white rounded-t-lg shadow p-4 flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold text-gray-900">Chat with Billy</h1>
            <p className="text-xs text-gray-500">Your family agent</p>
          </div>
          <Link
            href="/family"
            className="text-sm text-gray-600 hover:text-gray-900"
          >
            ← Back
          </Link>
        </div>

        {/* Demo Scenarios */}
        <div className="bg-indigo-50 border-l-4 border-indigo-400 p-4">
          <p className="text-sm font-semibold text-indigo-800 mb-2">Demo Scenarios:</p>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => handleDemoScenario('diapers')}
              className="text-xs bg-indigo-200 hover:bg-indigo-300 text-indigo-800 px-3 py-1 rounded"
              disabled={isThinking}
            >
              🍼 3am Diaper Restock
            </button>
            <button
              onClick={() => handleDemoScenario('usual')}
              className="text-xs bg-green-200 hover:bg-green-300 text-green-800 px-3 py-1 rounded"
              disabled={isThinking}
            >
              🌮 The Usual
            </button>
            <button
              onClick={() => handleDemoScenario('blocked')}
              className="text-xs bg-red-200 hover:bg-red-300 text-red-800 px-3 py-1 rounded"
              disabled={isThinking}
            >
              ❌ Blocked Purchase
            </button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 bg-white overflow-y-auto p-4 space-y-4">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[80%] rounded-lg p-3 ${
                  msg.role === 'user'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-gray-100 text-gray-900'
                }`}
              >
                <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                
                {msg.decision?.priceComparison && msg.decision.priceComparison.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-gray-300">
                    <p className="text-xs font-semibold mb-1">Price Comparison:</p>
                    {msg.decision.priceComparison.map((comp, i) => (
                      <div key={i} className="text-xs">
                        • {comp.merchant.name}: {formatUsdc(BigInt(comp.product.price))}
                        {comp.savings && comp.savings > 0 && (
                          <span className="text-green-600"> (Save {formatUsdc(BigInt(comp.savings))})</span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                
                {msg.decision?.action === 'purchase' && (
                  <div className="mt-2 pt-2 border-t border-gray-300">
                    <p className="text-xs">
                      {msg.decision.needsCredit && (
                        <span className="block">💳 Using Open Tab credit</span>
                      )}
                      <span className="block">🏪 {msg.decision.merchant}</span>
                      <span className="block">💰 {formatUsdc(BigInt(msg.decision.amount!))}</span>
                    </p>
                  </div>
                )}
              </div>
            </div>
          ))}
          
          {isThinking && (
            <div className="flex justify-start">
              <div className="bg-gray-100 rounded-lg p-3">
                <p className="text-sm text-gray-500">Billy is thinking...</p>
              </div>
            </div>
          )}
        </div>

        {/* Input */}
        <div className="bg-white rounded-b-lg shadow p-4">
          <div className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Ask Billy anything..."
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              disabled={isThinking}
            />
            <button
              onClick={handleSend}
              disabled={isThinking || !input.trim()}
              className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium px-6 py-2 rounded-lg transition-colors"
            >
              Send
            </button>
          </div>
          <p className="text-xs text-gray-500 mt-2">
            Try: "We're low on diapers" or "Heading to La Cocina, the usual"
          </p>
        </div>
      </div>
    </div>
  )
}
