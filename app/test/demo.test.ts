import assert from 'node:assert/strict'
import test from 'node:test'
import { encodeAbiParameters, encodeEventTopics, pad, stringToHex, type Hex } from 'viem'
import { luchoInstructions } from '../lib/agent/persona'
import { tabPurchaseRequested } from '../lib/agent/tab-intent'
import { SHOPS } from '../lib/agent/history/decode'
import { collectDemoLogs, collectReverts, type DemoSource } from '../lib/demo/load'
import {
  HOUSEHOLD,
  LUCHO,
  buildStory,
  communityPoolUrl,
  newestFirst,
  decodeDemoLog,
  formatDemoUsdc,
  matchStoreItem,
  relativeAge,
  roundupSaves,
  shortHash,
  underwritingSetEvent,
  type DemoEvent,
  type DemoStep,
} from '../lib/demo/story'
import { checkoutPortfolioAbi } from '../lib/portfolio'
import { coveredEvent } from '../lib/demo/story'
import { DEMO_LOOKBACK, demoFromBlock, revertFromBlock } from '../lib/demo/window'

const cocina = SHOPS[1].address
const tx = `0x${'ab'.repeat(32)}` as Hex

function paymentLog(description: string, loanId = 7n): DemoEvent {
  const topics = encodeEventTopics({
    abi: checkoutPortfolioAbi,
    eventName: 'PaymentProcessed',
    args: {
      orderId: `0x${'11'.repeat(32)}` as Hex,
      family: HOUSEHOLD as Hex,
      category: pad(stringToHex('other'), { size: 32, dir: 'right' }),
    },
  })
  const data = encodeAbiParameters(
    [
      { type: 'uint256' },
      { type: 'address' },
      { type: 'uint256' },
      { type: 'uint256' },
      { type: 'uint256' },
      { type: 'string' },
    ],
    [1n, cocina, 1_900000n, 0n, loanId, description],
  )
  const decoded = decodeDemoLog({
    topics: topics as Hex[],
    data,
    blockNumber: 50n,
    transactionHash: tx,
  })
  if (!decoded) throw new Error('payment log did not decode')
  return decoded
}

test('pool amounts keep a premium that two decimals would hide', () => {
  assert.equal(formatDemoUsdc(5_005000n), '$5.005')
  assert.equal(formatDemoUsdc(500000n), '$0.50')
  assert.equal(formatDemoUsdc(24_000000n), '$24.00')
  assert.equal(formatDemoUsdc(9500n), '$0.0095')
  assert.equal(formatDemoUsdc(50n), '$0.000050')
})

test('the first poll starts near the tip, then moves forward', () => {
  assert.equal(demoFromBlock(1_000n, null, null), 1_000n - DEMO_LOOKBACK)
  assert.equal(demoFromBlock(80n, null, null), 0n)
  assert.equal(demoFromBlock(1_000n, 900n, null), 900n)
  assert.equal(demoFromBlock(10_000n, 1n, null), 8_000n)
  assert.equal(demoFromBlock(1_000n, null, 900n), 901n)
  assert.equal(revertFromBlock(500n, 1_000n, true), 992n)
  assert.equal(revertFromBlock(990n, 1_000n, false), 990n)
})

test('a tab purchase becomes policy, quote, premium, tab, payment, and round-up', () => {
  const payment = paymentLog('La Cocina meal')
  const covered = decodeDemoLog({
    topics: encodeEventTopics({
      abi: [coveredEvent],
      eventName: 'Covered',
      args: { loanId: 7n, agent: LUCHO as Hex },
    }) as Hex[],
    data: encodeAbiParameters(
      [{ type: 'uint256' }, { type: 'uint256' }, { type: 'uint256' }],
      [1_900000n, 19000n, 100n],
    ),
    blockNumber: 50n,
    transactionHash: tx,
  })
  assert.ok(covered)
  const roundup: DemoEvent = {
    txHash: tx,
    blockNumber: 50n,
    timestamp: null,
    name: 'RoundUp',
    args: { household: HOUSEHOLD, payment: 1_900000n, change: 100000n, saved: 100000n },
  }
  const story = buildStory([payment, covered, roundup], {
    score: 622n,
    maxCover: 24_000000n,
    shareAssets: 5_010000n,
    shareShares: null,
    previousScore: null,
    previousShareAssets: null,
    previousShareShares: null,
  })
  assert.deepEqual(story.steps.map((step) => step.kind), ['policy', 'quote', 'premium', 'tab', 'paid', 'roundup'])
  assert.match(story.steps[1].detail, /622/)
  assert.match(story.steps[1].detail, /100 bps/)
  assert.match(story.steps[1].detail, /\$24\.00/)
  assert.equal(story.steps[2].title, 'Insurance Policy')
  assert.match(story.steps[2].detail, /Premium \$0\.019 paid into the community pool/)
  assert.match(story.steps[2].detail, /Tab of \$1\.90 insured/)
  assert.match(story.steps[2].detail, /Community pool: \$5\.01/)
  assert.equal(story.steps[2].href, communityPoolUrl)
  assert.equal(story.steps[2].txHash, tx)
  assert.equal(story.steps[2].party, 'AgentCover')
  assert.equal(story.orders[0].via, 'tab')
  assert.equal(story.orders[0].productId, 'small-meal')
  assert.equal(story.orders[0].store, 'La Cocina')
})

