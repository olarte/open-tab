import { mockMerchants } from '../catalog'
import { paymentProcessedEvent, SHOPS } from '../agent/history/decode'
import {
  decodeEventLog,
  type Address,
  type Hex,
} from 'viem'
import { checkoutPortfolioAbi } from '../portfolio'

export const HOUSEHOLD = '0x99454470b56B3d17eC5386cd0eD71822e516C584'
export const LUCHO = '0xe2e75fF834e4a93A50452e4fa6531fe050aB73Eb'
/** AgentCover pool on Sepolia. Premiums from Covered land here. */
export const COMMUNITY_POOL = '0xD1B7Cf8D6fBfd42E25A9C413D62a110EafBcCEAd'
export const communityPoolUrl = `https://sepolia.etherscan.io/address/${COMMUNITY_POOL}`

const storefronts = mockMerchants.filter((merchant) => merchant.id === 'lacocina' || merchant.id === 'diapershop')

export const loanOpenedEvent = {
  type: 'event',
  name: 'LoanOpened',
  inputs: [
    { name: 'loanId', type: 'uint256', indexed: true },
    { name: 'family', type: 'address', indexed: true },
    { name: 'principal', type: 'uint256', indexed: false },
    { name: 'premium', type: 'uint256', indexed: false },
  ],
} as const

export const loanRepaidEvent = {
  type: 'event',
  name: 'LoanRepaid',
  inputs: [
    { name: 'loanId', type: 'uint256', indexed: true },
    { name: 'family', type: 'address', indexed: true },
    { name: 'amount', type: 'uint256', indexed: false },
  ],
} as const

export const coveredEvent = {
  type: 'event',
  name: 'Covered',
  inputs: [
    { name: 'loanId', type: 'uint256', indexed: true },
    { name: 'agent', type: 'address', indexed: true },
    { name: 'amount', type: 'uint256', indexed: false },
    { name: 'premium', type: 'uint256', indexed: false },
    { name: 'rateBps', type: 'uint256', indexed: false },
  ],
} as const

export const coverageReleasedEvent = {
  type: 'event',
  name: 'CoverageReleased',
  inputs: [
    { name: 'loanId', type: 'uint256', indexed: true },
    { name: 'agent', type: 'address', indexed: true },
    { name: 'onTime', type: 'bool', indexed: false },
  ],
} as const

export const underwritingSetEvent = {
  type: 'event',
  name: 'UnderwritingSet',
  inputs: [
    { name: 'agent', type: 'address', indexed: true },
    { name: 'initialScore', type: 'uint256', indexed: false },
    { name: 'creditLimit', type: 'uint256', indexed: false },
    { name: 'monthlyBudget', type: 'uint256', indexed: false },
  ],
} as const

export const defaultSettledEvent = {
  type: 'event',
  name: 'DefaultSettled',
  inputs: [
    { name: 'loanId', type: 'uint256', indexed: true },
    { name: 'agent', type: 'address', indexed: true },
    { name: 'loss', type: 'uint256', indexed: false },
    { name: 'collateralSlashed', type: 'uint256', indexed: false },
    { name: 'poolPaid', type: 'uint256', indexed: false },
  ],
} as const

export const agentUninsurableEvent = {
  type: 'event',
  name: 'AgentUninsurable',
  inputs: [
    { name: 'agent', type: 'address', indexed: true },
    { name: 'score', type: 'uint256', indexed: false },
  ],
} as const

export const roundUpEvent = {
  type: 'event',
  name: 'RoundUp',
  inputs: [
    { name: 'household', type: 'address', indexed: true },
    { name: 'payment', type: 'uint256', indexed: false },
    { name: 'change', type: 'uint256', indexed: false },
    { name: 'saved', type: 'uint256', indexed: false },
  ],
} as const

export const demoAbi = [
  ...checkoutPortfolioAbi,
  paymentProcessedEvent,
  loanOpenedEvent,
  loanRepaidEvent,
  coveredEvent,
  coverageReleasedEvent,
  underwritingSetEvent,
  defaultSettledEvent,
  agentUninsurableEvent,
  roundUpEvent,
] as const

