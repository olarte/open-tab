import 'server-only'

import { createPublicClient, defineChain, http } from 'viem'
import { approvalStillOpen, type Caps } from './guard'
import { hederaConfig, type HederaConfig } from './config'
import { chooseDca } from './decide'
import { inferenceConfig, inferenceSpentToday, inferenceView } from './inference'
import { readTopicMessages, submitDecision } from './hcs'
import { luchoKey } from './keys'
import { readLedger, writeLedger } from './ledger'
import { quoteExact } from './quote'
import { loadSignal } from './signals'
import { executeSwap } from './swap'
import type { DecisionMessage } from './message'
import type { DcaRun, HcsEntry, PendingSwap, PublicSignal, ReferenceQuote, SideDecision } from './types'
import {
  balancesFromAccount,
  formatTinybar,
  formatTokenUnits,
  hbarToTinybar,
  hashscanTopic,
  hashscanTx,
  publicError,
  relayWeiToTinybar,
  TINYBAR,
} from './units'

function chainOf(cfg: HederaConfig) {
  return defineChain({
    id: cfg.chainId,
    name: 'Hedera Testnet',
    nativeCurrency: { name: 'HBAR', symbol: 'HBAR', decimals: 18 },
    rpcUrls: { default: { http: [cfg.jsonRpcUrl] } },
  })
}

async function spendable(cfg: HederaConfig): Promise<{ amount: bigint; source: string }> {
  if (cfg.availableHbar !== null) {
    return { amount: hbarToTinybar(cfg.availableHbar), source: 'HEDERA_AVAILABLE_HBAR' }
  }
  if (!cfg.keyConfigured) {
    return {
      amount: hbarToTinybar(cfg.maxBuyHbar),
      source: 'per-buy cap, because no Hedera key is configured',
    }
  }
  try {
    const key = luchoKey()
    if (!key) return { amount: 0n, source: 'HEDERA_LUCHO_PRIVATE_KEY is not set' }
    const client = createPublicClient({ chain: chainOf(cfg), transport: http(cfg.jsonRpcUrl) })
    const wei = await client.getBalance({ address: key.account.address })
    const balance = relayWeiToTinybar(wei, cfg.weibarPerTinybar)
    const reserve = hbarToTinybar(cfg.feeReserveHbar)
    const left = balance > reserve ? balance - reserve : 0n
    return { amount: left, source: 'account balance minus the fee reserve' }
  } catch (error) {
    return { amount: 0n, source: `balance read failed: ${publicError(error)}` }
  }
}

function side(action: 'buy' | 'skip', amount: bigint, reason: string, source?: 'model' | 'baseline'): SideDecision {
  return { action, amountInTinybar: amount.toString(), reason, source }
}

function shell(input: {
  cfg: HederaConfig
  dry: boolean
  status: DcaRun['status']
  ok: boolean
  summary: string
  action: 'buy' | 'skip'
  amount: bigint
  slippage: number
  confidence: number
  reasoning: string
  signalsUsed: string[]
  baseline: SideDecision
  model: SideDecision
  guard: string
  modelError?: string | null
  decidedBy?: 'model' | 'baseline'
  modelName?: string | null
  inference?: DcaRun['inference']
  signal: PublicSignal | null
  quoteOut: bigint | null
  txHash: string | null
  hcs: DcaRun['hcs']
  caps: DcaRun['caps']
}): DcaRun {
  const { cfg } = input
  return {
    ok: input.ok,
    dryRun: input.dry,
    status: input.status,
    summary: input.summary,
    action: input.action,
    token: 'USDC',
    amountInTinybar: input.amount.toString(),
    amountInHbar: formatTinybar(input.amount),
    maxSlippageBps: input.slippage,
    confidence: input.confidence,
    reasoning: input.reasoning,
    signalsUsed: input.signalsUsed,
    baseline: input.baseline,
    model: input.model,
    guard: input.guard,
    modelError: input.modelError ?? null,
    decidedBy: input.decidedBy ?? 'baseline',
    modelName: input.modelName ?? null,
    inference: input.inference ?? null,
    ledgerSaved: true,
    quoteOut: input.quoteOut === null ? null : input.quoteOut.toString(),
    quoteOutDisplay: input.quoteOut === null ? null : formatTokenUnits(input.quoteOut, cfg.usdcDecimals),
    txHash: input.txHash,
    hashscan: input.txHash ? hashscanTx(cfg.network, input.txHash) : null,
    hcs: input.hcs,
    signal: input.signal,
    caps: input.caps,
    at: new Date().toISOString(),
  }
}