test('the scanner shows the newest transaction first and reverses rows inside it', () => {
  const older = `0x${'11'.repeat(32)}` as Hex
  const newer = `0x${'22'.repeat(32)}` as Hex
  const row = (txHash: Hex, kind: string, blockNumber: bigint): DemoStep => ({
    id: `${txHash}:${kind}`,
    txHash,
    blockNumber,
    kind,
    title: kind,
    detail: kind,
    amount: null,
    party: null,
    timestamp: null,
    tone: 'ok',
    order: 0,
    href: null,
  })
  const shown = newestFirst([
    row(older, 'policy', 10n),
    row(older, 'paid', 10n),
    row(older, 'roundup', 10n),
    row(newer, 'policy', 20n),
    row(newer, 'paid', 20n),
    row(newer, 'roundup', 20n),
  ])
  assert.deepEqual(shown.map((step) => `${step.txHash}:${step.kind}`), [
    `${newer}:roundup`,
    `${newer}:paid`,
    `${newer}:policy`,
    `${older}:roundup`,
    `${older}:paid`,
    `${older}:policy`,
  ])
})

test('a policy rejection is a red card and a cash payment is not a tab', () => {
  const rejected = buildStory([{
    txHash: tx,
    blockNumber: 9n,
    timestamp: null,
    name: 'Rejected',
    args: { reason: "execution reverted: Merchant not allowed for agent" },
  }])
  assert.equal(rejected.steps[0].tone, 'bad')
  assert.equal(rejected.steps[0].title, 'Policy blocked')
  assert.match(rejected.steps[0].detail, /not on Lucho/)
  const cash = buildStory([paymentLog('Rice 1kg', 0n)])
  assert.deepEqual(cash.steps.map((step) => step.kind), ['policy', 'paid'])
  assert.equal(cash.orders[0].via, 'cash')
  assert.equal(cash.orders[0].productId, 'rice-1kg')
})

test('catalog matching uses the payment description', () => {
  assert.equal(matchStoreItem({ description: 'Diaper sample travel pack', category: 'diapers', merchant: SHOPS[0].address })?.productId, 'diaper-sample')
  assert.equal(matchStoreItem({ description: 'Huggies Little Snugglers', category: 'diapers', merchant: SHOPS[0].address })?.productId, 'diapers-huggies')
  assert.equal(matchStoreItem({ description: 'mystery box', category: 'other', merchant: cocina }), null)
})

test('repaying the tab shows the release and a higher share value', () => {
  const story = buildStory([
    {
      txHash: tx,
      blockNumber: 80n,
      timestamp: null,
      name: 'LoanRepaid',
      args: { loanId: 7n, family: HOUSEHOLD, amount: 1_900000n },
    },
    {
      txHash: tx,
      blockNumber: 80n,
      timestamp: null,
      name: 'CoverageReleased',
      args: { loanId: 7n, agent: LUCHO, onTime: true },
    },
  ], {
    score: 632n,
    maxCover: null,
    shareAssets: 5_020000n,
    shareShares: 5_000000n,
    previousScore: 622n,
    previousShareAssets: 5_000000n,
    previousShareShares: 5_000000n,
  })
  assert.deepEqual(story.steps.map((step) => step.kind), ['repaid', 'released', 'share', 'score'])
  assert.equal(story.steps[2].title, 'Pool share value up')
  assert.equal(story.steps[3].title, 'Score up')
})

