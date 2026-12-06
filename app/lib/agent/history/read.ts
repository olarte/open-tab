import 'server-only'

import { createPublicClient, http, isAddress, type Address, type PublicClient } from 'viem'
import { sepolia } from 'viem/chains'
import { config } from '@/lib/config'
import { durableJsonStore } from '@/lib/persist'
import {
  checkoutDeployBlock,
  ENOUGH_PURCHASES,
  findDeployBlock,
  sepoliaRpcUrls,
  walkChunks,
} from './scan'
import { decodePurchaseLog, sortPurchasesNewestFirst, type Purchase } from './decode'

export type PurchaseLoad = { purchases: Purchase[]; error?: string }

const SUCCESS_MS = 60_000
const ERROR_MS = 5_000
const READ_BUDGET_MS = 10_000

let memory: { key: string; at: number; ttl: number; value: PurchaseLoad } | null = null
let errorHold: { at: number; value: PurchaseLoad } | null = null
const deployBlocks = new Map<string, bigint>()

type Packed = {
  at: number
  checkout: string
  family: string
  purchases: Array<Omit<Purchase, 'amount' | 'fees' | 'blockNumber'> & {
    amount: string
    fees: string
    blockNumber: string | null
  }>
}

function clients(): PublicClient[] {
  return sepoliaRpcUrls().map((url) => createPublicClient({
    chain: sepolia,
    transport: http(url, { timeout: 8_000, retryCount: 0 }),
  }))
}

async function firstRpc<T>(list: PublicClient[], run: (client: PublicClient) => Promise<T>): Promise<T> {
  let last: unknown
  for (const client of list) {
    try {
      return await run(client)
    } catch (error) {
      last = error
    }
  }
  throw last instanceof Error ? last : new Error('Sepolia RPC failed')
}

function cacheKey(checkout: string, family: string): string {
  return `purchases:${checkout.toLowerCase()}:${family.toLowerCase()}`
}

function pack(checkout: string, family: string, purchases: Purchase[]): Packed {
  return {
    at: Date.now(),
    checkout: checkout.toLowerCase(),
    family: family.toLowerCase(),
    purchases: purchases.map((row) => ({
      ...row,
      amount: row.amount.toString(),
      fees: row.fees.toString(),
      blockNumber: row.blockNumber?.toString() ?? null,
    })),
  }
}

function unpack(value: unknown, checkout: string, family: string): PurchaseLoad | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Packed
  if (row.checkout !== checkout.toLowerCase() || row.family !== family.toLowerCase()) return null
  if (typeof row.at !== 'number' || Date.now() - row.at > SUCCESS_MS) return null
  if (!Array.isArray(row.purchases)) return null
  const purchases: Purchase[] = []
  for (const item of row.purchases) {
    if (!item || typeof item.amount !== 'string' || typeof item.fees !== 'string') return null
    purchases.push({
      ...item,
      amount: BigInt(item.amount),
      fees: BigInt(item.fees),
      blockNumber: item.blockNumber == null ? null : BigInt(item.blockNumber),
    })
  }
  return { purchases }
}

async function readShared(key: string): Promise<unknown | null> {
  const store = durableJsonStore()
  if (!store) return null
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      store.read(key).catch(() => null),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), 1_500)
      }),
    ])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

async function writeShared(key: string, value: unknown): Promise<void> {
  const store = durableJsonStore()
  if (!store) return
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    await Promise.race([
      store.update(key, () => value).catch(() => undefined),
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, 1_500)
      }),
    ])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

function remember(key: string, value: PurchaseLoad): void {
  if (value.error) {
    errorHold = { at: Date.now(), value }
    return
  }
  errorHold = null
  memory = { key, at: Date.now(), ttl: SUCCESS_MS, value }
}

function logError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error)
  if (/pruned|block range|maximum block/i.test(message)) {
    return 'The Sepolia node refused that payment log range. Try again in a moment.'
  }
  if (/timeout|aborted|timed out/i.test(message)) {
    return 'Reading Checkout payments timed out. Try again in a moment.'
  }
  if (/no code/i.test(message)) return 'Checkout has no code at that address.'
  return 'Could not read Checkout payments just now.'
}