async function remember(run: DcaRun, mutate: Parameters<typeof writeLedger>[0]): Promise<DcaRun> {
  try {
    await writeLedger(mutate)
    return { ...run, ledgerSaved: true }
  } catch (error) {
    console.error('hedera ledger save failed', publicError(error))
    return { ...run, ledgerSaved: false }
  }
}

async function hcsFor(cfg: HederaConfig, dry: boolean, message: DecisionMessage): Promise<DcaRun['hcs']> {
  const topic = cfg.topicId || null
  const link = topic ? hashscanTopic(cfg.network, topic) : null
  if (dry) return { status: 'not submitted (dry run)', sequence: null, topic, hashscan: link }
  return submitDecision(message)
}

export async function runSmartDca(options?: {
  dry?: boolean
  approve?: boolean
  abortSignal?: AbortSignal
}): Promise<DcaRun> {
  const cfg = hederaConfig()
  const dry = cfg.dryRun || options?.dry === true
  if (options?.approve) return approvePending(cfg, dry, options.abortSignal)
  const ledger = await readLedger()
  const spentToday = BigInt(ledger.spentTinybar || '0')
  const signal = await loadSignal()
  const savings = await spendable(cfg)
  const maxBuy = hbarToTinybar(cfg.maxBuyHbar)
  const budget = savings.amount < maxBuy ? savings.amount : maxBuy
  const room = hbarToTinybar(cfg.maxDayHbar) > spentToday ? hbarToTinybar(cfg.maxDayHbar) - spentToday : 0n
  const sized = budget < room ? budget : room
  const caps: Caps = {
    maxPerBuy: maxBuy,
    maxPerDay: hbarToTinybar(cfg.maxDayHbar),
    spentToday,
    available: sized,
    maxSlippageBps: cfg.maxSlippageBps,
    allow: new Set(['USDC']),
    priced: new Set(signal.spot > 0 ? ['USDC'] : []),
  }
  const choice = await chooseDca({
    signal,
    caps,
    monthlyHbar: String(cfg.monthlyBudgetHbar),
    abortSignal: options?.abortSignal,
    dry,
    inferenceSpentToday: inferenceSpentToday(ledger),
    spendable: savings.amount,
  })
  const viewCaps = {
    maxPerBuyHbar: formatTinybar(maxBuy),
    maxPerDayHbar: formatTinybar(caps.maxPerDay),
    spentTodayHbar: formatTinybar(spentToday),
    monthlyBudgetHbar: cfg.monthlyBudgetHbar.toString(),
    maxSlippageBps: cfg.maxSlippageBps,
    availableHbar: formatTinybar(savings.amount),
    savingsSource: savings.source,
    requireApproval: cfg.requireApproval,
  }
  const guarded = choice.guarded
  const baseline = side(choice.baseline.action, choice.baseline.amount, choice.baseline.reason, 'baseline')
  const model = side(choice.model.action, choice.model.amount, choice.model.reasoning, choice.model.source)
  const common = {
    cfg,
    dry,
    slippage: guarded.maxSlippageBps,
    confidence: guarded.confidence,
    reasoning: guarded.reasoning,
    signalsUsed: guarded.signalsUsed,
    baseline,
    model,
    guard: guarded.note,
    modelError: choice.modelError,
    decidedBy: choice.decidedBy,
    modelName: choice.modelName,
    inference: choice.inference,
    signal,
    caps: viewCaps,
  }

  if (guarded.action === 'skip') {
    const logged = await hcsFor(cfg, dry, messageOf(cfg, signal, 'skip', 0n, null, null, choice, guarded.note))
    const run = shell({
      ...common,
      status: 'skipped',
      ok: true,
      summary: 'Skipped this round.',
      action: 'skip',
      amount: 0n,
      quoteOut: null,
      txHash: null,
      hcs: logged,
    })
    return remember(run, (current) => ({ ...current, last: run, pending: null }))
  }

  let quoted: bigint | null = null
  try {
    quoted = await quoteExact(guarded.amount)
  } catch (error) {
    const run = shell({
      ...common,
      status: 'failed',
      ok: false,
      summary: `No swap was sent. The router quote failed: ${publicError(error)}`,
      action: 'buy',
      amount: guarded.amount,
      quoteOut: null,
      txHash: null,
      hcs: { status: 'not submitted', sequence: null, topic: cfg.topicId || null, hashscan: cfg.topicId ? hashscanTopic(cfg.network, cfg.topicId) : null },
    })
    return remember(run, (current) => ({ ...current, last: run }))
  }

  if (dry || !cfg.keyConfigured) {
    const why = dry ? 'Dry run.' : 'No Hedera key is set.'
    const logged = dry
      ? await hcsFor(cfg, true, messageOf(cfg, signal, 'buy', guarded.amount, quoted, null, choice, guarded.note))
      : { status: 'not submitted (no key)', sequence: null, topic: cfg.topicId || null, hashscan: cfg.topicId ? hashscanTopic(cfg.network, cfg.topicId) : null }
    const run = shell({
      ...common,
      status: 'quoted',
      ok: true,
      summary: `${why} Decision is buy ${formatTinybar(guarded.amount)} HBAR of USDC, quoted at ${formatTokenUnits(quoted, cfg.usdcDecimals)} USDC. No transaction was sent. ${guarded.reasoning}`,
      action: 'buy',
      amount: guarded.amount,
      quoteOut: quoted,
      txHash: null,
      hcs: logged,
    })
    return remember(run, (current) => ({ ...current, last: run }))
  }

  if (cfg.requireApproval) {
    const pending: PendingSwap = {
      createdAt: new Date().toISOString(),
      amountTinybar: guarded.amount.toString(),
      maxSlippageBps: guarded.maxSlippageBps,
      reasoning: guarded.reasoning,
      confidence: guarded.confidence,
      signalsUsed: guarded.signalsUsed,
      baseline,
      model,
      guard: guarded.note,
      decidedBy: choice.decidedBy,
      modelName: choice.modelName,
      inference: choice.inference,
    }
    const run = shell({
      ...common,
      status: 'awaiting_approval',
      ok: true,
      summary: `Waiting for a yes. Buy ${formatTinybar(guarded.amount)} HBAR of USDC, quoted at ${formatTokenUnits(quoted, cfg.usdcDecimals)} USDC. ${guarded.reasoning}`,
      action: 'buy',
      amount: guarded.amount,
      quoteOut: quoted,
      txHash: null,
      hcs: { status: 'not submitted until approved', sequence: null, topic: cfg.topicId || null, hashscan: cfg.topicId ? hashscanTopic(cfg.network, cfg.topicId) : null },
    })
    return remember(run, (current) => ({ ...current, last: run, pending }))
  }

  return sendBuy({
    cfg,
    dry: false,
    amount: guarded.amount,
    slippage: guarded.maxSlippageBps,
    common,
    choice,
    signal,
    abortSignal: options?.abortSignal,
  })
}