export type DemoEvent = {
  txHash: Hex
  blockNumber: bigint
  timestamp: number | null
  name:
    | 'PaymentProcessed'
    | 'LoanOpened'
    | 'LoanRepaid'
    | 'Covered'
    | 'CoverageReleased'
    | 'UnderwritingSet'
    | 'DefaultSettled'
    | 'AgentUninsurable'
    | 'RoundUp'
    | 'Rejected'
  args: Record<string, unknown>
}

export type DemoStep = {
  id: string
  txHash: Hex
  blockNumber: bigint
  kind: string
  title: string
  detail: string
  amount: string | null
  party: string | null
  timestamp: number | null
  tone: 'ok' | 'bad'
  order: number
  href: string | null
}

export type DemoOrder = {
  id: string
  productId: string | null
  item: string
  store: string
  via: 'tab' | 'cash'
  time: number | null
  txHash: Hex
  blockNumber: bigint
}

export type LiveSnap = {
  score: bigint | null
  maxCover: bigint | null
  shareAssets: bigint | null
  shareShares: bigint | null
  previousScore: bigint | null
  previousShareAssets: bigint | null
  previousShareShares: bigint | null
}

export const emptySnap: LiveSnap = {
  score: null,
  maxCover: null,
  shareAssets: null,
  shareShares: null,
  previousScore: null,
  previousShareAssets: null,
  previousShareShares: null,
}

export type RawDemoLog = {
  address?: Address
  topics: readonly Hex[]
  data: Hex
  blockNumber?: bigint | null
  transactionHash?: Hex | null
}

function same(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase()
}

export function shopLabel(address: string): string | null {
  const found = SHOPS.find((shop) => same(shop.address, address))
  return found?.name ?? null
}

function norm(value: string): string {
  return value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim()
}

/** Match a payment description to a La Cocina or diaper-shop product. */
export function matchStoreItem(input: {
  description: string
  category: string | null
  merchant: string
}): { productId: string; name: string; store: string } | null {
  const text = norm(input.description)
  const cat = norm(input.category ?? '')
  const shop = shopLabel(input.merchant)
  const pool = shop
    ? storefronts.filter((merchant) => merchant.name === shop)
    : storefronts
  let best: { productId: string; name: string; store: string; score: number } | null = null
  for (const merchant of (pool.length > 0 ? pool : storefronts)) {
    for (const product of merchant.products) {
      const name = norm(product.name)
      const desc = norm(product.description ?? '')
      let score = 0
      if (text && name && (text.includes(name) || (text.length >= 4 && name.includes(text)))) score += 10
      if (text && desc && desc.length >= 8 && text.includes(desc)) score += 4
      for (const word of text.split(' ').filter((word) => word.length > 3)) {
        if (name.split(' ').includes(word)) score += 3
        else if (name.includes(word)) score += 2
        if (desc.includes(word)) score += 1
      }
      const productCat = product.category === 'restaurant' ? 'other' : product.category
      if (cat && (cat === product.category || cat === productCat || (cat === 'dinner' && product.category === 'restaurant'))) {
        score += 1
      }
      if (!best || score > best.score) {
        best = { productId: product.id, name: product.name, store: merchant.name, score }
      }
    }
  }
  if (!best || best.score < 4) return null
  return { productId: best.productId, name: best.name, store: best.store }
}

