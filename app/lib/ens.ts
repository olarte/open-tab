import {
  type Hex,
  type PublicClient,
  decodeFunctionResult,
  encodeFunctionData,
  namehash,
  toHex,
} from 'viem'
import { normalize, packetToBytes } from 'viem/ens'
import { config } from './config'
import { decodeErc7930, type Erc7930Entry } from './erc7930'

const dataAbi = [
  {
    type: 'function',
    name: 'data',
    stateMutability: 'view',
    inputs: [
      { name: 'node', type: 'bytes32' },
      { name: 'key', type: 'string' },
    ],
    outputs: [{ name: '', type: 'bytes' }],
  },
] as const

const resolveAbi = [
  {
    type: 'function',
    name: 'resolve',
    stateMutability: 'view',
    inputs: [
      { name: 'name', type: 'bytes' },
      { name: 'data', type: 'bytes' },
    ],
    outputs: [
      { name: '', type: 'bytes' },
      { name: '', type: 'address' },
    ],
  },
] as const

export function slug(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9-]/g, '')
}

/** `<label>.opentab.eth`, or null when the label is empty. */
export function householdEnsName(label: string): string | null {
  const safe = slug(label)
  if (!safe) return null
  return normalize(`${safe}.${config.ens.parentName}`)
}

/** `<agent>.<household>.opentab.eth`. */
export function agentEnsName(agentLabel: string, householdLabel: string): string | null {
  const agent = slug(agentLabel)
  const household = slug(householdLabel)
  if (!agent || !household) return null
  return normalize(`${agent}.${household}.${config.ens.parentName}`)
}

export function merchantEnsName(shopName: string): string | null {
  return householdEnsName(shopName)
}

/**
 * Read an ENSIP-31 payment-preference data record.
 * The universal resolver address comes from the chain definition in viem, not from this app.
 */
export async function readPaymentPreference(
  client: PublicClient,
  name: string,
): Promise<Erc7930Entry[]> {
  const universalResolver = client.chain?.contracts?.ensUniversalResolver?.address
  if (!universalResolver) {
    throw new Error('This chain has no ENS universal resolver')
  }
  const normalized = normalize(name)
  const dnsName = toHex(packetToBytes(normalized))
  const inner = encodeFunctionData({
    abi: dataAbi,
    functionName: 'data',
    args: [namehash(normalized), 'payment-preference'],
  })
  try {
    const [result] = await client.readContract({
      address: universalResolver,
      abi: resolveAbi,
      functionName: 'resolve',
      args: [dnsName, inner],
    })
    const value = decodeFunctionResult({ abi: dataAbi, functionName: 'data', data: result })
    if (!value || value === '0x') return []
    return decodeErc7930(value as Hex)
  } catch {
    return []
  }
}

export function describePreference(entry: Erc7930Entry, usdc: Hex): string {
  const asset = entry.token === null
    ? 'native ETH'
    : entry.token.toLowerCase() === usdc.toLowerCase()
      ? 'USDC'
      : entry.token
  const chain = entry.chainId === 11155111 ? 'Sepolia' : `chain ${entry.chainId}`
  return `${asset} on ${chain}`
}