function messageOf(
  cfg: HederaConfig,
  signal: PublicSignal,
  action: 'buy' | 'skip',
  amount: bigint,
  amountOut: bigint | null,
  tx: string | null,
  choice: Awaited<ReturnType<typeof chooseDca>>,
  guard: string,
): DecisionMessage {
  return {
    action,
    hbarTinybar: amount,
    tokenOut: cfg.usdcTokenId,
    amountOut: amountOut === null ? null : amountOut.toString(),
    tx,
    hbarUsd: signal.hbarUsd,
    spot: signal.spot,
    avg7: signal.avg7,
    avg30: signal.avg30,
    vol: signal.vol,
    drawdown: signal.drawdown,
    poolSpot: signal.poolSpot,
    baseline: choice.baseline.action,
    model: choice.model.action,
    source: choice.model.source,
    decidedBy: choice.decidedBy,
    modelName: choice.modelName,
    reasoning: choice.guarded.reasoning || choice.model.reasoning,
    guard,
    inference: choice.inference,
  }
}

async function sendBuy(input: {
  cfg: HederaConfig
  dry: boolean
  amount: bigint
  slippage: number
  common: Omit<Parameters<typeof shell>[0], 'status' | 'ok' | 'summary' | 'action' | 'amount' | 'quoteOut' | 'txHash' | 'hcs'>
  choice: Awaited<ReturnType<typeof chooseDca>>
  signal: PublicSignal
  abortSignal?: AbortSignal
}): Promise<DcaRun> {
  if (input.abortSignal?.aborted) {
    const run = shell({
      ...input.common,
      status: 'failed',
      ok: false,
      summary: 'Stopped before the swap. No transaction was sent.',
      action: 'buy',
      amount: input.amount,
      quoteOut: null,
      txHash: null,
      hcs: { status: 'not submitted', sequence: null, topic: input.cfg.topicId || null, hashscan: null },
    })
    return remember(run, (current) => ({ ...current, last: run }))
  }
  try {
    const swapped = await executeSwap({ amountInTinybar: input.amount, slippageBps: input.slippage })
    const logged = await hcsFor(
      input.cfg,
      false,
      messageOf(input.cfg, input.signal, 'buy', input.amount, swapped.amountOut, swapped.hash, input.choice, input.choice.guarded.note),
    )
    const ok = swapped.status === 'success'
    const run = shell({
      ...input.common,
      status: ok ? 'sent' : 'failed',
      ok,
      summary: ok
        ? `Sent ${formatTinybar(input.amount)} HBAR for ${formatTokenUnits(swapped.amountOut, input.cfg.usdcDecimals)} USDC on SaucerSwap. ${input.choice.guarded.reasoning}`
        : `The swap was sent and reverted. No USDC was booked. ${input.choice.guarded.reasoning}`,
      action: 'buy',
      amount: input.amount,
      quoteOut: swapped.amountOut,
      txHash: swapped.hash,
      hcs: logged,
    })
    return remember(run, (current) => ({
      ...current,
      last: run,
      pending: null,
      spentTinybar: ok ? (BigInt(current.spentTinybar || '0') + input.amount).toString() : current.spentTinybar,
    }))
  } catch (error) {
    const run = shell({
      ...input.common,
      status: 'failed',
      ok: false,
      summary: `No swap was confirmed. ${publicError(error)}`,
      action: 'buy',
      amount: input.amount,
      quoteOut: null,
      txHash: null,
      hcs: { status: 'not submitted', sequence: null, topic: input.cfg.topicId || null, hashscan: input.cfg.topicId ? hashscanTopic(input.cfg.network, input.cfg.topicId) : null },
    })
    return remember(run, (current) => ({ ...current, last: run }))
  }
}