export function plainRevert(message: string): { title: string; detail: string } {
  const known: Array<[string, string]> = [
    ['Merchant not allowed for agent', 'This shop is not on Lucho’s list.'],
    ['Merchant not allowed', 'This shop is not on the household list.'],
    ['Category not allowed for agent', 'That category is not allowed for Lucho.'],
    ['Exceeds agent budget', 'This is over Lucho’s monthly budget.'],
    ['Exceeds agent credit cap', 'This is over Lucho’s credit limit.'],
    ['Exceeds monthly cap', 'This is over the household monthly cap.'],
    ['Exceeds credit limit', 'This is over the credit limit.'],
    ['Order requires approval', 'This amount needs a household approval first.'],
    ['Active loan exists', 'A tab is already open.'],
    ['Uninsurable', 'AgentCover will not cover this tab.'],
    ['Insufficient pool balance', 'The credit pool cannot fund this tab.'],
    ['Agent not active', 'Lucho is not an active agent on this household.'],
  ]
  for (const [needle, detail] of known) {
    if (message.includes(needle)) return { title: 'Policy blocked', detail }
  }
  const quoted = message.match(/reason string ['"]([^'"]+)['"]/)
  if (quoted) return { title: 'Policy blocked', detail: quoted[1] }
  return { title: 'Policy blocked', detail: 'The policy rejected this payment.' }
}

/** USDC from base units. Amounts under one cent keep enough decimals to stay visible. */
export function formatDemoUsdc(amount: bigint): string {
  const sign = amount < 0n ? '-' : ''
  const value = amount < 0n ? -amount : amount
  const whole = value / 1_000000n
  const frac = value % 1_000000n
  if (whole === 0n && frac > 0n && frac < 10_000n) {
    if (frac >= 100n) {
      const places = (frac / 100n).toString().padStart(4, '0')
      return `${sign}$${whole.toString()}.${places}`
    }
    return `${sign}$${whole.toString()}.${frac.toString().padStart(6, '0')}`
  }
  if (frac % 10_000n === 0n) {
    const cents = (frac / 10_000n).toString().padStart(2, '0')
    return `${sign}$${whole.toString()}.${cents}`
  }
  const milli = (frac / 1_000n).toString().padStart(3, '0')
  return `${sign}$${whole.toString()}.${milli}`
}

function coveredDetail(covered: DemoEvent, live: LiveSnap): string {
  const premium = formatDemoUsdc(argBig(covered, 'premium'))
  const tab = formatDemoUsdc(argBig(covered, 'amount'))
  const balance = live.shareAssets === null ? '' : ` Community pool: ${formatDemoUsdc(live.shareAssets)}.`
  return `Premium ${premium} paid into the community pool (AgentCover). Tab of ${tab} insured.${balance}`
}

export function formatShare(assets: bigint, shares: bigint): string {
  if (shares === 0n) return '—'
  const scaled = (assets * 10_000n) / shares
  const whole = scaled / 10_000n
  const frac = (scaled % 10_000n).toString().padStart(4, '0')
  return `$${whole.toString()}.${frac}`
}

export function decodeDemoLog(log: RawDemoLog): DemoEvent | null {
  if (!log.transactionHash || log.topics.length === 0) return null
  try {
    const decoded = decodeEventLog({
      abi: demoAbi,
      data: log.data,
      topics: log.topics as [Hex, ...Hex[]],
    })
    const name = decoded.eventName
    if (
      name !== 'PaymentProcessed' &&
      name !== 'LoanOpened' &&
      name !== 'LoanRepaid' &&
      name !== 'Covered' &&
      name !== 'CoverageReleased' &&
      name !== 'UnderwritingSet' &&
      name !== 'DefaultSettled' &&
      name !== 'AgentUninsurable' &&
      name !== 'RoundUp'
    ) {
      return null
    }
    return {
      txHash: log.transactionHash,
      blockNumber: log.blockNumber ?? 0n,
      timestamp: null,
      name,
      args: decoded.args as unknown as Record<string, unknown>,
    }
  } catch {
    return null
  }
}

function argAddress(event: DemoEvent, key: string): string {
  const value = event.args[key]
  return typeof value === 'string' ? value : ''
}

function argBig(event: DemoEvent, key: string): bigint {
  const value = event.args[key]
  return typeof value === 'bigint' ? value : 0n
}

