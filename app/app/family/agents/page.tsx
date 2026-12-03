'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { isAddress, keccak256, toBytes } from 'viem'
import { sepolia } from 'viem/chains'
import { useAccount, useConnect, useDisconnect, useEnsAddress, useEnsName, useEnsText, usePublicClient, useReadContract, useWriteContract } from 'wagmi'
import { formatUsdc, parseUsdc } from '@/lib/config'
import { contracts } from '@/lib/contracts'
import { agentEnsName, householdEnsName } from '@/lib/ens'

export default function AgentsPage() {
  const { address, isConnected } = useAccount()
  const { connect, connectors } = useConnect()
  const { disconnect } = useDisconnect()
  const client = usePublicClient()
  const { writeContract, isPending, data: txHash, error } = useWriteContract()

  const [householdLabel, setHouseholdLabel] = useState('ze')
  const [agentAddress, setAgentAddress] = useState('')
  const [agentLabel, setAgentLabel] = useState('')
  const [name, setName] = useState('')
  const [goal, setGoal] = useState('')
  const [budget, setBudget] = useState('40')
  const [creditCap, setCreditCap] = useState('20')
  const [merchants, setMerchants] = useState('lacocina.opentab.eth')
  const [categories, setCategories] = useState('')
  const [formNote, setFormNote] = useState('')

  const householdName = useMemo(() => householdEnsName(householdLabel), [householdLabel])
  const previewAgentName = useMemo(
    () => agentEnsName(agentLabel, householdLabel),
    [agentLabel, householdLabel],
  )

  const { data: household, isLoading: resolvingHousehold } = useEnsAddress({
    name: householdName ?? undefined,
    chainId: sepolia.id,
    query: { enabled: Boolean(householdName) },
  })
  const { data: previewAgentAddress } = useEnsAddress({
    name: previewAgentName ?? undefined,
    chainId: sepolia.id,
    query: { enabled: Boolean(previewAgentName) },
  })

  const { data: agentList, refetch } = useReadContract({
    address: contracts.policy.address,
    abi: contracts.policy.abi,
    functionName: 'getHouseholdAgents',
    args: household ? [household] : undefined,
    chainId: sepolia.id,
    query: { enabled: Boolean(household) },
  })

  async function createAgent() {
    if (!client || !household) {
      setFormNote('The household name does not resolve yet.')
      return
    }
    if (!isAddress(agentAddress)) {
      setFormNote('Enter the agent wallet address.')
      return
    }
    if (!name.trim() || !goal.trim()) {
      setFormNote('Name and goal are required.')
      return
    }
    const names = merchants.split(/[\s,]+/).map((item) => item.trim()).filter(Boolean)
    const resolved: `0x${string}`[] = []
    for (const ensName of names) {
      const merchant = await client.getEnsAddress({ name: ensName })
      if (!merchant) {
        setFormNote(`${ensName} does not resolve to an address.`)
        return
      }
      resolved.push(merchant)
    }
    const categoryHashes = categories
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
      .map((item) => keccak256(toBytes(item)))

    setFormNote('')
    writeContract(
      {
        address: contracts.policy.address,
        abi: contracts.policy.abi,
        functionName: 'createAgent',
        args: [
          household,
          agentAddress,
          name.trim(),
          goal.trim(),
          parseUsdc(budget),
          parseUsdc(creditCap),
          resolved,
          categoryHashes,
        ],
      },
      { onSuccess: () => { void refetch() } },
    )
  }

  if (!isConnected) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-lg shadow-xl p-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Household owner</h2>
          <p className="text-gray-600 mb-6">Connect the wallet that owns this household to create agents.</p>
          {connectors.map((connector) => (
            <button
              key={connector.id}
              onClick={() => connect({ connector })}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-3 px-6 rounded-lg mb-3"
            >
              Connect with {connector.name}
            </button>
          ))}
          <Link href="/family" className="block text-center text-sm text-gray-500 mt-4">← Back</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="max-w-md mx-auto px-4 py-6 space-y-4">
        <div className="bg-white rounded-lg shadow p-4 flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold text-gray-900">Household agents</h1>
            <p className="text-xs text-gray-500">{address?.slice(0, 6)}...{address?.slice(-4)}</p>
          </div>
          <button onClick={() => disconnect()} className="text-sm text-gray-600">Disconnect</button>
        </div>

        <div className="bg-white rounded-lg shadow p-6 space-y-3">
          <h2 className="text-sm font-semibold text-gray-600">Create agent</h2>
          <label className="block text-xs text-gray-500">
            Household label
            <input value={householdLabel} onChange={(event) => setHouseholdLabel(event.target.value)} className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900" />
          </label>
          <p className="text-xs text-gray-600">
            {householdName ?? 'Enter a household label.'}
            {resolvingHousehold && ' · resolving'}
            {household && ` · ${household}`}
            {householdName && !resolvingHousehold && !household && ' · not registered yet'}
          </p>
          <label className="block text-xs text-gray-500">
            Agent wallet
            <input value={agentAddress} onChange={(event) => setAgentAddress(event.target.value)} placeholder="0x..." className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm font-mono text-gray-900" />
          </label>
          <label className="block text-xs text-gray-500">
            ENS label
            <input value={agentLabel} onChange={(event) => setAgentLabel(event.target.value)} placeholder="diapers" className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900" />
          </label>
          <p className="text-xs text-gray-600">
            {previewAgentName ?? 'The agent name will be label.household.opentab.eth'}
            {previewAgentAddress ? ` · ${previewAgentAddress}` : previewAgentName ? ' · name not registered yet' : ''}
          </p>
          <label className="block text-xs text-gray-500">
            Name
            <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Diaper Agent" className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900" />
          </label>
          <label className="block text-xs text-gray-500">
            Goal
            <input value={goal} onChange={(event) => setGoal(event.target.value)} placeholder="Restock diapers from allowed shops" className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs text-gray-500">
              Monthly budget (USD)
              <input value={budget} onChange={(event) => setBudget(event.target.value)} className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900" />
            </label>
            <label className="block text-xs text-gray-500">
              Credit cap (USD)
              <input value={creditCap} onChange={(event) => setCreditCap(event.target.value)} className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900" />
            </label>
          </div>
          <label className="block text-xs text-gray-500">
            Allowed merchants (ENS names)
            <textarea value={merchants} onChange={(event) => setMerchants(event.target.value)} rows={2} className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900" />
          </label>
          <label className="block text-xs text-gray-500">
            Categories (optional, comma separated)
            <input value={categories} onChange={(event) => setCategories(event.target.value)} placeholder="diapers" className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900" />
          </label>
          <button
            onClick={() => { void createAgent() }}
            disabled={isPending || !household}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-3 rounded-lg disabled:opacity-50"
          >
            {isPending ? 'Confirm in wallet…' : 'Create agent'}
          </button>
          {formNote && <p className="text-xs text-red-700">{formNote}</p>}
          {error && <p className="text-xs text-red-700">{error.message}</p>}
          {txHash && <p className="text-xs text-gray-600 break-all">Submitted {txHash}</p>}
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-gray-600 px-1">Agents</h2>
          {household && agentList && agentList.length === 0 && (
            <div className="bg-white rounded-lg shadow p-4 text-sm text-gray-500">No agents yet.</div>
          )}
          {agentList?.map((agent) => (
            <AgentCard key={agent} agent={agent} onRevoke={(target) => {
              writeContract(
                {
                  address: contracts.policy.address,
                  abi: contracts.policy.abi,
                  functionName: 'revokeAgent',
                  args: [target],
                },
                { onSuccess: () => { void refetch() } },
              )
            }} />
          ))}
          {!household && (
            <div className="bg-white rounded-lg shadow p-4 text-sm text-gray-500">
              Resolve a household name to see its agents.
            </div>
          )}
        </div>

        <Link href="/family" className="block text-center text-sm text-gray-500">← Back to family</Link>
      </div>
    </div>
  )
}

