import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { createBlobJsonStore, vercelBlobClient, type JsonStore } from '../../persist'
import {
  emptyMemory,
  type Fact,
  type HouseholdMemory,
  type Need,
  type SavingsGoal,
  type StoredPortfolio,
  type Urgency,
} from './types'
import type { RiskLevel } from '../types'

export type MemoryStore = {
  load(householdId: string): Promise<HouseholdMemory>
  save(householdId: string, memory: HouseholdMemory): Promise<void>
}

export type NeedDraft = {
  item: string
  category: string
  who?: string
  urgency?: Urgency
  source?: string
}

const tails = new Map<string, Promise<unknown>>()

function locked<T>(householdId: string, fn: () => Promise<T>): Promise<T> {
  const prev = tails.get(householdId) ?? Promise.resolve()
  const run = prev.then(fn, fn)
  tails.set(householdId, run.then(() => undefined, () => undefined))
  return run
}

export function householdKey(id: string): string {
  const clean = id.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 64)
  return clean || 'casaolarte'
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function isNeed(value: unknown): value is Need {
  if (!value || typeof value !== 'object') return false
  const row = value as Need
  return typeof row.id === 'string'
    && typeof row.item === 'string'
    && (row.status === 'open' || row.status === 'resolved')
}

function isFact(value: unknown): value is Fact {
  if (!value || typeof value !== 'object') return false
  const row = value as Fact
  return typeof row.key === 'string' && typeof row.value === 'string'
}

function isGoal(value: unknown): value is SavingsGoal {
  if (!value || typeof value !== 'object') return false
  const row = value as SavingsGoal
  return typeof row.name === 'string' && typeof row.targetUsdc === 'number'
}

function isPortfolio(value: unknown): value is StoredPortfolio {
  if (!value || typeof value !== 'object') return false
  const row = value as StoredPortfolio
  return Array.isArray(row.weights)
}

export function asMemory(value: unknown): HouseholdMemory {
  if (!value || typeof value !== 'object') return emptyMemory()
  const row = value as Partial<HouseholdMemory>
  return {
    needs: Array.isArray(row.needs) ? row.needs.filter(isNeed) : [],
    facts: Array.isArray(row.facts) ? row.facts.filter(isFact) : [],
    savingsGoal: isGoal(row.savingsGoal) ? row.savingsGoal : null,
    portfolio: isPortfolio(row.portfolio) ? row.portfolio : null,
  }
}

function queue<T>(tail: { current: Promise<unknown> }, fn: () => Promise<T>): Promise<T> {
  const run = tail.current.then(fn, fn)
  tail.current = run.then(() => undefined, () => undefined)
  return run
}

export function createMemoryBackend(): MemoryStore {
  const rows = new Map<string, HouseholdMemory>()
  return {
    async load(id) {
      return clone(rows.get(householdKey(id)) ?? emptyMemory())
    },
    async save(id, memory) {
      rows.set(householdKey(id), clone(asMemory(memory)))
    },
  }
}

export function createFileStore(filePath: string): MemoryStore {
  const tail = { current: Promise.resolve() as Promise<unknown> }
  async function readAll(): Promise<Record<string, HouseholdMemory>> {
    try {
      const raw = await readFile(filePath, 'utf8')
      const parsed = JSON.parse(raw) as unknown
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Memory file is not an object')
      }
      return parsed as Record<string, HouseholdMemory>
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return {}
      throw error
    }
  }
  return {
    load(id) {
      return queue(tail, async () => asMemory((await readAll())[householdKey(id)]))
    },
    save(id, memory) {
      return queue(tail, async () => {
        const all = await readAll()
        all[householdKey(id)] = asMemory(memory)
        await mkdir(path.dirname(filePath), { recursive: true })
        const tmp = `${filePath}.${process.pid}.tmp`
        await writeFile(tmp, JSON.stringify(all, null, 2))
        await rename(tmp, filePath)
      })
    },
  }
}