export function eventIsForHousehold(event: DemoEvent, household: string, agent: string): boolean {
  if (event.name === 'PaymentProcessed' || event.name === 'LoanOpened' || event.name === 'LoanRepaid' || event.name === 'RoundUp') {
    const who = event.name === 'RoundUp' ? argAddress(event, 'household') : argAddress(event, 'family')
    return same(who, household)
  }
  if (
    event.name === 'Covered' ||
    event.name === 'CoverageReleased' ||
    event.name === 'UnderwritingSet' ||
    event.name === 'DefaultSettled' ||
    event.name === 'AgentUninsurable'
  ) {
    return same(argAddress(event, 'agent'), agent)
  }
  return event.name === 'Rejected'
}

function categoryText(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const hex = value.startsWith('0x') ? value.slice(2) : value
  if (!hex || /^0+$/.test(hex)) return null
  let text = ''
  for (let i = 0; i < hex.length; i += 2) {
    const byte = Number.parseInt(hex.slice(i, i + 2), 16)
    if (byte === 0) break
    if (byte < 32 || byte > 126) return null
    text += String.fromCharCode(byte)
  }
  return text || null
}

function rateLabel(rateBps: bigint): string {
  const pct = (Number(rateBps) / 100).toFixed(2)
  return `${rateBps.toString()} bps (${pct}%)`
}

function shareWentUp(live: LiveSnap): boolean {
  if (
    live.shareAssets === null ||
    live.shareShares === null ||
    live.previousShareAssets === null ||
    live.previousShareShares === null ||
    live.shareShares === 0n ||
    live.previousShareShares === 0n
  ) {
    return false
  }
  return live.shareAssets * live.previousShareShares > live.previousShareAssets * live.shareShares
}

