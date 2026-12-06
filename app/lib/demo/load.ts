import { createPublicClient, http, zeroAddress, type Address, type Hex, type PublicClient } from 'viem'
import { sepolia } from 'viem/chains'
import { sepoliaRpcUrls } from '../agent/history/scan'
import { agentCoverAbi } from '../contracts'
import { roundUpVaultAbi } from '../portfolio'
import {
  decodeDemoLog,
  eventIsForHousehold,
  type DemoEvent,
  type RawDemoLog,
} from './story'

export type DemoHeader = {
  score: bigint | null
  maxCover: bigint | null
  poolAssets: bigint | null
  premiums: bigint | null
  shareAssets: bigint | null
  shareShares: bigint | null
  tab: bigint | null
  saved: bigint | null
}

export type DemoSource = {
  getBlockNumber?: () => Promise<bigint>
  getLogs: (args: { address: Address; fromBlock: bigint; toBlock: bigint }) => Promise<RawDemoLog[]>
  getBlock?: (blockNumber: bigint) => Promise<{
    timestamp: bigint
    transactions: Array<{ hash: Hex; from: Address; to: Address | null; input: Hex }>
  }>
  getTransactionReceipt?: (hash: Hex) => Promise<{ status: 'success' | 'reverted' }>
  call?: (tx: { to: Address; data: Hex; account: Address }) => Promise<unknown>
  readContract?: (args: { address: Address; abi: readonly unknown[]; functionName: string; args?: readonly unknown[] }) => Promise<unknown>
}

