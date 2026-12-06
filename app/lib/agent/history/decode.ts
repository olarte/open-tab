import { mockMerchants } from '../../catalog'
import { checkoutPortfolioAbi } from '../../portfolio'
import { bytes32Text } from '../categories'
import {
  decodeEventLog,
  encodeEventTopics,
  keccak256,
  toBytes,
  zeroHash,
  type Hex,
} from 'viem'

/**
 * Checkout payment logs.
 * Current event (v3): PaymentProcessed(uint256 indexed paymentId, bytes32 indexed orderId,
 *   address indexed family, address merchant, uint256 amount, uint256 fees, uint256 loanId).
 * Expected once category lands, without editing that contract from this branch:
 *   the same event plus (bytes32 category, string item), or plus (string category, string item).
 * Topic0 tells the shapes apart. A missing category falls back to the shop catalog.
 */

export const paymentProcessedEvent = {
  type: 'event',
  name: 'PaymentProcessed',
  inputs: [
    { name: 'paymentId', type: 'uint256', indexed: true },
    { name: 'orderId', type: 'bytes32', indexed: true },
    { name: 'family', type: 'address', indexed: true },
    { name: 'merchant', type: 'address', indexed: false },
    { name: 'amount', type: 'uint256', indexed: false },
    { name: 'fees', type: 'uint256', indexed: false },
    { name: 'loanId', type: 'uint256', indexed: false },
  ],
} as const

export const paymentWithHashCategoryEvent = {
  type: 'event',
  name: 'PaymentProcessed',
  inputs: [
    ...paymentProcessedEvent.inputs,
    { name: 'category', type: 'bytes32', indexed: false },
    { name: 'item', type: 'string', indexed: false },
  ],
} as const

export const paymentWithStringCategoryEvent = {
  type: 'event',
  name: 'PaymentProcessed',
  inputs: [
    ...paymentProcessedEvent.inputs,
    { name: 'category', type: 'string', indexed: false },
    { name: 'item', type: 'string', indexed: false },
  ],
} as const

function eventTopic(abi: readonly unknown[]): Hex {
  const topics = encodeEventTopics({
    abi,
    eventName: 'PaymentProcessed',
  } as never) as readonly (Hex | readonly Hex[] | null | undefined)[]
  const topic = topics[0]
  if (typeof topic !== 'string') throw new Error('PaymentProcessed topic missing')
  return topic
}

const TOPIC_CURRENT = eventTopic([paymentProcessedEvent])
const TOPIC_HASH = eventTopic([paymentWithHashCategoryEvent])
const TOPIC_STRING = eventTopic([paymentWithStringCategoryEvent])
/** Live Checkout event: indexed category word, plus a description. */
const TOPIC_ITEM = eventTopic(checkoutPortfolioAbi)

export const SHOPS = [
  {
    address: '0xbFcE497d5EA09639473c162315cec41Eae441b3D',
    name: 'Diaper Shop',
    ens: 'diapershop.opentab.eth',
    category: 'diapers',
  },
  {
    address: '0xE6d65EF97203d46d2ca95446344A036C7969AD31',
    name: 'La Cocina',
    ens: 'lacocina.opentab.eth',
    category: 'dinner',
  },
] as const

const CATEGORY_NAMES = ['diapers', 'dinner', 'groceries', 'restaurant', 'wipes', 'formula']

export type Purchase = {
  paymentId: string
  family: string
  merchant: string
  merchantLabel: string
  amount: bigint
  fees: bigint
  loanId: string
  category: string | null
  item: string | null
  blockNumber: bigint | null
  timestamp: number | null
  txHash: Hex | null
}

export type RawLog = {
  topics: readonly Hex[]
  data: Hex
  blockNumber?: bigint | null
  transactionHash?: Hex | null
}

export function canonicalCategory(value: string): string {
  const v = value.trim().toLowerCase()
  if (['restaurant', 'tacos', 'taco', 'meal', 'cena', 'dinner', 'comida'].includes(v)) return 'dinner'
  if (['diaper', 'diapers', 'pañal', 'pañales', 'panal', 'panales'].includes(v)) return 'diapers'
  if (['grocery', 'groceries', 'despensa', 'mandado'].includes(v)) return 'groceries'
  return v
}