export function buildStory(events: DemoEvent[], live: LiveSnap = emptySnap): { steps: DemoStep[]; orders: DemoOrder[] } {
  const groups = new Map<string, DemoEvent[]>()
  const order: string[] = []
  for (const event of events) {
    const key = event.txHash
    if (!groups.has(key)) {
      groups.set(key, [])
      order.push(key)
    }
    groups.get(key)!.push(event)
  }
  const steps: DemoStep[] = []
  const orders: DemoOrder[] = []
  for (const hash of order) {
    const group = groups.get(hash)!
    const blockNumber = group.reduce((max, event) => (event.blockNumber > max ? event.blockNumber : max), 0n)
    const payment = group.find((event) => event.name === 'PaymentProcessed')
    const covered = group.find((event) => event.name === 'Covered')
    const opened = group.find((event) => event.name === 'LoanOpened')
    const roundup = group.find((event) => event.name === 'RoundUp')
    const repaid = group.find((event) => event.name === 'LoanRepaid')
    const released = group.find((event) => event.name === 'CoverageReleased')
    const rejected = group.find((event) => event.name === 'Rejected')
    const bound = group.find((event) => event.name === 'UnderwritingSet')
    const claim = group.find((event) => event.name === 'DefaultSettled')
    const dropped = group.find((event) => event.name === 'AgentUninsurable')
    const tx = hash as Hex
    const when = group.find((event) => event.timestamp !== null)?.timestamp ?? null
    const push = (
      kind: string,
      title: string,
      detail: string,
      amount: string | null,
      tone: 'ok' | 'bad',
      party: string | null = null,
      href: string | null = null,
    ) => {
      steps.push({
        id: `${hash}:${kind}:${steps.length}`,
        txHash: tx,
        blockNumber,
        kind,
        title,
        detail,
        amount,
        party,
        timestamp: when,
        tone,
        order: steps.length,
        href,
      })
    }

    if (rejected) {
      const reason = typeof rejected.args.reason === 'string' ? rejected.args.reason : ''
      const plain = plainRevert(reason)
      push('rejected', plain.title, plain.detail, null, 'bad')
      continue
    }

    if (payment) {
      const merchant = argAddress(payment, 'merchant')
      const description = typeof payment.args.description === 'string' ? payment.args.description : ''
      const category = categoryText(payment.args.category)
      const store = shopLabel(merchant) ?? 'Shop'
      const loanId = argBig(payment, 'loanId')
      push(
        'policy',
        'Policy check',
        `${store} is allowed, and ${formatDemoUsdc(argBig(payment, 'amount'))} fits the budget and the limit.`,
        formatDemoUsdc(argBig(payment, 'amount')),
        'ok',
        store,
      )
      if (covered) {
        const bits = [rateLabel(argBig(covered, 'rateBps'))]
        if (live.score !== null) bits.unshift(`Score ${live.score.toString()}`)
        if (live.maxCover !== null) bits.push(`max cover ${formatDemoUsdc(live.maxCover)}`)
        push('quote', 'Insurance quoted', bits.join(' · '), formatDemoUsdc(argBig(covered, 'premium')), 'ok', 'AgentCover')
        push(
          'premium',
          'Insurance Policy',
          coveredDetail(covered, live),
          formatDemoUsdc(argBig(covered, 'premium')),
          'ok',
          'AgentCover',
          communityPoolUrl,
        )
      }
      if (opened || loanId > 0n) {
        const principal = opened ? argBig(opened, 'principal') : argBig(payment, 'amount')
        push('tab', 'Tab opened', 'Credit drew this through drawForAgent.', formatDemoUsdc(principal), 'ok', 'Credit')
      }
      const item = description || category || 'Purchase'
      push('paid', 'Merchant paid', `${item}${category ? ` · ${category}` : ''} · ${store}`, formatDemoUsdc(argBig(payment, 'amount')), 'ok', store)
      const hit = matchStoreItem({ description, category, merchant })
      orders.push({
        id: `${hash}:order`,
        productId: hit?.productId ?? null,
        item: hit?.name ?? item,
        store: hit?.store ?? store,
        via: loanId > 0n || opened ? 'tab' : 'cash',
        time: payment.timestamp,
        txHash: tx,
        blockNumber,
      })
    } else if (covered) {
      push(
        'premium',
        'Insurance Policy',
        coveredDetail(covered, live),
        formatDemoUsdc(argBig(covered, 'premium')),
        'ok',
        'AgentCover',
        communityPoolUrl,
      )
    }

    if (!payment && bound) {
      push(
        'cover',
        'Insurance Policy',
        `Policy bound. Starting score ${argBig(bound, 'initialScore').toString()}. Cover limit ${formatDemoUsdc(argBig(bound, 'creditLimit'))}.`,
        formatDemoUsdc(argBig(bound, 'creditLimit')),
        'ok',
        'AgentCover',
      )
    }
    if (claim) {
      push(
        'claim',
        'Insurance Policy',
        `Claim settled. Loss ${formatDemoUsdc(argBig(claim, 'loss'))}. Pool paid ${formatDemoUsdc(argBig(claim, 'poolPaid'))}.`,
        formatDemoUsdc(argBig(claim, 'poolPaid')),
        'ok',
        'AgentCover',
      )
    }
    if (dropped) {
      push(
        'cover',
        'Insurance Policy',
        `Score ${argBig(dropped, 'score').toString()}. This agent is not insurable.`,
        null,
        'bad',
        'AgentCover',
      )
    }

    if (!payment && opened) {
      push('tab', 'Tab opened', 'Credit drew this through drawForAgent.', formatDemoUsdc(argBig(opened, 'principal')), 'ok', 'Credit')
    }
    if (roundup) {
      push('roundup', 'Round-up saved', 'Spare change went to the vault.', formatDemoUsdc(argBig(roundup, 'change')), 'ok', 'Savings vault')
    }
    if (repaid) {
      push('repaid', 'Tab repaid', 'The household paid the tab back.', formatDemoUsdc(argBig(repaid, 'amount')), 'ok', 'Household')
    }
    if (released) {
      const onTime = released.args.onTime === true
      push('released', 'Coverage released', onTime ? 'Repaid on time.' : 'The cover is closed.', null, 'ok', 'AgentCover')
      if (shareWentUp(live) && live.shareAssets !== null && live.shareShares !== null) {
        push('share', 'Pool share value up', `A share is now ${formatShare(live.shareAssets, live.shareShares)}.`, formatShare(live.shareAssets, live.shareShares), 'ok')
      } else if (live.shareAssets !== null && live.shareShares !== null && live.shareShares > 0n) {
        push('share', 'Pool share value', `A share is ${formatShare(live.shareAssets, live.shareShares)}.`, formatShare(live.shareAssets, live.shareShares), 'ok')
      }
      if (live.score !== null && live.previousScore !== null && live.score > live.previousScore) {
        push('score', 'Score up', `${live.previousScore.toString()} to ${live.score.toString()}.`, live.score.toString(), 'ok')
      } else if (live.score !== null) {
        push('score', 'Score', `Lucho’s score is ${live.score.toString()}.`, live.score.toString(), 'ok')
      }
    }
  }
  return { steps, orders }
}

