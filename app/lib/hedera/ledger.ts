import 'server-only'

import path from 'node:path'
import { createFileJsonStore, durableJsonStore, type JsonStore } from '../persist'
import type { DcaRun, PendingSwap } from './types'
import { publicError } from './units'

const KEY = 'hedera-dca'

type Saved = {
  day: string
  spentTinybar: string
  last: DcaRun | null
  pending: PendingSwap | null
}

function empty(): Saved {
  return { day: new Date().toISOString().slice(0, 10), spentTinybar: '0', last: null, pending: null }
}

function store(): JsonStore {
  return durableJsonStore() ?? createFileJsonStore(path.join(process.cwd(), 'data', 'hedera-dca.json'))
}

function readSaved(value: unknown): Saved {
  if (!value || typeof value !== 'object') return empty()
  const row = value as Partial<Saved>
  const today = new Date().toISOString().slice(0, 10)
  const day = typeof row.day === 'string' ? row.day : today
  return {
    day,
    spentTinybar: day === today && typeof row.spentTinybar === 'string' ? row.spentTinybar : '0',
    last: row.last ?? null,
    pending: row.pending ?? null,
  }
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
