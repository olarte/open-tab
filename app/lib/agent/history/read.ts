import 'server-only'

import { isAddress, type Address } from 'viem'
import { config } from '@/lib/config'
import { publicClient, resolveHouseholdAddress } from '@/lib/lucho/chain'
import { decodePurchaseLog, sortPurchasesNewestFirst, type Purchase } from './decode'

export type PurchaseLoad = { purchases: Purchase[]; error?: string }

const SUCCESS_MS = 45_000
const ERROR_MS = 5_000

let cache: { at: number; ttl: number; value: PurchaseLoad } | null = null

async function familyAddress(): Promise<Address> {
  const resolved = await resolveHouseholdAddress()
  if (resolved) return resolved
  return config.bloxchain.basicAccount
}

export async function loadPurchases(): Promise<PurchaseLoad> {
  if (cache && Date.now() - cache.at < cache.ttl) return cache.value
  const value = await readPurchases()
  cache = { at: Date.now(), ttl: value.error ? ERROR_MS : SUCCESS_MS, value }
  return value
}

async function readPurchases(): Promise<PurchaseLoad> {
  const checkout = config.contracts.checkout
  if (!isAddress(checkout)) {
    return { purchases: [], error: 'Checkout address is not set.' }
  }
  try {
    const family = (await familyAddress()).toLowerCase()
    const latest = await publicClient.getBlockNumber()
    const span = 200_000n
    const fromBlock = latest > span ? latest - span : 0n
    const logs = await publicClient.getLogs({
      address: checkout,
      fromBlock,
      toBlock: latest,
      blockRange: 49_000n,
    })
    const decoded = logs
      .map((log) => decodePurchaseLog({
        topics: log.topics,
        data: log.data,
        blockNumber: log.blockNumber ?? null,
        transactionHash: log.transactionHash ?? null,
      }))
      .filter((row): row is Purchase => row !== null)
      .filter((row) => row.family.toLowerCase() === family)

    const blocks = [...new Set(decoded.map((row) => row.blockNumber).filter((n): n is bigint => n != null))]
    const times = new Map<string, number>()
    await Promise.all(blocks.map(async (blockNumber) => {
      try {
        const block = await publicClient.getBlock({ blockNumber })
        times.set(blockNumber.toString(), Number(block.timestamp))
      } catch {
        // A missing timestamp stays null and is left out of "likely due".
      }
    }))
    for (const purchase of decoded) {
      if (purchase.blockNumber == null) continue
      purchase.timestamp = times.get(purchase.blockNumber.toString()) ?? null
    }
    return { purchases: sortPurchasesNewestFirst(decoded) }
  } catch {
    return { purchases: [], error: 'Could not read Checkout payments just now.' }
  }
}