export const TYPICAL_INTERVAL_DAYS: Record<string, number> = {
  diapers: 14,
  groceries: 7,
  dinner: 3,
}

function shopFor(address: string) {
  return SHOPS.find((shop) => shop.address.toLowerCase() === address.toLowerCase()) ?? null
}

export function catalogItemsForMerchant(address: string): string[] {
  const shop = shopFor(address)
  if (!shop) return []
  const merchant = mockMerchants.find((row) => row.ensName === shop.ens)
  return merchant?.products.map((product) => product.name) ?? []
}

function categoryFromHash(hash: Hex): string | null {
  if (hash === zeroHash) return null
  for (const name of CATEGORY_NAMES) {
    if (keccak256(toBytes(name)) === hash) return canonicalCategory(name)
  }
  return null
}

function asBigint(value: unknown): bigint | null {
  return typeof value === 'bigint' ? value : null
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null
}

function decodeArgs(abi: readonly unknown[], log: RawLog): Record<string, unknown> | null {
  try {
    const decoded = decodeEventLog({
      abi: abi as never,
      data: log.data,
      topics: log.topics as [Hex, ...Hex[]],
    })
    const args = decoded.args as unknown
    if (!args || typeof args !== 'object' || Array.isArray(args)) return null
    return args as Record<string, unknown>
  } catch {
    return null
  }
}

function toPurchase(args: Record<string, unknown>, log: RawLog, category: string | null, item: string | null): Purchase | null {
  const paymentId = asBigint(args.paymentId)
  const amount = asBigint(args.amount)
  const fees = asBigint(args.fees)
  const loanId = asBigint(args.loanId)
  const family = asString(args.family)
  const merchant = asString(args.merchant)
  if (paymentId === null || amount === null || fees === null || loanId === null || !family || !merchant) return null
  const shop = shopFor(merchant)
  return {
    paymentId: paymentId.toString(),
    family,
    merchant,
    merchantLabel: shop?.name ?? `${merchant.slice(0, 6)}…${merchant.slice(-4)}`,
    amount,
    fees,
    loanId: loanId.toString(),
    category: category ?? (shop ? shop.category : null),
    item,
    blockNumber: log.blockNumber ?? null,
    timestamp: null,
    txHash: log.transactionHash ?? null,
  }
}

function looksLikeAddressTopic(topic: Hex | undefined): boolean {
  return Boolean(topic && /^0x0{24}[0-9a-fA-F]{40}$/.test(topic) && !/^0x0{64}$/.test(topic))
}

function looksLikeSmallUint(topic: Hex | undefined): boolean {
  if (!topic) return false
  try {
    return BigInt(topic) <= 1_000_000n
  } catch {
    return false
  }
}

/**
 * The live event and the earlier hash-shaped guess share a topic0.
 * Live logs index orderId, family, and the category word.
 * The guess indexed paymentId, orderId, and family, so its last topic is an address.
 */
function isHashShapedGuess(log: RawLog): boolean {
  return looksLikeAddressTopic(log.topics[3]) && looksLikeSmallUint(log.topics[1])
}

export function decodePurchaseLog(log: RawLog): Purchase | null {
  const topic = log.topics[0]
  if (!topic) return null
  if (topic === TOPIC_CURRENT) {
    const args = decodeArgs([paymentProcessedEvent], log)
    return args ? toPurchase(args, log, null, null) : null
  }
  if (topic === TOPIC_HASH && isHashShapedGuess(log)) {
    const args = decodeArgs([paymentWithHashCategoryEvent], log)
    if (!args) return null
    const hash = asString(args.category) as Hex | null
    const category = hash ? categoryFromHash(hash) : null
    const item = asString(args.item)
    return toPurchase(args, log, category, item)
  }
  if (topic === TOPIC_ITEM) {
    const args = decodeArgs(checkoutPortfolioAbi, log)
    if (!args) return null
    const raw = asString(args.category) as Hex | null
    const text = raw ? bytes32Text(raw) : null
    const category = text ? canonicalCategory(text) : raw ? categoryFromHash(raw) : null
    return toPurchase(args, log, category, asString(args.description))
  }
  if (topic === TOPIC_STRING) {
    const args = decodeArgs([paymentWithStringCategoryEvent], log)
    if (!args) return null
    const raw = asString(args.category)
    return toPurchase(args, log, raw ? canonicalCategory(raw) : null, asString(args.item))
  }
  return null
}