async function deployBlock(list: PublicClient[], checkout: Address, latest: bigint): Promise<bigint> {
  const hinted = checkoutDeployBlock(checkout)
  if (hinted != null) return hinted
  const known = deployBlocks.get(checkout.toLowerCase())
  if (known != null) return known
  const shared = await readShared(`checkout-deploy:${checkout.toLowerCase()}`)
  if (shared && typeof shared === 'object' && 'block' in shared && typeof shared.block === 'string' && /^\d+$/.test(shared.block)) {
    const block = BigInt(shared.block)
    deployBlocks.set(checkout.toLowerCase(), block)
    return block
  }
  const block = await findDeployBlock(latest, async (height) => {
    const code = await firstRpc(list, (client) => client.getCode({ address: checkout, blockNumber: height }))
    return Boolean(code && code !== '0x')
  })
  deployBlocks.set(checkout.toLowerCase(), block)
  await writeShared(`checkout-deploy:${checkout.toLowerCase()}`, { block: block.toString() })
  return block
}

async function readPurchases(): Promise<PurchaseLoad> {
  const checkout = config.contracts.checkout
  if (!isAddress(checkout)) return { purchases: [], error: 'Checkout address is not set.' }
  if (errorHold && Date.now() - errorHold.at < ERROR_MS) return errorHold.value
  const deadline = Date.now() + READ_BUDGET_MS
  const list = clients()
  try {
    const family = (await firstRpc(list, (client) => client.getEnsAddress({ name: config.ens.household })).catch(() => null)
      ?? config.bloxchain.basicAccount).toLowerCase()
    const key = cacheKey(checkout, family)
    if (memory && memory.key === key && Date.now() - memory.at < memory.ttl) return memory.value
    const shared = unpack(await readShared(key), checkout, family)
    if (shared) {
      remember(key, shared)
      return shared
    }
    const latest = await firstRpc(list, (client) => client.getBlockNumber())
    const start = await deployBlock(list, checkout, latest)
    const found: Purchase[] = []
    const walked = await walkChunks({
      latest,
      start: start > latest ? latest : start,
      enough: ENOUGH_PURCHASES,
      deadline,
      onChunk: async (from, to) => {
        const logs = await firstRpc(list, (client) => client.getLogs({
          address: checkout,
          fromBlock: from,
          toBlock: to,
        }))
        const rows = logs
          .map((log) => decodePurchaseLog({
            topics: log.topics,
            data: log.data,
            blockNumber: log.blockNumber ?? null,
            transactionHash: log.transactionHash ?? null,
          }))
          .filter((row): row is Purchase => row !== null)
          .filter((row) => row.family.toLowerCase() === family)
        found.push(...rows)
        return rows.length
      },
    })
    const blocks = [...new Set(found.map((row) => row.blockNumber).filter((n): n is bigint => n != null))]
    const times = new Map<string, number>()
    await Promise.all(blocks.map(async (blockNumber) => {
      if (Date.now() >= deadline) return
      try {
        const block = await firstRpc(list, (client) => client.getBlock({ blockNumber }))
        times.set(blockNumber.toString(), Number(block.timestamp))
      } catch {
        // A missing timestamp stays null and is left out of "likely due".
      }
    }))
    for (const purchase of found) {
      if (purchase.blockNumber == null) continue
      purchase.timestamp = times.get(purchase.blockNumber.toString()) ?? null
    }
    const value: PurchaseLoad = { purchases: sortPurchasesNewestFirst(found) }
    if (walked === 'time' && value.purchases.length === 0) {
      const timed: PurchaseLoad = { purchases: [], error: 'Reading Checkout payments timed out. Try again in a moment.' }
      remember(key, timed)
      return timed
    }
    remember(key, value)
    await writeShared(key, pack(checkout, family, value.purchases))
    return value
  } catch (error) {
    const value = { purchases: [], error: logError(error) }
    remember(cacheKey(checkout, 'error'), value)
    return value
  }
}

export async function loadPurchases(): Promise<PurchaseLoad> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      readPurchases(),
      new Promise<PurchaseLoad>((resolve) => {
        timer = setTimeout(() => {
          resolve({ purchases: [], error: 'Reading Checkout payments timed out. Try again in a moment.' })
        }, READ_BUDGET_MS + 2_000)
      }),
    ])
  } finally {
    if (timer) clearTimeout(timer)
  }
}