async function approvePending(cfg: HederaConfig, dry: boolean, abortSignal?: AbortSignal): Promise<DcaRun> {
  const ledger = await readLedger()
  const pending = ledger.pending
  const emptyCaps = {
    maxPerBuyHbar: formatTinybar(hbarToTinybar(cfg.maxBuyHbar)),
    maxPerDayHbar: formatTinybar(hbarToTinybar(cfg.maxDayHbar)),
    spentTodayHbar: formatTinybar(BigInt(ledger.spentTinybar || '0')),
    monthlyBudgetHbar: cfg.monthlyBudgetHbar.toString(),
    maxSlippageBps: cfg.maxSlippageBps,
    availableHbar: '0.0000',
    savingsSource: 'pending decision',
    requireApproval: cfg.requireApproval,
  }
  if (!pending) {
    return shell({
      cfg,
      dry,
      status: 'failed',
      ok: false,
      summary: 'There is no Hedera decision waiting for a yes.',
      action: 'skip',
      amount: 0n,
      slippage: cfg.maxSlippageBps,
      confidence: 0,
      reasoning: '',
      signalsUsed: [],
      baseline: side('skip', 0n, ''),
      model: side('skip', 0n, ''),
      guard: 'Nothing was waiting.',
      signal: null,
      quoteOut: null,
      txHash: null,
      hcs: { status: 'not submitted', sequence: null, topic: cfg.topicId || null, hashscan: null },
      caps: emptyCaps,
    })
  }
  const created = Date.parse(pending.createdAt)
  if (!approvalStillOpen(created, Date.now())) {
    const run = shell({
      cfg,
      dry,
      status: 'failed',
      ok: false,
      summary: 'That decision expired after 30 minutes. Run it again.',
      action: 'skip',
      amount: 0n,
      slippage: pending.maxSlippageBps,
      confidence: pending.confidence,
      reasoning: pending.reasoning,
      signalsUsed: pending.signalsUsed,
      baseline: pending.baseline,
      model: pending.model,
      guard: 'The approval expired.',
      signal: null,
      quoteOut: null,
      txHash: null,
      hcs: { status: 'not submitted', sequence: null, topic: cfg.topicId || null, hashscan: null },
      caps: emptyCaps,
    })
    return remember(run, (current) => ({ ...current, pending: null }))
  }
  const signal = await loadSignal()
  const amount = BigInt(pending.amountTinybar)
  const choice = {
    baseline: { action: pending.baseline.action, amount: BigInt(pending.baseline.amountInTinybar), reason: pending.baseline.reason },
    model: {
      action: pending.model.action,
      amount: BigInt(pending.model.amountInTinybar),
      reasoning: pending.model.reason,
      source: pending.model.source ?? 'model' as const,
      confidence: pending.confidence,
      signalsUsed: pending.signalsUsed,
    },
    guarded: {
      action: 'buy' as const,
      token: 'USDC',
      amount,
      maxSlippageBps: pending.maxSlippageBps,
      confidence: pending.confidence,
      reasoning: pending.reasoning,
      signalsUsed: pending.signalsUsed,
      note: pending.guard,
    },
    modelError: null,
    decidedBy: pending.decidedBy ?? (pending.model.source === 'baseline' ? 'baseline' as const : 'model' as const),
    modelName: pending.modelName ?? null,
    inference: pending.inference ?? { status: 'unconfigured' as const, tx: null, tinybar: null, payTo: null },
  }
  const common = {
    cfg,
    dry,
    slippage: pending.maxSlippageBps,
    confidence: pending.confidence,
    reasoning: pending.reasoning,
    signalsUsed: pending.signalsUsed,
    baseline: pending.baseline,
    model: pending.model,
    guard: pending.guard,
    decidedBy: choice.decidedBy,
    modelName: choice.modelName,
    inference: choice.inference,
    signal,
    caps: emptyCaps,
  }
  if (dry || !cfg.keyConfigured) {
    let quoted: bigint | null = null
    try {
      quoted = await quoteExact(amount)
    } catch {
      quoted = null
    }
    const run = shell({
      ...common,
      status: 'quoted',
      ok: true,
      summary: `Approved on paper only. ${dry ? 'Dry run.' : 'No key is set.'} No transaction was sent.`,
      action: 'buy',
      amount,
      quoteOut: quoted,
      txHash: null,
      hcs: { status: dry ? 'not submitted (dry run)' : 'not submitted (no key)', sequence: null, topic: cfg.topicId || null, hashscan: cfg.topicId ? hashscanTopic(cfg.network, cfg.topicId) : null },
    })
    return remember(run, (current) => ({ ...current, last: run }))
  }
  return sendBuy({ cfg, dry: false, amount, slippage: pending.maxSlippageBps, common, choice, signal, abortSignal })
}