export function sortPurchasesNewestFirst(purchases: Purchase[]): Purchase[] {
  return [...purchases].sort((a, b) => {
    const ta = a.timestamp ?? 0
    const tb = b.timestamp ?? 0
    if (ta !== tb) return tb - ta
    const ba = a.blockNumber ?? 0n
    const bb = b.blockNumber ?? 0n
    if (ba !== bb) return ba > bb ? -1 : 1
    return Number(BigInt(b.paymentId) - BigInt(a.paymentId))
  })
}

export function purchaseMatches(purchase: Purchase, query: { category?: string; item?: string }): boolean {
  const category = query.category ? canonicalCategory(query.category) : ''
  const item = query.item?.trim().toLowerCase() ?? ''
  if (!category && !item) return true
  const purchaseCategory = purchase.category ? canonicalCategory(purchase.category) : ''
  if (category && purchaseCategory === category) {
    return item ? itemMatches(purchase, item) : true
  }
  if (category && !item) return false
  return itemMatches(purchase, item || category)
}

function itemMatches(purchase: Purchase, needle: string): boolean {
  if (!needle) return true
  const canon = canonicalCategory(needle)
  if (purchase.category && canonicalCategory(purchase.category) === canon) return true
  if (purchase.item?.toLowerCase().includes(needle)) return true
  if (purchase.merchantLabel.toLowerCase().includes(needle)) return true
  return catalogItemsForMerchant(purchase.merchant).some((name) => name.toLowerCase().includes(needle))
}

export type DueEssential = {
  category: string
  daysSince: number
  intervalDays: number
  lastAt: number
}

export function essentialsDue(purchases: Purchase[], nowSec = Math.floor(Date.now() / 1000)): DueEssential[] {
  const latest = new Map<string, number>()
  for (const purchase of purchases) {
    if (!purchase.category || purchase.timestamp == null) continue
    const category = canonicalCategory(purchase.category)
    if (!TYPICAL_INTERVAL_DAYS[category]) continue
    const prev = latest.get(category)
    if (prev == null || purchase.timestamp > prev) latest.set(category, purchase.timestamp)
  }
  const due: DueEssential[] = []
  for (const [category, lastAt] of latest) {
    const intervalDays = TYPICAL_INTERVAL_DAYS[category]
    const daysSince = Math.floor((nowSec - lastAt) / 86_400)
    if (daysSince >= intervalDays) due.push({ category, daysSince, intervalDays, lastAt })
  }
  return due.sort((a, b) => b.daysSince - a.daysSince)
}

export function dueSummary(due: DueEssential[]): string[] {
  return due.map((row) => `${row.category} (last purchase ${row.daysSince} days ago, usual every ${row.intervalDays})`)
}

/** Mexico City is UTC−6 year round. */
export function mexicoCityMonthStart(now = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Mexico_City',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(now)
  const year = parts.find((part) => part.type === 'year')?.value
  const month = parts.find((part) => part.type === 'month')?.value
  return Math.floor(new Date(`${year}-${month}-01T00:00:00-06:00`).getTime() / 1000)
}

/** Calendar day in Mexico City, as YYYY-MM-DD. */
export function mexicoCityDate(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Mexico_City',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

function calendarDayNumber(key: string): number {
  const [year, month, day] = key.split('-').map(Number)
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000)
}

/** Relative wording the model should repeat instead of guessing from an ISO timestamp. */
export function purchaseWhen(timestampSec: number, nowSec = Math.floor(Date.now() / 1000)): { daysAgo: number; relative: string } {
  const daysAgo = calendarDayNumber(mexicoCityDate(new Date(nowSec * 1000))) - calendarDayNumber(mexicoCityDate(new Date(timestampSec * 1000)))
  if (daysAgo <= 0) return { daysAgo: 0, relative: 'today' }
  if (daysAgo === 1) return { daysAgo: 1, relative: 'yesterday' }
  return { daysAgo, relative: `${daysAgo} days ago` }
}

export function mexicoCityMonthKey(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Mexico_City',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(now)
  const year = parts.find((part) => part.type === 'year')?.value
  const month = parts.find((part) => part.type === 'month')?.value
  return `${year}-${month}`
}
