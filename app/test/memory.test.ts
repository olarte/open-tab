import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { extractNeedsFromChatter } from '../lib/agent/listen'
import {
  createFallbackStore,
  createFileStore,
  createMemoryBackend,
  createRedisStore,
  householdKey,
  listNeeds,
  recall,
  rememberFact,
  rememberNeed,
  resolveNeed,
  summarizeFamily,
} from '../lib/agent/memory/store'

test('memory backend records, updates, and resolves a need', async () => {
  const store = createMemoryBackend()
  assert.equal(householdKey('Casa Olarte!'), 'casaolarte')
  const first = await rememberNeed(store, 'Casa Olarte!', {
    item: 'Diapers',
    category: 'diapers',
    who: 'Sofia',
    urgency: 'normal',
    source: 'se acabaron los pañales',
  })
  assert.equal(first.created, true)
  const again = await rememberNeed(store, 'casaolarte', {
    item: 'diapers',
    category: 'diapers',
    urgency: 'high',
  })
  assert.equal(again.created, false)
  assert.equal(again.need.urgency, 'high')
  assert.equal(again.need.who, 'Sofia')
  const open = await listNeeds(store, 'casaolarte')
  assert.equal(open.needs.length, 1)
  const resolved = await resolveNeed(store, 'casaolarte', 'diapers')
  assert.equal(resolved.resolved, true)
  const after = await listNeeds(store, 'casaolarte')
  assert.equal(after.needs.length, 0)
})

test('facts upsert and recall by query', async () => {
  const store = createMemoryBackend()
  await rememberFact(store, 'casaolarte', 'Diaper Size', '3')
  await rememberFact(store, 'casaolarte', 'diaper size', '4')
  const found = await recall(store, 'casaolarte', 'diaper')
  assert.equal(found.facts.length, 1)
  assert.equal(found.facts[0].value, '4')
  const memory = await store.load('casaolarte')
  assert.match(summarizeFamily(memory), /diaper size=4/)
})

test('file store round-trips through a new instance', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'opentab-memory-'))
  const file = path.join(dir, 'family-memory.json')
  try {
    const first = createFileStore(file)
    await rememberFact(first, 'casaolarte', 'preferred store', 'Diaper Shop')
    const second = createFileStore(file)
    const found = await recall(second, 'casaolarte', 'store')
    assert.equal(found.facts[0].value, 'Diaper Shop')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('redis store uses the REST command API', async () => {
  const db = new Map<string, string>()
  const fetchImpl: typeof fetch = async (_url, init) => {
    const command = JSON.parse(String(init?.body)) as string[]
    if (command[0] === 'SET') {
      db.set(command[1], command[2])
      return Response.json({ result: 'OK' })
    }
    if (command[0] === 'GET') {
      return Response.json({ result: db.get(command[1]) ?? null })
    }
    return Response.json({ error: 'unknown' }, { status: 400 })
  }
  const store = createRedisStore({ url: 'https://example.upstash.io', token: 'secret', fetchImpl })
  await rememberNeed(store, 'casaolarte', { item: 'milk', category: 'groceries', urgency: 'low' })
  assert.equal(db.size, 1)
  const listed = await listNeeds(store, 'casaolarte')
  assert.equal(listed.needs[0].item, 'milk')
  assert.equal([...db.keys()][0], 'opentab:memory:casaolarte')
})

test('a failing file store falls back to memory', async () => {
  const broken = {
    async load() {
      throw new Error('disk')
    },
    async save() {
      throw new Error('disk')
    },
  }
  const memory = createMemoryBackend()
  const store = createFallbackStore(broken, memory)
  await rememberFact(store, 'casaolarte', 'brand', 'Huggies')
  const found = await recall(memory, 'casaolarte', 'brand')
  assert.equal(found.facts[0].value, 'Huggies')
})

test('group chatter about diapers becomes a need, a past question does not', () => {
  const needs = extractNeedsFromChatter('Se acabaron los pañales para Sofia, hoy', 'Ana')
  assert.equal(needs.length, 1)
  assert.equal(needs[0].item, 'diapers')
  assert.equal(needs[0].urgency, 'high')
  assert.equal(needs[0].who, 'Sofia')
  assert.deepEqual(extractNeedsFromChatter('When did we last buy diapers?'), [])
  assert.equal(extractNeedsFromChatter('Hola, cómo están').length, 0)
})
