import assert from 'node:assert/strict'
import { test } from 'node:test'
import { approvalStillOpen, guardProposal, type Caps } from '../lib/hedera/guard'
import { DECISION_TIMEOUT_MS, decisionModels, decisionPrompt, firstModelAnswer, parseDecisionText } from '../lib/hedera/ask'
import { hederaConfig } from '../lib/hedera/config'
import { buildDecisionMessage } from '../lib/hedera/message'
import { exchangeRateUsd } from '../lib/hedera/signals'
import { baselineBuy, summarizeHourly, summarizePrices } from '../lib/hedera/math'
import { v1RouterAbi } from '../lib/hedera/quote'
import {
  formatTinybar,
  hbarTinyToTokenUnits,
  hashscanMessage,
  hashscanTx,
  parseModelAmount,
  publicError,
  tinybarToRelayWei,
  toEvmAddress,
} from '../lib/hedera/units'
import { encodeFunctionData } from 'viem'

const HBAR = 100_000_000n
const available = 10n * HBAR

function caps(overrides: Partial<Caps> = {}): Caps {
  return {
    maxPerBuy: 5n * HBAR,
    maxPerDay: 20n * HBAR,
    spentToday: 0n,
    available,
    maxSlippageBps: 100,
    allow: new Set(['SAUCE']),
    priced: new Set(['SAUCE']),
    ...overrides,
  }
}

test('Hedera ids, the V1 swap selector, and the relay wei scale', () => {
  assert.equal(toEvmAddress('0.0.19264'), '0x0000000000000000000000000000000000004b40')
  assert.equal(toEvmAddress('0.0.5449'), '0x0000000000000000000000000000000000001549')
  assert.equal(toEvmAddress('0.0.15058'), '0x0000000000000000000000000000000000003ad2')
  assert.equal(toEvmAddress('0.0.2661044'), '0x0000000000000000000000000000000000289ab4')
  const data = encodeFunctionData({
    abi: v1RouterAbi,
    functionName: 'swapExactETHForTokens',
    args: [
      1n,
      ['0x0000000000000000000000000000000000003ad2', '0x0000000000000000000000000000000000001549'],
      '0x381c143ddd3fa36b1816642c70f836dd3f162370',
      1n,
    ],
  })
  assert.equal(data.slice(0, 10), '0x7ff36ab5')
  const quote = encodeFunctionData({
    abi: v1RouterAbi,
    functionName: 'getAmountsOut',
    args: [100_000_000n, ['0x0000000000000000000000000000000000003ad2', '0x0000000000000000000000000000000000001549']],
  })
  assert.equal(quote.slice(0, 10), '0xd06ca61f')
  assert.equal(tinybarToRelayWei(HBAR), 10n ** 18n)
  assert.equal(formatTinybar(50_000_000n), '0.5000')
  assert.equal(hbarTinyToTokenUnits(HBAR, 0.05, 6), 50_000n)
  assert.equal(hashscanTx('testnet', '0xabc'), 'https://hashscan.io/testnet/transaction/0xabc')
})

test('defaults are the verified testnet venue and the 0.5 HBAR cap', () => {
  const cfg = hederaConfig({})
  assert.equal(cfg.routerId, '0.0.19264')
  assert.equal(cfg.router, '0x0000000000000000000000000000000000004b40')
  assert.equal(cfg.usdcTokenId, '0.0.5449')
  assert.equal(cfg.whbarTokenId, '0.0.15058')
  assert.equal(cfg.v1PoolId, '0.0.2661044')
  assert.equal(cfg.candlePoolId, '91')
  assert.equal(cfg.accountId, '0.0.11752243')
  assert.equal(cfg.evmAddress, '0x381c143ddd3fa36b1816642c70f836dd3f162370')
  assert.equal(cfg.topicId, '0.0.11752271')
  assert.equal(cfg.maxBuyHbar, 0.5)
  assert.equal(cfg.maxDayHbar, 2)
  assert.equal(cfg.jsonRpcUrl, 'https://testnet.hashio.io/api')
  assert.equal(cfg.chainId, 296)
  assert.equal(cfg.keyConfigured, false)
  assert.equal(cfg.dryRun, false)
  const raised = hederaConfig({ HEDERA_MAX_BUY_HBAR: '1', DRY_RUN: '1', HEDERA_LUCHO_PRIVATE_KEY: 'secret' })
  assert.equal(raised.maxBuyHbar, 1)
  assert.equal(raised.dryRun, true)
  assert.equal(raised.keyConfigured, true)
  const dumped = JSON.stringify(raised, (_key, value) => (typeof value === 'bigint' ? value.toString() : value))
  assert.equal(dumped.includes('secret'), false)
})

