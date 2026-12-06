import 'server-only'

import { zeroAddress, type Address } from 'viem'
import { config, formatUsdc, parseUsdc } from '@/lib/config'
import { agentCoverAbi } from '@/lib/contracts'
import { publicClient } from '@/lib/lucho/chain'
import { agentCoverAumAbi } from '@/lib/portfolio'
import { formatScore, scoreFromCounts, type ScoreParts } from './score'

const countersAbi = [
  {
    type: 'function',
    name: 'profiles',
    stateMutability: 'view',
    inputs: [{ name: 'agent', type: 'address' }],
    outputs: [
      { name: 'initialScore', type: 'uint256' },
      { name: 'creditLimit', type: 'uint256' },
      { name: 'monthlyBudget', type: 'uint256' },
      { name: 'exists', type: 'bool' },
    ],
  },
  {
    type: 'function',
    name: 'paymentCount',
    stateMutability: 'view',
    inputs: [{ name: 'agent', type: 'address' }],
    outputs: [{ type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'paymentVolume',
    stateMutability: 'view',
    inputs: [{ name: 'agent', type: 'address' }],
    outputs: [{ type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'repaidOnTime',
    stateMutability: 'view',
    inputs: [{ name: 'agent', type: 'address' }],
    outputs: [{ type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'repaidLate',
    stateMutability: 'view',
    inputs: [{ name: 'agent', type: 'address' }],
    outputs: [{ type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'defaults',
    stateMutability: 'view',
    inputs: [{ name: 'agent', type: 'address' }],
    outputs: [{ type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'monthsSeen',
    stateMutability: 'view',
    inputs: [{ name: 'agent', type: 'address' }],
    outputs: [{ type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'monthsFundedOnTime',
    stateMutability: 'view',
    inputs: [{ name: 'agent', type: 'address' }],
    outputs: [{ type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'collateralOf',
    stateMutability: 'view',
    inputs: [{ name: 'agent', type: 'address' }],
    outputs: [{ type: 'uint256' }],
  },
] as const

function coverAddress(): Address | null {
  const raw = config.contracts.agentCover
  if (!raw || raw === zeroAddress) return null
  return raw
}

function agentAddress(): Address {
  return config.lucho
}

function dollars(amount: number): bigint | null {
  if (!Number.isFinite(amount) || amount <= 0) return null
  return parseUsdc(amount.toFixed(6))
}

export async function insuranceQuote(amountDollars = 1): Promise<{ summary: string; confirmed: false }> {
  const cover = coverAddress()
  if (!cover) {
    return { summary: 'AgentCover is not configured. No quote was read.', confirmed: false }
  }
  const amount = dollars(amountDollars)
  if (amount === null) {
    return { summary: 'The amount is not a positive number of dollars.', confirmed: false }
  }
  try {
    const quote = await publicClient.readContract({
      address: cover,
      abi: agentCoverAbi,
      functionName: 'quote',
      args: [agentAddress(), amount],
    })
    const premium = quote[0]
    const rate = Number(quote[1]) / 100
    const coverage = quote[2]
    const insurable = quote[3]
    if (!insurable) {
      return {
        summary: `A ${formatUsdc(amount)} tab is not insurable for Lucho right now.`,
        confirmed: false,
      }
    }
    return {
      summary: `A ${formatUsdc(amount)} tab costs ${formatUsdc(premium)} at ${rate.toFixed(2)}% and covers ${formatUsdc(coverage)}.`,
      confirmed: false,
    }
  } catch {
    return { summary: 'AgentCover is set, but quote is not available yet.', confirmed: false }
  }
}

function partsFromBreakdown(row: readonly bigint[]): ScoreParts {
  return {
    initial: row[0],
    payments: row[1],
    loans: row[2],
    funding: row[3],
    collateral: row[4],
    aum: row[5],
    total: row[6],
  }
}

async function readCount(
  cover: Address,
  agent: Address,
  functionName:
    | 'paymentCount'
    | 'paymentVolume'
    | 'repaidOnTime'
    | 'repaidLate'
    | 'defaults'
    | 'monthsSeen'
    | 'monthsFundedOnTime'
    | 'collateralOf',
): Promise<bigint> {
  return publicClient.readContract({
    address: cover,
    abi: countersAbi,
    functionName,
    args: [agent],
  })
}

async function scoreFromPublicViews(cover: Address, agent: Address): Promise<string> {
  const profile = await publicClient.readContract({
    address: cover,
    abi: countersAbi,
    functionName: 'profiles',
    args: [agent],
  })
  if (!profile[3]) return 'Lucho is not underwritten on AgentCover yet.'
  let assets = 0n
  try {
    assets = await publicClient.readContract({
      address: cover,
      abi: agentCoverAumAbi,
      functionName: 'aumOf',
      args: [agent],
    })
  } catch {
    assets = 0n
  }
  const parts = scoreFromCounts({
    initial: profile[0],
    paymentCount: await readCount(cover, agent, 'paymentCount'),
    paymentVolume: await readCount(cover, agent, 'paymentVolume'),
    repaidOnTime: await readCount(cover, agent, 'repaidOnTime'),
    repaidLate: await readCount(cover, agent, 'repaidLate'),
    defaults: await readCount(cover, agent, 'defaults'),
    monthsSeen: await readCount(cover, agent, 'monthsSeen'),
    monthsFundedOnTime: await readCount(cover, agent, 'monthsFundedOnTime'),
    collateral: await readCount(cover, agent, 'collateralOf'),
    assets,
    creditLimit: profile[1],
  })
  return `${formatScore(parts)} Computed from the public counters. Assets under management ${formatUsdc(assets)}.`
}

export async function riskScore(): Promise<{ summary: string; confirmed: false }> {
  const cover = coverAddress()
  if (!cover) {
    return { summary: 'AgentCover is not configured. No score was read.', confirmed: false }
  }
  const agent = agentAddress()
  try {
    const row = await publicClient.readContract({
      address: cover,
      abi: agentCoverAumAbi,
      functionName: 'scoreBreakdown',
      args: [agent],
    })
    let assetsLine = ''
    try {
      const assets = await publicClient.readContract({
        address: cover,
        abi: agentCoverAumAbi,
        functionName: 'aumOf',
        args: [agent],
      })
      assetsLine = ` Assets under management ${formatUsdc(assets)}.`
    } catch {
      assetsLine = ' Assets under management is not available on this deployment.'
    }
    return { summary: `${formatScore(partsFromBreakdown(row))}${assetsLine}`, confirmed: false }
  } catch {
    try {
      return { summary: await scoreFromPublicViews(cover, agent), confirmed: false }
    } catch {
      return { summary: 'AgentCover is set, but the score views are not available yet.', confirmed: false }
    }
  }
}