function AgentCard({
  agent,
  onRevoke,
}: {
  agent: `0x${string}`
  onRevoke: (agent: `0x${string}`) => void
}) {
  const { data } = useReadContract({
    address: contracts.policy.address,
    abi: contracts.policy.abi,
    functionName: 'getAgent',
    args: [agent],
    chainId: sepolia.id,
  })
  const { data: ensName } = useEnsName({ address: agent, chainId: sepolia.id })
  const { data: context } = useEnsText({
    name: ensName ?? undefined,
    key: 'agent-context',
    chainId: sepolia.id,
    query: { enabled: Boolean(ensName) },
  })

  if (!data) {
    return <div className="bg-white rounded-lg shadow p-4 text-sm text-gray-500">{agent}</div>
  }

  const [, agentName, goal, monthlyBudget, spent, creditCap, active] = data
  return (
    <div className="bg-white rounded-lg shadow p-4 text-sm space-y-1">
      <div className="flex justify-between">
        <span className="font-semibold text-gray-900">{agentName || 'Agent'}</span>
        <span className={active ? 'text-green-700' : 'text-red-700'}>{active ? 'active' : 'revoked'}</span>
      </div>
      <p className="text-gray-600">{goal}</p>
      <p className="text-xs text-gray-500">{ensName ?? 'No ENS name resolves to this agent yet'}</p>
      <p className="text-xs text-gray-700">
        Spent {formatUsdc(spent)} / {formatUsdc(monthlyBudget)} · credit cap {formatUsdc(creditCap)}
      </p>
      {context && <p className="text-xs text-gray-500 break-all">agent-context: {context}</p>}
      {active && (
        <button onClick={() => onRevoke(agent)} className="text-xs text-red-700 underline">
          Revoke
        </button>
      )}
    </div>
  )
}