async function readPublicBalances(cfg: HederaConfig): Promise<{ hbar: string; usdc: string } | null> {
  try {
    const response = await fetch(`${cfg.mirrorUrl}/api/v1/accounts/${cfg.accountId}`, {
      signal: AbortSignal.timeout(8_000),
      cache: 'no-store',
    })
    if (!response.ok) return null
    return balancesFromAccount(await response.json(), cfg.usdcTokenId, cfg.usdcDecimals)
  } catch (error) {
    console.error('hedera balance read failed', publicError(error))
    return null
  }
}

export async function hederaStatus(): Promise<{
  network: string
  accountId: string
  evmAddress: string
  topicId: string
  topicUrl: string
  routerId: string
  v1PoolId: string
  candlePoolId: string
  dryRun: boolean
  keyConfigured: boolean
  requireApproval: boolean
  maxBuyHbar: string
  maxDayHbar: string
  monthlyBudgetHbar: string
  maxSlippageBps: number
  feeReserveHbar: string
  balances: { hbar: string; usdc: string } | null
  signal: PublicSignal
  reference: ReferenceQuote
  last: DcaRun | null
  pending: PendingSwap | null
  spentTodayHbar: string
  messages: HcsEntry[]
  messageError: string | null
  inference: {
    online: boolean
    priceHbar: string | null
    count: number | null
    totalHbar: string | null
    latestUrl: string | null
    payTo: string | null
  }
}> {
  const cfg = hederaConfig()
  const [signal, ledger, messages, balances] = await Promise.all([
    loadSignal(),
    readLedger(),
    readTopicMessages().then(
      (rows) => ({ rows, error: null as string | null }),
      (error: unknown) => ({ rows: [] as HcsEntry[], error: publicError(error) }),
    ),
    readPublicBalances(cfg),
  ])
  let reference: ReferenceQuote = { hbarIn: '1.0000', usdcOut: null, raw: null, error: null }
  try {
    const out = await quoteExact(TINYBAR)
    reference = { hbarIn: '1.0000', usdcOut: formatTokenUnits(out, cfg.usdcDecimals), raw: out.toString(), error: null }
  } catch (error) {
    reference = { hbarIn: '1.0000', usdcOut: null, raw: null, error: publicError(error) }
  }
  return {
    network: cfg.network,
    accountId: cfg.accountId,
    evmAddress: cfg.evmAddress,
    topicId: cfg.topicId,
    topicUrl: cfg.topicId ? hashscanTopic(cfg.network, cfg.topicId) : '',
    routerId: cfg.routerId,
    v1PoolId: cfg.v1PoolId,
    candlePoolId: cfg.candlePoolId,
    dryRun: cfg.dryRun,
    keyConfigured: cfg.keyConfigured,
    requireApproval: cfg.requireApproval,
    maxBuyHbar: formatTinybar(hbarToTinybar(cfg.maxBuyHbar)),
    maxDayHbar: formatTinybar(hbarToTinybar(cfg.maxDayHbar)),
    monthlyBudgetHbar: cfg.monthlyBudgetHbar.toString(),
    maxSlippageBps: cfg.maxSlippageBps,
    feeReserveHbar: formatTinybar(hbarToTinybar(cfg.feeReserveHbar)),
    balances,
    signal,
    reference,
    last: ledger.last,
    pending: ledger.pending,
    spentTodayHbar: formatTinybar(BigInt(ledger.spentTinybar || '0')),
    messages: messages.rows,
    messageError: messages.error,
    inference: inferenceView({
      payTo: inferenceConfig().payTo,
      priceTinybar: inferenceConfig().priceTinybar,
      count: ledger.inferenceCount,
      totalTinybar: BigInt(ledger.inferenceTotalTinybar || '0'),
      latestTx: ledger.inferenceLatest?.tx ?? null,
      network: cfg.network,
    }),
  }
}