test('the HCS message keeps the smoke-swap keys and stays one line', () => {
  const text = buildDecisionMessage({
    action: 'buy',
    hbarTinybar: HBAR,
    tokenOut: '0.0.5449',
    amountOut: '2447224',
    tx: '0xabc',
    hbarUsd: 0.045407,
    spot: 0.045407,
    avg7: 0.05,
    avg30: 0.055,
    vol: 0.02,
    drawdown: 0.1,
    poolSpot: 0.63,
    baseline: 'buy',
    model: 'buy',
    source: 'model',
    decidedBy: 'model',
    modelName: 'nvidia/nemotron-3.5-lightning-free',
    reasoning: 'Spot is under the 30 day average, so this buy is larger than the calm size. '.repeat(20),
    guard: 'Within caps.',
  })
  assert.equal(text.includes('\n'), false)
  assert.ok(text.length <= 1000)
  const parsed = JSON.parse(text) as Record<string, unknown>
  assert.equal(parsed.v, 1)
  assert.equal(parsed.agent, 'lucho')
  assert.equal(parsed.venue, 'saucerswap-v1')
  assert.equal(parsed.hbarIn, 1)
  assert.equal(parsed.tokenOut, '0.0.5449')
  assert.equal(parsed.amountOut, '2447224')
  assert.equal(parsed.tx, '0xabc')
  assert.equal((parsed.decision as { source: string }).source, 'model')
  assert.equal((parsed.decision as { decidedBy: string }).decidedBy, 'model')
  assert.equal((parsed.decision as { modelName: string }).modelName, 'nvidia/nemotron-3.5-lightning-free')
  assert.equal((parsed.signals as { hbarUsd: number }).hbarUsd, 0.045407)
  assert.equal((parsed.signals as { spot: number }).spot, 0.045407)
  assert.equal((parsed.signals as { poolSpot: number }).poolSpot, 0.63)
  assert.ok(typeof parsed.reasoning === 'string')
  assert.equal(parsed.guard, 'Within caps.')
})

test('hourly candles become 7 and 30 day stats', () => {
  const hours = Array.from({ length: 24 * 10 }, () => 1)
  const flat = summarizeHourly(hours)
  assert.equal(flat.spot, 1)
  assert.equal(flat.avg7, 1)
  assert.equal(flat.vol, 0)
  const dipped = [...hours]
  dipped[dipped.length - 1] = 0.5
  const moved = summarizeHourly(dipped)
  assert.ok(moved.avg7 < 1)
  assert.ok(moved.vol > 0)
  assert.ok(moved.drawdown > 0.4)
})

test('a private key in an error string is not returned', () => {
  const key = '11'.repeat(32)
  const scrubbed = publicError(new Error(`signer ${key} failed`))
  assert.equal(scrubbed.includes(key), false)
  assert.match(scrubbed, /redacted/)
})

test('the mirror exchange rate is dollars per HBAR', () => {
  assert.equal(
    exchangeRateUsd({ current_rate: { cent_equivalent: 139760, hbar_equivalent: 30000 } }),
    139760 / 30000 / 100,
  )
  assert.equal(exchangeRateUsd({}), 0)
})

test('a gateway error keeps its status and drops secrets', () => {
  const scrubbed = publicError({ status: 401, message: 'bad bearer sk-live-abcdefghijk token' })
  assert.match(scrubbed, /401/)
  assert.equal(scrubbed.includes('sk-live'), false)
  assert.match(scrubbed, /bearer \[redacted\]/)
})

