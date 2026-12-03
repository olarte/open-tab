'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { handleQuery, planDiaperRestock, planUsualMeal, planBlockedPurchase, formatNotification, type FamilyState, type AgentDecision } from '@/lib/agent'
import { config, formatUsdc, txUrl } from '@/lib/config'

type ChatMessage = {
  role: 'user' | 'billy'
  content: string
  decision?: AgentDecision
  txHash?: `0x${string}`
  txNote?: string
}

export default function ChatWithBilly() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: 'billy', content: "I'm Billy, billy.ze.opentab.eth. I can restock diapers, open the usual tab at La Cocina, or stop a payment the rules don't allow." },
  ])
  const [input, setInput] = useState('')
  const [isThinking, setIsThinking] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const list = listRef.current
    if (list) list.scrollTop = list.scrollHeight
  }, [messages, isThinking])

  const familyState: FamilyState = {
    balance: 50_000000,
    creditUsed: 0,
    creditLimit: 40_000000,
    monthlySpent: 0,
    monthlyCap: 200_000000,
    reviewThreshold: 60_000000,
  }

  const handleDemoScenario = (scenario: 'diapers' | 'usual' | 'blocked') => {
    setIsThinking(true)

    setTimeout(() => {
      let decision: AgentDecision
      let userMessage: string
      let txHash: `0x${string}` | undefined
      let txNote: string | undefined

      switch (scenario) {
        case 'diapers':
          userMessage = "We're low on diapers"
          decision = planDiaperRestock(familyState)
          txHash = config.demo.diaperRestock
          txNote = 'The live proof payment was $0.50 to diapershop.opentab.eth. The shop received $0.49 after fees.'
          break
        case 'usual':
          userMessage = 'Heading to La Cocina, the usual'
          decision = planUsualMeal(familyState)
          break
        case 'blocked':
          userMessage = 'Have the diaper agent pay La Cocina'
          decision = planBlockedPurchase(familyState)
          txHash = config.demo.blocked
          txNote = 'The outer transaction succeeded. The inner call was rejected.'
          break
      }

      setMessages(prev => [
        ...prev,
        { role: 'user', content: userMessage },
        { role: 'billy', content: formatNotification(decision), decision, txHash, txNote },
      ])
      setIsThinking(false)
    }, 600)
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
    }, 400)
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="max-w-md mx-auto px-4 py-4 h-screen flex flex-col">
        <div className="bg-white rounded-t-lg shadow p-4 flex justify-between items-center gap-3">
          <div>
            <h1 className="text-xl font-bold text-gray-900">Billy</h1>
            <a className="text-xs text-indigo-700 break-all" href={`https://sepolia.app.ens.domains/${config.ens.agents.billy}`}>
              {config.ens.agents.billy}
            </a>
          </div>
          <Link href="/family" className="text-sm text-gray-600 shrink-0">Back</Link>
        </div>

        <div className="bg-indigo-50 p-2 flex flex-wrap gap-2">
          <button
            onClick={() => handleDemoScenario('diapers')}
            className="text-sm bg-white hover:bg-indigo-100 text-indigo-900 px-3 py-2 rounded-lg"
            disabled={isThinking}
          >
            Restock diapers
          </button>
          <button
            onClick={() => handleDemoScenario('usual')}
            className="text-sm bg-white hover:bg-green-100 text-green-900 px-3 py-2 rounded-lg"
            disabled={isThinking}
          >
            The usual
          </button>
          <button
            onClick={() => handleDemoScenario('blocked')}
            className="text-sm bg-white hover:bg-red-100 text-red-900 px-3 py-2 rounded-lg"
            disabled={isThinking}
          >
            Blocked payment
          </button>
        </div>

        <div ref={listRef} className="flex-1 bg-white overflow-y-auto p-4 space-y-4">
          {messages.map((msg, idx) => (
            <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[90%] rounded-lg p-3 ${
                  msg.role === 'user' ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-900'
                }`}
              >
                <p className="text-sm whitespace-pre-wrap">{msg.content}</p>

                {msg.decision?.priceComparison && msg.decision.priceComparison.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-gray-300">
                    <p className="text-xs font-semibold mb-1">Price comparison</p>
                    {msg.decision.priceComparison.map((comp, i) => (
                      <div key={i} className="text-xs">
                        {comp.merchant.name}: {formatUsdc(BigInt(comp.product.price))}
                        <span className="block text-gray-500">{comp.merchant.ensName}</span>
                      </div>
                    ))}
                  </div>
                )}

                {msg.decision?.action === 'purchase' && (
                  <p className="text-xs mt-2">
                    {msg.decision.merchant} · {formatUsdc(BigInt(msg.decision.amount!))}
                  </p>
                )}

                {msg.txNote && <p className="text-xs mt-2">{msg.txNote}</p>}
                {msg.txHash && (
                  <a href={txUrl(msg.txHash)} className="block text-xs text-indigo-700 mt-2 break-all">
                    View this transaction on Etherscan
                  </a>
                )}
              </div>
            </div>
          ))}

          {isThinking && (
            <div className="bg-gray-100 rounded-lg p-3 w-fit">
              <p className="text-sm text-gray-500">Billy is checking the rules…</p>
            </div>
          )}
        </div>

        <div className="bg-white rounded-b-lg shadow p-3">
          <div className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Ask Billy"
              className="flex-1 min-w-0 px-3 py-3 border border-gray-300 rounded-lg text-sm"
              disabled={isThinking}
            />
            <button
              onClick={handleSend}
              disabled={isThinking || !input.trim()}
              className="bg-indigo-600 disabled:opacity-50 text-white font-medium px-4 py-3 rounded-lg"
            >
              Send
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