/**
 * Scanner order: newest transaction first, and within a transaction the last
 * row of the story first. A tab then reads Round-up saved, then Merchant paid.
 */
export function newestFirst(steps: DemoStep[]): DemoStep[] {
  const groups: DemoStep[][] = []
  for (const step of steps) {
    const last = groups[groups.length - 1]
    if (last && last[0].txHash === step.txHash) last.push(step)
    else groups.push([step])
  }
  return groups.reverse().flatMap((group) => group.slice().reverse())
}

/** Shorten 0x1234…abcd for a scanner row. */
export function shortHash(hash: string): string {
  if (hash.length < 12) return hash
  return `${hash.slice(0, 6)}…${hash.slice(-4)}`
}

/** Age of a unix-second timestamp, as in "12s ago". */
export function relativeAge(timestamp: number | null, nowMs: number): string {
  if (timestamp === null || !Number.isFinite(timestamp)) return '—'
  const delta = Math.max(0, Math.floor(nowMs / 1000 - timestamp))
  if (delta < 60) return `${delta}s ago`
  if (delta < 3600) return `${Math.floor(delta / 60)}m ago`
  if (delta < 86400) return `${Math.floor(delta / 3600)}h ago`
  return `${Math.floor(delta / 86400)}d ago`
}

const SCANNER_BADGE: Record<string, string> = {
  policy: 'Policy Check',
  rejected: 'Policy Check',
  quote: 'Insurance Quote',
  premium: 'Insurance Policy',
  cover: 'Insurance Policy',
  claim: 'Insurance Policy',
  released: 'Insurance Policy',
  tab: 'Tab Opened',
  paid: 'Merchant Paid',
  roundup: 'Round-up Saved',
  repaid: 'Tab Repaid',
  share: 'Pool Share',
  score: 'Score Update',
}

export function scannerBadge(kind: string): string {
  return SCANNER_BADGE[kind] ?? kind
}

export type RoundupSave = {
  id: string
  txHash: Hex
  amount: string
  purchase: string | null
  timestamp: number | null
}

/** Spare change saved on Sepolia, paired with the purchase in the same transaction when it is there. */
export function roundupSaves(events: DemoEvent[]): RoundupSave[] {
  const groups = new Map<string, DemoEvent[]>()
  const order: string[] = []
  for (const event of events) {
    if (!groups.has(event.txHash)) {
      groups.set(event.txHash, [])
      order.push(event.txHash)
    }
    groups.get(event.txHash)!.push(event)
  }
  const rows: RoundupSave[] = []
  for (const hash of order) {
    const group = groups.get(hash)!
    const roundup = group.find((event) => event.name === 'RoundUp')
    if (!roundup) continue
    const payment = group.find((event) => event.name === 'PaymentProcessed')
    const description = typeof payment?.args.description === 'string' ? payment.args.description : ''
    const merchant = payment ? shopLabel(typeof payment.args.merchant === 'string' ? payment.args.merchant : '') : null
    const purchase = [description, merchant].filter(Boolean).join(' · ') || null
    rows.push({
      id: `${hash}:roundup`,
      txHash: hash as Hex,
      amount: formatDemoUsdc(argBig(roundup, 'change')),
      purchase,
      timestamp: roundup.timestamp,
    })
  }
  return rows
}