test('log polling asks for the given window and ignores another household', async () => {
  const calls: Array<{ address: string; fromBlock: bigint }> = []
  const source: DemoSource = {
    async getLogs(args) {
      calls.push({ address: args.address, fromBlock: args.fromBlock })
      if (args.address !== '0x539126BE40ecb7178A229594957fE31bd112964E') return []
      const other = paymentLog('La Cocina meal')
      return [{
        topics: encodeEventTopics({
          abi: checkoutPortfolioAbi,
          eventName: 'PaymentProcessed',
          args: {
            orderId: `0x${'22'.repeat(32)}` as Hex,
            family: '0x00000000000000000000000000000000000000aa' as Hex,
            category: pad(stringToHex('other'), { size: 32, dir: 'right' }),
          },
        }) as Hex[],
        data: encodeAbiParameters(
          [{ type: 'uint256' }, { type: 'address' }, { type: 'uint256' }, { type: 'uint256' }, { type: 'uint256' }, { type: 'string' }],
          [1n, cocina, 1n, 0n, 1n, 'La Cocina meal'],
        ),
        blockNumber: 10n,
        transactionHash: tx,
      }, {
        topics: [],
        data: '0x',
        blockNumber: 10n,
        transactionHash: other.txHash,
      }]
    },
  }
  const events = await collectDemoLogs([source], {
    fromBlock: 12_270_000n,
    toBlock: 12_270_400n,
    checkout: '0x539126BE40ecb7178A229594957fE31bd112964E',
    credit: '0x682Be6fF9f526A48C844d8a36a60e405195A70af',
    cover: '0xD1B7Cf8D6fBfd42E25A9C413D62a110EafBcCEAd',
    vault: null,
    household: HOUSEHOLD,
    agent: LUCHO,
  })
  assert.equal(events.length, 0)
  assert.ok(calls.every((call) => call.fromBlock === 12_270_000n))
  assert.equal(calls.length, 3)
})

test('a reverted checkout call becomes a rejection', async () => {
  const source: DemoSource = {
    async getLogs() {
      return []
    },
    async getBlock() {
      return {
        timestamp: 1n,
        transactions: [{
          hash: tx,
          from: LUCHO as Hex,
          to: '0x539126BE40ecb7178A229594957fE31bd112964E',
          input: '0x1234',
        }],
      }
    },
    async getTransactionReceipt() {
      return { status: 'reverted' }
    },
    async call() {
      throw new Error('execution reverted: Exceeds agent budget')
    },
  }
  const events = await collectReverts([source], {
    fromBlock: 4n,
    toBlock: 4n,
    checkout: '0x539126BE40ecb7178A229594957fE31bd112964E',
    froms: [LUCHO as Hex],
  })
  assert.equal(events.length, 1)
  assert.equal(buildStory(events).steps[0].detail, 'This is over Lucho’s monthly budget.')
})

test('put it on the tab uses open_tab, and cash does not', () => {
  assert.equal(tabPurchaseRequested('Buy the meal and put it on the tab'), true)
  assert.equal(tabPurchaseRequested('ponlo en la cuenta'), true)
  assert.equal(tabPurchaseRequested('pay cash, not on the tab'), false)
  assert.equal(tabPurchaseRequested('buy rice from the balance'), false)
  const prompt = luchoInstructions({
    channel: 'whatsapp',
    mode: 'reply',
    familySummary: '',
    sender: 'Dani',
    userText: 'Buy diapers and put it on the tab',
  })
  assert.match(prompt, /Call open_tab/)
  assert.match(prompt, /drawForAgent/)
  assert.match(prompt, /Do not call pay_merchant/)
})

test('a bound policy is an insurance row, and ages stay short', () => {
  const bound = decodeDemoLog({
    topics: encodeEventTopics({
      abi: [underwritingSetEvent],
      eventName: 'UnderwritingSet',
      args: { agent: LUCHO as Hex },
    }) as Hex[],
    data: encodeAbiParameters(
      [{ type: 'uint256' }, { type: 'uint256' }, { type: 'uint256' }],
      [640n, 200_000000n, 80_000000n],
    ),
    blockNumber: 12n,
    transactionHash: tx,
  })
  assert.ok(bound)
  const story = buildStory([{ ...bound, timestamp: 1_000 }])
  assert.equal(story.steps[0].title, 'Insurance Policy')
  assert.match(story.steps[0].detail, /Policy bound/)
  assert.match(story.steps[0].detail, /\$200\.00/)
  assert.equal(shortHash(tx), '0xabab…abab')
  assert.equal(relativeAge(1_000, 1_012_000), '12s ago')
})

test('a round-up keeps the purchase from the same transaction', () => {
  const rows = roundupSaves([
    paymentLog('La Cocina meal'),
    {
      txHash: tx,
      blockNumber: 50n,
      timestamp: 1_700_000_000,
      name: 'RoundUp',
      args: { household: HOUSEHOLD, payment: 1_900000n, change: 100000n, saved: 100000n },
    },
  ])
  assert.equal(rows.length, 1)
  assert.equal(rows[0].amount, '$0.10')
  assert.match(rows[0].purchase ?? '', /La Cocina meal/)
  assert.match(rows[0].purchase ?? '', /La Cocina/)
})