test('model amounts in HBAR and in tinybars both parse', () => {
  assert.equal(parseModelAmount('200000000'), 200_000_000n)
  assert.equal(parseModelAmount('1.5'), 150_000_000n)
  assert.equal(parseModelAmount(2), 200_000_000n)
  assert.equal(parseModelAmount('0'), 0n)
  assert.equal(parseModelAmount('nope'), null)
})

test('the baseline buys more under the average and less when volatility is high', () => {
  const calm = baselineBuy({ available, spot: 1, avg30: 1, vol: 0.01, drawdown: 0 })
  assert.equal(calm.action, 'buy')
  assert.equal(calm.amount, available * 2500n / 10_000n)

  const cheap = baselineBuy({ available, spot: 0.8, avg30: 1, vol: 0.01, drawdown: 0 })
  assert.equal(cheap.action, 'buy')
  assert.equal(cheap.amount, available / 2n)
  assert.match(cheap.reason, /below/)

  const rich = baselineBuy({ available, spot: 1.2, avg30: 1, vol: 0, drawdown: 0 })
  assert.equal(rich.action, 'skip')
  assert.match(rich.reason, /15%/)

  const wild = baselineBuy({ available, spot: 0.8, avg30: 1, vol: 0.08, drawdown: 0 })
  assert.equal(wild.action, 'buy')
  assert.equal(wild.amount, available * 1250n / 10_000n)
  assert.match(wild.reason, /quarter/)

  const jumpy = baselineBuy({ available, spot: 1, avg30: 1, vol: 0.04, drawdown: 0 })
  assert.equal(jumpy.amount, available * 1250n / 10_000n)

  const dip = baselineBuy({ available, spot: 1, avg30: 1, vol: 0, drawdown: 0.25 })
  assert.equal(dip.amount, available * 2750n / 10_000n)

  const slight = baselineBuy({ available, spot: 1.075, avg30: 1, vol: 0, drawdown: 0 })
  assert.equal(slight.action, 'buy')
  assert.ok(slight.amount < calm.amount)

  const empty = baselineBuy({ available: 1_000_000n, spot: 1, avg30: 1, vol: 0, drawdown: 0 })
  assert.equal(empty.action, 'skip')
  assert.equal(baselineBuy({ available, spot: 0, avg30: 1, vol: 0, drawdown: 0 }).action, 'skip')
})

test('price history yields a 7 day average, volatility, and drawdown', () => {
  const flat = Array.from({ length: 10 }, () => 2)
  const even = summarizePrices(flat)
  assert.equal(even.spot, 2)
  assert.equal(even.avg7, 2)
  assert.equal(even.vol, 0)
  assert.equal(even.drawdown, 0)

  const sold = summarizePrices([...flat, 1])
  assert.equal(sold.spot, 1)
  assert.ok(sold.avg30 > 1)
  assert.ok(sold.vol > 0)
  assert.ok(Math.abs(sold.drawdown - 0.5) < 1e-9)
  assert.equal(summarizePrices([]).spot, 0)
})

