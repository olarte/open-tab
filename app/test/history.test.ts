import assert from 'node:assert/strict'
import { test } from 'node:test'
import { encodeAbiParameters, encodeEventTopics, keccak256, pad, stringToHex, toBytes, zeroHash, type Hex } from 'viem'
import { checkoutPortfolioAbi } from '../lib/portfolio'
import { bytes32Text, categoryBytes32, paymentCategory } from '../lib/agent/categories'
import {
  decodePurchaseLog,
  essentialsDue,
  paymentProcessedEvent,
  paymentWithHashCategoryEvent,
  paymentWithStringCategoryEvent,
  purchaseMatches,
  purchaseWhen,
  type Purchase,
} from '../lib/agent/history/decode'
import { luchoInstructions } from '../lib/agent/persona'

const family = '0x99454470b56B3d17eC5386cd0eD71822e516C584'
const diapers = '0xbFcE497d5EA09639473c162315cec41Eae441b3D'
const cocina = '0xE6d65EF97203d46d2ca95446344A036C7969AD31'

function eventLog(
  abi: readonly unknown[],
  indexed: { paymentId: bigint; orderId: Hex; family: `0x${string}` },
  dataTypes: { type: string }[],
  dataValues: unknown[],
) {
  const topics = encodeEventTopics({
    abi,
    eventName: 'PaymentProcessed',
    args: indexed,
  } as never) as readonly (Hex | readonly Hex[] | null)[]
  return decodePurchaseLog({
    topics: topics.filter((topic): topic is Hex => typeof topic === 'string'),
    data: encodeAbiParameters(dataTypes, dataValues as never),
    blockNumber: 1n,
    transactionHash: zeroHash,
  })
}

test('the current payment event falls back to the shop catalog', () => {
  const purchase = eventLog(
    [paymentProcessedEvent],
    { paymentId: 3n, orderId: zeroHash, family },
    [{ type: 'address' }, { type: 'uint256' }, { type: 'uint256' }, { type: 'uint256' }],
    [diapers, 500000n, 6500n, 0n],
  )
  assert.ok(purchase)
  assert.equal(purchase.category, 'diapers')
  assert.equal(purchase.merchantLabel, 'Diaper Shop')
  assert.equal(purchase.item, null)
  assert.equal(purchaseMatches(purchase, { category: 'diapers' }), true)
  assert.equal(purchaseMatches(purchase, { item: 'Huggies' }), true)
  assert.equal(purchaseMatches(purchase, { category: 'dinner' }), false)
})

test('a future event can carry a category hash and an item name', () => {
  const purchase = eventLog(
    [paymentWithHashCategoryEvent],
    { paymentId: 4n, orderId: zeroHash, family },
    [{ type: 'address' }, { type: 'uint256' }, { type: 'uint256' }, { type: 'uint256' }, { type: 'bytes32' }, { type: 'string' }],
    [diapers, 1_000000n, 0n, 0n, keccak256(toBytes('diapers')), 'Huggies size 3'],
  )
  assert.ok(purchase)
  assert.equal(purchase.category, 'diapers')
  assert.equal(purchase.item, 'Huggies size 3')
})

test('a future event can carry category and item as strings', () => {
  const purchase = eventLog(
    [paymentWithStringCategoryEvent],
    { paymentId: 5n, orderId: zeroHash, family },
    [{ type: 'address' }, { type: 'uint256' }, { type: 'uint256' }, { type: 'uint256' }, { type: 'string' }, { type: 'string' }],
    [cocina, 2_000000n, 0n, 1n, 'restaurant', 'tacos'],
  )
  assert.ok(purchase)
  assert.equal(purchase.category, 'dinner')
  assert.equal(purchase.item, 'tacos')
  assert.equal(purchaseMatches(purchase, { item: 'tacos' }), true)
})

test('the live payment event carries an indexed category and a description', () => {
  const category = pad(stringToHex('diapers'), { size: 32, dir: 'right' })
  const topics = encodeEventTopics({
    abi: checkoutPortfolioAbi,
    eventName: 'PaymentProcessed',
    args: { orderId: zeroHash, family, category },
  } as never) as readonly (Hex | readonly Hex[] | null)[]
  const purchase = decodePurchaseLog({
    topics: topics.filter((topic): topic is Hex => typeof topic === 'string'),
    data: encodeAbiParameters(
      [
        { type: 'uint256' },
        { type: 'address' },
        { type: 'uint256' },
        { type: 'uint256' },
        { type: 'uint256' },
        { type: 'string' },
      ],
      [9n, diapers, 1_000000n, 0n, 0n, 'Huggies size 3'],
    ),
    blockNumber: 2n,
    transactionHash: zeroHash,
  })
  assert.ok(purchase)
  assert.equal(purchase.category, 'diapers')
  assert.equal(purchase.item, 'Huggies size 3')
  assert.equal(purchase.paymentId, '9')
  assert.equal(paymentCategory('dinner'), 'other')
  assert.equal(bytes32Text(categoryBytes32('groceries')), 'groceries')
})

test('essentials are due after their usual interval', () => {
  const now = 1_700_000_000
  const purchases: Purchase[] = [
    {
      paymentId: '1',
      family,
      merchant: diapers,
      merchantLabel: 'Diaper Shop',
      amount: 1n,
      fees: 0n,
      loanId: '0',
      category: 'diapers',
      item: null,
      blockNumber: 1n,
      timestamp: now - 16 * 86_400,
      txHash: null,
    },
    {
      paymentId: '2',
      family,
      merchant: cocina,
      merchantLabel: 'La Cocina',
      amount: 1n,
      fees: 0n,
      loanId: '0',
      category: 'dinner',
      item: null,
      blockNumber: 2n,
      timestamp: now - 86_400,
      txHash: null,
    },
  ]
  const due = essentialsDue(purchases, now)
  assert.deepEqual(due.map((row) => row.category), ['diapers'])
  assert.equal(due[0].daysSince, 16)
})

test('purchase dates use Mexico City calendar days', () => {
  const now = Math.floor(Date.parse('2026-12-04T18:00:00Z') / 1000)
  assert.deepEqual(purchaseWhen(now, now), { daysAgo: 0, relative: 'today' })
  const lateYesterdayMexico = Math.floor(Date.parse('2026-12-04T05:30:00Z') / 1000)
  assert.deepEqual(purchaseWhen(lateYesterdayMexico, now), { daysAgo: 1, relative: 'yesterday' })
  const week = Math.floor(Date.parse('2026-11-26T18:00:00Z') / 1000)
  assert.deepEqual(purchaseWhen(week, now), { daysAgo: 8, relative: '8 days ago' })
  const prompt = luchoInstructions({
    channel: 'web',
    mode: 'reply',
    familySummary: '',
    sender: 'family',
    now: new Date('2026-12-04T18:00:00Z'),
  })
  assert.match(prompt, /Today is 2026-12-04/)
  assert.match(prompt, /daysAgo/)
  assert.match(prompt, /about a month ago/)
})
