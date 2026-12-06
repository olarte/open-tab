import 'server-only'

import path from 'node:path'
import { createFileJsonStore, durableJsonStore, type JsonStore } from '../persist'
import type { DcaRun, PendingSwap } from './types'
import { publicError } from './units'

const KEY = 'hedera-dca'

type InferencePayment = {
  at: string
  tinybar: string
  payTo: string
  tx: string
}

type Saved = {
  day: string
  spentTinybar: string
  last: DcaRun | null
  pending: PendingSwap | null
  inferenceDay: string
  inferenceSpentTinybar: string
  inferenceCount: number
  inferenceTotalTinybar: string
  inferenceLatest: InferencePayment | null
}

function empty(): Saved {
  const today = new Date().toISOString().slice(0, 10)
  return {
    day: today,
    spentTinybar: '0',
    last: null,
    pending: null,
    inferenceDay: today,
    inferenceSpentTinybar: '0',
    inferenceCount: 0,
    inferenceTotalTinybar: '0',
    inferenceLatest: null,
  }
}

function readPayment(value: unknown): InferencePayment | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Partial<InferencePayment>
  if (typeof row.tx !== 'string' || !row.tx || typeof row.payTo !== 'string' || !row.payTo) return null
  if (typeof row.tinybar !== 'string' || !/^\d+$/.test(row.tinybar)) return null
  return {
    at: typeof row.at === 'string' ? row.at : new Date().toISOString(),
    tinybar: row.tinybar,
    payTo: row.payTo,
    tx: row.tx,
  }
}

function store(): JsonStore {
  return durableJsonStore() ?? createFileJsonStore(path.join(process.cwd(), 'data', 'hedera-dca.json'))
}

function readSaved(value: unknown): Saved {
  if (!value || typeof value !== 'object') return empty()
  const row = value as Partial<Saved>
  const today = new Date().toISOString().slice(0, 10)
  const day = typeof row.day === 'string' ? row.day : today
  const inferenceDay = typeof row.inferenceDay === 'string' ? row.inferenceDay : today
  return {
    day,
    spentTinybar: day === today && typeof row.spentTinybar === 'string' ? row.spentTinybar : '0',
    last: row.last ?? null,
    pending: row.pending ?? null,
    inferenceDay,
    inferenceSpentTinybar: inferenceDay === today && typeof row.inferenceSpentTinybar === 'string' ? row.inferenceSpentTinybar : '0',
    inferenceCount: typeof row.inferenceCount === 'number' && row.inferenceCount >= 0 ? row.inferenceCount : 0,
    inferenceTotalTinybar: typeof row.inferenceTotalTinybar === 'string' && /^\d+$/.test(row.inferenceTotalTinybar) ? row.inferenceTotalTinybar : '0',
    inferenceLatest: readPayment(row.inferenceLatest),
  }
}

/** One settled x402 payment. All-time count and total survive the daily reset. */
export async function recordInferencePayment(payment: { tinybar: string; payTo: string; tx: string }): Promise<void> {
  const today = new Date().toISOString().slice(0, 10)
  await writeLedger((current) => {
    const spent = current.inferenceDay === today ? BigInt(current.inferenceSpentTinybar || '0') : 0n
    const total = BigInt(current.inferenceTotalTinybar || '0') + BigInt(payment.tinybar)
    return {
      ...current,
      inferenceDay: today,
      inferenceSpentTinybar: (spent + BigInt(payment.tinybar)).toString(),
      inferenceCount: current.inferenceCount + 1,
      inferenceTotalTinybar: total.toString(),
      inferenceLatest: { at: new Date().toISOString(), tinybar: payment.tinybar, payTo: payment.payTo, tx: payment.tx },
    }
  })
}

export async function readLedger(): Promise<Saved> {
  try {
    return readSaved(await store().read(KEY))
  } catch (error) {
    console.error('hedera ledger read failed', publicError(error))
    return empty()
  }
}

export async function writeLedger(mutate: (current: Saved) => Saved): Promise<Saved> {
  const next = await store().update(KEY, (current) => mutate(readSaved(current)))
  return readSaved(next)
}