test('the guard enforces the token list, the price, and the spending caps', () => {
  const buy = {
    action: 'buy',
    token: 'sauce',
    amount: 2n * HBAR,
    maxSlippageBps: 50,
    confidence: 0.8,
    reasoning: 'Price is under the average.',
    signalsUsed: ['spot', 'avg30'],
  }
  const ok = guardProposal(buy, caps())
  assert.equal(ok.action, 'buy')
  assert.equal(ok.token, 'SAUCE')
  assert.equal(ok.amount, 2n * HBAR)
  assert.equal(ok.maxSlippageBps, 50)
  assert.equal(ok.note, 'Within caps.')

  const clamped = guardProposal({ ...buy, amount: 9n * HBAR, maxSlippageBps: 9000 }, caps())
  assert.equal(clamped.action, 'buy')
  assert.equal(clamped.amount, 5n * HBAR)
  assert.equal(clamped.maxSlippageBps, 100)
  assert.match(clamped.note, /per-buy cap/)

  const daily = guardProposal(buy, caps({ spentToday: 19n * HBAR }))
  assert.equal(daily.action, 'buy')
  assert.equal(daily.amount, HBAR)
  assert.match(daily.note, /daily/)

  const used = guardProposal(buy, caps({ spentToday: 20n * HBAR }))
  assert.equal(used.action, 'skip')
  assert.match(used.note, /daily cap/)

  const unknown = guardProposal({ ...buy, token: 'HBARX' }, caps())
  assert.equal(unknown.action, 'skip')
  assert.match(unknown.note, /not in the configured list/)

  const unpriced = guardProposal(buy, caps({ priced: new Set() }))
  assert.equal(unpriced.action, 'skip')
  assert.match(unpriced.note, /No price/)

  const nonsense = guardProposal({ ...buy, action: 'sell' }, caps())
  assert.equal(nonsense.action, 'skip')

  const skip = guardProposal({ ...buy, action: 'skip', amount: 50n * HBAR }, caps())
  assert.equal(skip.action, 'skip')
  assert.equal(skip.amount, 0n)

  const dust = guardProposal({ ...buy, amount: 9n * HBAR }, caps({ available: 5_000_000n }))
  assert.equal(dust.action, 'skip')
  assert.match(dust.note, /0\.1 HBAR/)
})

test('an approval expires after 30 minutes', () => {
  const start = Date.parse('2026-12-05T12:00:00Z')
  assert.equal(approvalStillOpen(start, start + 29 * 60 * 1000), true)
  assert.equal(approvalStillOpen(start, start + 31 * 60 * 1000), false)
  assert.equal(approvalStillOpen(start, start - 1), false)
})

test('a topic message has its own HashScan link', () => {
  assert.equal(
    hashscanMessage('testnet', '0.0.11752271', 3),
    'https://hashscan.io/testnet/topic/0.0.11752271/message/3',
  )
})

test('the decision prompt is only the JSON and the caps', () => {
  assert.equal(DECISION_TIMEOUT_MS, 25_000)
  const text = decisionPrompt({
    maxPerBuy: '50000000',
    leftToday: '200000000',
    available: '50000000',
    availableHbar: '0.5000',
    slippageBps: 100,
    baselineAction: 'buy',
    baselineTinybar: '25530000',
    baselineHbar: '0.2553',
    baselineReason: 'Spot is below the 30 day average.',
    spot: 0.046587,
    avg7: 0.049938,
    avg30: 0.056219,
    vol: 0.033561,
    drawdown: 0.315103,
    poolSpot: 0.642734,
  })
  assert.ok(text.length < 900)
  assert.match(text, /"action":"buy" or "skip"/)
  assert.equal(text.toLowerCase().includes('household'), false)
})

test('the decision JSON parser reads one object', () => {
  const parsed = parseDecisionText('Sure.\n{"action":"buy","amountIn":"0.2","confidence":0.7,"reasoning":"Under the average.","signals_used":["spot"]}')
  assert.equal(parsed.action, 'buy')
  assert.equal(parsed.amount, 20_000_000n)
  assert.equal(parsed.signalsUsed[0], 'spot')
  assert.throws(() => parseDecisionText('no json'), /JSON/)
})

test('a timeout tries the fallback model once', async () => {
  assert.deepEqual(decisionModels('primary', '  '), ['primary'])
  assert.deepEqual(decisionModels('primary', 'primary'), ['primary'])
  assert.deepEqual(decisionModels('primary', 'fallback'), ['primary', 'fallback'])
  const tried: string[] = []
  const answered = await firstModelAnswer({
    models: decisionModels('nvidia/nemotron-3.5-lightning-free', 'fallback-model'),
    run: async (model) => {
      tried.push(model)
      if (model !== 'fallback-model') throw new Error('The operation was aborted due to timeout')
      return { action: 'buy' as const }
    },
  })
  assert.deepEqual(tried, ['nvidia/nemotron-3.5-lightning-free', 'fallback-model'])
  assert.equal(answered?.model, 'fallback-model')
  const none = await firstModelAnswer({
    models: ['primary', 'fallback'],
    run: async () => {
      throw new Error('timeout')
    },
  })
  assert.equal(none, null)
})