const maxCoverAbi = [
  {
    inputs: [{ name: 'agent', type: 'address' }],
    name: 'maxCoverageOf',
    outputs: [{ type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const

const activeLoanAbi = [
  {
    inputs: [{ name: 'family', type: 'address' }],
    name: 'getActiveLoan',
    outputs: [
      { name: 'loanId', type: 'uint256' },
      {
        name: 'loan',
        type: 'tuple',
        components: [
          { name: 'id', type: 'uint256' },
          { name: 'family', type: 'address' },
          { name: 'principal', type: 'uint256' },
          { name: 'insurancePremium', type: 'uint256' },
          { name: 'timestamp', type: 'uint256' },
          { name: 'dueDate', type: 'uint256' },
          { name: 'repaid', type: 'bool' },
          { name: 'defaulted', type: 'bool' },
          { name: 'coveredAgent', type: 'address' },
        ],
      },
    ],
    stateMutability: 'view',
    type: 'function',
  },
] as const

const shortLoanAbi = [
  {
    inputs: [{ name: 'family', type: 'address' }],
    name: 'getActiveLoan',
    outputs: [
      { name: 'loanId', type: 'uint256' },
      {
        name: 'loan',
        type: 'tuple',
        components: [
          { name: 'id', type: 'uint256' },
          { name: 'family', type: 'address' },
          { name: 'principal', type: 'uint256' },
          { name: 'insurancePremium', type: 'uint256' },
          { name: 'timestamp', type: 'uint256' },
          { name: 'dueDate', type: 'uint256' },
          { name: 'repaid', type: 'bool' },
          { name: 'defaulted', type: 'bool' },
        ],
      },
    ],
    stateMutability: 'view',
    type: 'function',
  },
] as const

function usable(address: string | null | undefined): address is Address {
  return Boolean(address) && address !== zeroAddress
}

async function firstSource<T>(sources: DemoSource[], run: (source: DemoSource) => Promise<T>): Promise<T> {
  let last: unknown
  for (const source of sources) {
    try {
      return await run(source)
    } catch (error) {
      last = error
    }
  }
  throw last instanceof Error ? last : new Error('Sepolia RPC failed')
}

export function demoSources(env: Record<string, string | undefined> = process.env): DemoSource[] {
  return sepoliaRpcUrls(env).map((url) => sourceFromClient(createPublicClient({
    chain: sepolia,
    transport: http(url, { timeout: 8_000, retryCount: 0 }),
  })))
}

export function sourceFromClient(client: PublicClient): DemoSource {
  return {
    getBlockNumber: () => client.getBlockNumber(),
    async getLogs(args) {
      return client.getLogs({
        address: args.address,
        fromBlock: args.fromBlock,
        toBlock: args.toBlock,
      })
    },
    async getBlock(blockNumber) {
      const block = await client.getBlock({ blockNumber, includeTransactions: true })
      return {
        timestamp: block.timestamp,
        transactions: block.transactions.map((tx) => ({
          hash: tx.hash,
          from: tx.from,
          to: tx.to,
          input: tx.input,
        })),
      }
    },
    async getTransactionReceipt(hash) {
      const receipt = await client.getTransactionReceipt({ hash })
      return { status: receipt.status }
    },
    async call(tx) {
      await client.call({ to: tx.to, data: tx.data, account: tx.account })
    },
    async readContract(args) {
      return client.readContract(args as never)
    },
  }
}

export async function collectDemoLogs(
  sources: DemoSource[],
  query: {
    fromBlock: bigint
    toBlock: bigint
    checkout: Address
    credit: Address
    cover: Address | null
    vault: Address | null
    household: string
    agent: string
  },
): Promise<DemoEvent[]> {
  const addresses = [query.checkout, query.credit, query.cover, query.vault].filter(usable)
  const logs = await firstSource(sources, async (source) => {
    const batches = await Promise.all(addresses.map((address) => source.getLogs({
      address,
      fromBlock: query.fromBlock,
      toBlock: query.toBlock,
    })))
    return batches.flat()
  })
  const events: DemoEvent[] = []
  for (const log of logs) {
    const event = decodeDemoLog(log)
    if (!event || !eventIsForHousehold(event, query.household, query.agent)) continue
    events.push(event)
  }
  events.sort((a, b) => (a.blockNumber < b.blockNumber ? -1 : a.blockNumber > b.blockNumber ? 1 : 0))
  return events
}

/** Fill missing log timestamps from the block header so the scanner can say "12s ago". */
export async function stampEvents(sources: DemoSource[], events: DemoEvent[]): Promise<void> {
  const missing = [...new Set(events.filter((event) => event.timestamp === null && event.blockNumber > 0n).map((event) => event.blockNumber))]
  if (missing.length === 0) return
  const times = new Map<bigint, number>()
  try {
    await firstSource(sources, async (source) => {
      if (!source.getBlock) throw new Error('block timestamp unavailable')
      for (const blockNumber of missing) {
        if (times.has(blockNumber)) continue
        const block = await source.getBlock(blockNumber)
        times.set(blockNumber, Number(block.timestamp))
      }
    })
  } catch {
    return
  }
  for (const event of events) {
    if (event.timestamp !== null) continue
    const time = times.get(event.blockNumber)
    if (time) event.timestamp = time
  }
}

export async function collectReverts(
  sources: DemoSource[],
  query: {
    fromBlock: bigint
    toBlock: bigint
    checkout: Address
    froms: Address[]
  },
): Promise<DemoEvent[]> {
  if (query.fromBlock > query.toBlock) return []
  return firstSource(sources, async (source) => {
    if (!source.getBlock || !source.getTransactionReceipt) return []
    const events: DemoEvent[] = []
    for (let blockNumber = query.fromBlock; blockNumber <= query.toBlock; blockNumber++) {
      const block = await source.getBlock(blockNumber)
      for (const tx of block.transactions) {
        if (!tx.to || tx.to.toLowerCase() !== query.checkout.toLowerCase()) continue
        if (!query.froms.some((from) => from.toLowerCase() === tx.from.toLowerCase())) continue
        const receipt = await source.getTransactionReceipt(tx.hash)
        if (receipt.status !== 'reverted') continue
        let reason = 'The policy rejected this payment.'
        if (source.call) {
          try {
            await source.call({ to: tx.to, data: tx.input, account: tx.from })
          } catch (error) {
            reason = error instanceof Error ? error.message : String(error)
          }
        }
        events.push({
          txHash: tx.hash,
          blockNumber,
          timestamp: Number(block.timestamp),
          name: 'Rejected',
          args: { reason },
        })
      }
    }
    return events
  })
}

function asBig(value: unknown): bigint | null {
  return typeof value === 'bigint' ? value : null
}

function loanPrincipal(value: unknown): bigint | null {
  const row = Array.isArray(value)
    ? { loanId: value[0], loan: value[1] }
    : value
  if (!row || typeof row !== 'object') return null
  const loanId = (row as { loanId?: unknown }).loanId
  const loan = (row as { loan?: { principal?: bigint; repaid?: boolean; defaulted?: boolean } }).loan
  if (typeof loanId !== 'bigint' || loanId === 0n) return 0n
  if (loan?.repaid || loan?.defaulted) return 0n
  return loan?.principal ?? 0n
}

export async function readDemoHeader(
  sources: DemoSource[],
  query: { cover: Address | null; credit: Address; vault: Address | null; household: Address; agent: Address },
): Promise<DemoHeader> {
  return firstSource(sources, async (source) => {
    const header: DemoHeader = {
      score: null,
      maxCover: null,
      poolAssets: null,
      premiums: null,
      shareAssets: null,
      shareShares: null,
      tab: null,
      saved: null,
    }
    if (!source.readContract) return header
    if (usable(query.cover)) {
      try {
        const pool = await source.readContract({ address: query.cover, abi: agentCoverAbi, functionName: 'poolView' })
        const assets = Array.isArray(pool) ? pool[0] : (pool as { assets?: bigint }).assets
        const shares = Array.isArray(pool) ? pool[1] : (pool as { shares?: bigint }).shares
        const premiums = Array.isArray(pool) ? pool[4] : (pool as { premiums?: bigint }).premiums
        header.poolAssets = asBig(assets)
        header.shareAssets = header.poolAssets
        header.shareShares = asBig(shares)
        header.premiums = asBig(premiums)
      } catch {
        // The pool view is missing on an older contract.
      }
      try {
        header.score = asBig(await source.readContract({
          address: query.cover,
          abi: agentCoverAbi,
          functionName: 'scoreOf',
          args: [query.agent],
        }))
      } catch {
        header.score = null
      }
      try {
        header.maxCover = asBig(await source.readContract({
          address: query.cover,
          abi: maxCoverAbi,
          functionName: 'maxCoverageOf',
          args: [query.agent],
        }))
      } catch {
        header.maxCover = null
      }
    }
    try {
      header.tab = loanPrincipal(await source.readContract({
        address: query.credit,
        abi: activeLoanAbi,
        functionName: 'getActiveLoan',
        args: [query.household],
      }))
    } catch {
      try {
        header.tab = loanPrincipal(await source.readContract({
          address: query.credit,
          abi: shortLoanAbi,
          functionName: 'getActiveLoan',
          args: [query.household],
        }))
      } catch {
        header.tab = null
      }
    }
    if (usable(query.vault)) {
      try {
        header.saved = asBig(await source.readContract({
          address: query.vault,
          abi: roundUpVaultAbi,
          functionName: 'savedChange',
          args: [query.household],
        }))
      } catch {
        header.saved = null
      }
    }
    return header
  })
}