export function createRedisStore(options: {
  url: string
  token: string
  fetchImpl?: typeof fetch
}): MemoryStore {
  const fetchImpl = options.fetchImpl ?? fetch
  const tail = { current: Promise.resolve() as Promise<unknown> }
  async function command(args: string[]): Promise<unknown> {
    const response = await fetchImpl(options.url.replace(/\/$/, ''), {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${options.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(args),
    })
    const body = await response.json() as { result?: unknown; error?: string }
    if (!response.ok || body.error) {
      throw new Error(body.error || `Redis REST responded ${response.status}`)
    }
    return body.result
  }
  function key(id: string) {
    return `opentab:memory:${householdKey(id)}`
  }
  return {
    load(id) {
      return queue(tail, async () => {
        const result = await command(['GET', key(id)])
        if (result == null) return emptyMemory()
        const parsed = typeof result === 'string' ? JSON.parse(result) as unknown : result
        return asMemory(parsed)
      })
    },
    save(id, memory) {
      return queue(tail, async () => {
        await command(['SET', key(id), JSON.stringify(asMemory(memory))])
      })
    },
  }
}

export function createFallbackStore(primary: MemoryStore, secondary: MemoryStore): MemoryStore {
  let failed = false
  return {
    async load(id) {
      if (failed) return secondary.load(id)
      try {
        return await primary.load(id)
      } catch {
        failed = true
        return secondary.load(id)
      }
    },
    async save(id, memory) {
      if (failed) return secondary.save(id, memory)
      try {
        await primary.save(id, memory)
      } catch {
        failed = true
        await secondary.save(id, memory)
      }
    },
  }
}

export function redisConfigFromEnv(env: NodeJS.ProcessEnv = process.env): { url: string; token: string } | null {
  const url = env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL
  const token = env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN
  if (!url || !token) return null
  return { url, token }
}

export function defaultMemoryFilePath(): string {
  return process.env.FAMILY_MEMORY_PATH || path.join(process.cwd(), 'data', 'family-memory.json')
}

export function createBlobMemoryStore(store: JsonStore): MemoryStore {
  const key = (id: string) => `memory:${householdKey(id)}`
  return {
    async load(id) {
      return asMemory(await store.read(key(id)))
    },
    async save(id, memory) {
      await store.update(key(id), () => asMemory(memory))
    },
  }
}

export function createDefaultMemoryStore(env: NodeJS.ProcessEnv = process.env): MemoryStore {
  const redis = redisConfigFromEnv(env)
  if (redis) return createRedisStore(redis)
  const file = createFallbackStore(createFileStore(defaultMemoryFilePath()), createMemoryBackend())
  const token = env.BLOB_READ_WRITE_TOKEN
  if (!token) return file
  return createFallbackStore(createBlobMemoryStore(createBlobJsonStore(vercelBlobClient(token))), file)
}

let singleton: MemoryStore | null = null

export function getMemoryStore(): MemoryStore {
  if (!singleton) singleton = createDefaultMemoryStore()
  return singleton
}

const rank: Record<Urgency, number> = { low: 0, normal: 1, high: 2 }

function nowIso(): string {
  return new Date().toISOString()
}

function clip(value: string, max: number): string {
  return value.trim().slice(0, max)
}

export async function rememberNeed(
  store: MemoryStore,
  householdId: string,
  draft: NeedDraft,
): Promise<{ need: Need; created: boolean; updated: boolean; summary: string }> {
  return locked(householdId, async () => {
    const memory = await store.load(householdId)
    const item = clip(draft.item, 120)
    const category = clip(draft.category, 40).toLowerCase()
    const urgency = draft.urgency ?? 'normal'
    const who = clip(draft.who ?? '', 80)
    const source = clip(draft.source ?? '', 280)
    const existing = memory.needs.find((need) =>
      need.status === 'open' && need.item.toLowerCase() === item.toLowerCase())
    const stamp = nowIso()
    if (existing) {
      if (rank[urgency] > rank[existing.urgency]) existing.urgency = urgency
      if (who) existing.who = who
      if (source) existing.source = source
      if (category) existing.category = category
      existing.updatedAt = stamp
      await store.save(householdId, memory)
      const summary = `Updated the open need for ${existing.item} (${existing.category}, ${existing.urgency}).`
      return { need: existing, created: false, updated: true, summary }
    }
    const need: Need = {
      id: `n_${randomUUID().slice(0, 8)}`,
      item,
      category: category || 'general',
      who,
      urgency,
      source,
      createdAt: stamp,
      updatedAt: stamp,
      status: 'open',
    }
    memory.needs.push(need)
    memory.needs = memory.needs.slice(-100)
    await store.save(householdId, memory)
    const whoBit = who ? ` for ${who}` : ''
    const summary = `Noted ${need.item} (${need.category}, ${need.urgency})${whoBit}.`
    return { need, created: true, updated: false, summary }
  })
}

export async function listNeeds(
  store: MemoryStore,
  householdId: string,
  includeResolved = false,
): Promise<{ needs: Need[]; summary: string }> {
  const memory = await store.load(householdId)
  const needs = memory.needs.filter((need) => includeResolved || need.status === 'open')
  if (needs.length === 0) {
    return { needs, summary: includeResolved ? 'No needs stored.' : 'No open needs.' }
  }
  const summary = needs
    .map((need) => `${need.item} (${need.category}, ${need.urgency}${need.who ? `, ${need.who}` : ''}, ${need.status})`)
    .join('; ')
  return { needs, summary }
}

export async function resolveNeed(
  store: MemoryStore,
  householdId: string,
  idOrItem: string,
): Promise<{ summary: string; resolved: boolean }> {
  return locked(householdId, async () => {
    const memory = await store.load(householdId)
    const needle = idOrItem.trim().toLowerCase()
    const open = memory.needs.filter((need) => need.status === 'open')
    const match = open.find((need) => need.id === idOrItem)
      ?? [...open].reverse().find((need) => need.item.toLowerCase() === needle || need.item.toLowerCase().includes(needle))
    if (!match) return { summary: `No open need matched "${idOrItem}".`, resolved: false }
    match.status = 'resolved'
    match.resolvedAt = nowIso()
    match.updatedAt = match.resolvedAt
    await store.save(householdId, memory)
    return { summary: `Resolved the need for ${match.item}.`, resolved: true }
  })
}

export async function rememberFact(
  store: MemoryStore,
  householdId: string,
  key: string,
  value: string,
): Promise<{ summary: string }> {
  return locked(householdId, async () => {
    const memory = await store.load(householdId)
    const normalized = clip(key, 80).toLowerCase().replace(/\s+/g, ' ')
    const stored = clip(value, 200)
    const existing = memory.facts.find((fact) => fact.key === normalized)
    if (existing) {
      existing.value = stored
      existing.updatedAt = nowIso()
    } else {
      memory.facts.push({ key: normalized, value: stored, updatedAt: nowIso() })
      memory.facts = memory.facts.slice(-50)
    }
    await store.save(householdId, memory)
    return { summary: `Remembered ${normalized} = ${stored}.` }
  })
}

export async function recall(
  store: MemoryStore,
  householdId: string,
  query?: string,
): Promise<{ summary: string; facts: Fact[]; needs: Need[] }> {
  const memory = await store.load(householdId)
  const needle = query?.trim().toLowerCase() ?? ''
  const facts = needle
    ? memory.facts.filter((fact) => `${fact.key} ${fact.value}`.toLowerCase().includes(needle))
    : memory.facts.slice(-8)
  const needs = memory.needs.filter((need) =>
    need.status === 'open' && (!needle || `${need.item} ${need.category} ${need.who}`.toLowerCase().includes(needle)))
  if (facts.length === 0 && needs.length === 0) {
    return { summary: needle ? `Nothing stored matches "${query}".` : 'No family notes yet.', facts, needs }
  }
  const parts = []
  if (facts.length) parts.push(facts.map((fact) => `${fact.key} = ${fact.value}`).join('; '))
  if (needs.length) parts.push(`Open needs: ${needs.map((need) => need.item).join(', ')}`)
  return { summary: parts.join('. '), facts, needs }
}

export async function setSavingsGoal(
  store: MemoryStore,
  householdId: string,
  goal: { name: string; targetUsdc: number; note?: string },
): Promise<{ summary: string; goal: SavingsGoal }> {
  return locked(householdId, async () => {
    const memory = await store.load(householdId)
    const saved: SavingsGoal = {
      name: clip(goal.name, 80),
      targetUsdc: goal.targetUsdc,
      note: goal.note ? clip(goal.note, 200) : undefined,
      updatedAt: nowIso(),
    }
    memory.savingsGoal = saved
    await store.save(householdId, memory)
    return { summary: `Savings goal set: ${saved.name} at $${saved.targetUsdc}. This does not move money.`, goal: saved }
  })
}

export async function setStoredPortfolio(
  store: MemoryStore,
  householdId: string,
  portfolio: { risk: RiskLevel | null; weights: { symbol: string; weightBps: number }[] },
): Promise<StoredPortfolio> {
  return locked(householdId, async () => {
    const memory = await store.load(householdId)
    const saved: StoredPortfolio = {
      risk: portfolio.risk,
      weights: portfolio.weights.map((row) => ({
        symbol: row.symbol.trim(),
        weightBps: row.weightBps,
      })),
      updatedAt: nowIso(),
    }
    memory.portfolio = saved
    await store.save(householdId, memory)
    return saved
  })
}

export function summarizeFamily(memory: HouseholdMemory, due: string[] = []): string {
  const lines: string[] = []
  const open = memory.needs.filter((need) => need.status === 'open').slice(0, 6)
  lines.push(open.length
    ? `Open needs: ${open.map((need) => `${need.item} (${need.category}, ${need.urgency}${need.who ? `, ${need.who}` : ''})`).join('; ')}`
    : 'Open needs: none.')
  if (memory.facts.length) {
    lines.push(`Facts: ${memory.facts.slice(-6).map((fact) => `${fact.key}=${fact.value}`).join('; ')}`)
  }
  if (memory.savingsGoal) {
    lines.push(`Savings goal: ${memory.savingsGoal.name} target $${memory.savingsGoal.targetUsdc}.`)
  }
  if (memory.portfolio && memory.portfolio.weights.length) {
    lines.push(`Saved portfolio preference: ${memory.portfolio.weights.map((row) => `${row.symbol} ${row.weightBps / 100}%`).join(', ')}`)
  }
  if (due.length) lines.push(`Likely due: ${due.slice(0, 3).join('; ')}`)
  return lines.join('\n').slice(0, 1200)
}
