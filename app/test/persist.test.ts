import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createBlobMemoryStore, listNeeds, rememberNeed } from '../lib/agent/memory/store'
import { isModelBusy, withModelRetry } from '../lib/agent/retry'
import { allowStored } from '../lib/rate-limit'
import {
  blobEtag,
  createBlobJsonStore,
  createMemoryJsonStore,
  StoreConflict,
  type BlobClient,
} from '../lib/persist'

test('a quoted or weak etag is stored bare', () => {
  assert.equal(blobEtag('W/"abc123"'), 'abc123')
  assert.equal(blobEtag('  "abc"  '), 'abc')
  assert.equal(blobEtag(''), undefined)
})

test('blob update re-reads the etag after a conflict', async () => {
  let stored = 'one'
  let writes = 0
  const seen: Array<string | undefined> = []
  const client: BlobClient = {
    async read() {
      return { body: JSON.stringify({ n: writes }), etag: stored }
    },
    async write(_pathname, _body, etag) {
      seen.push(etag)
      writes += 1
      if (writes < 3) {
        stored = `etag-${writes}`
        throw new StoreConflict()
      }
    },
  }
  const saved = await createBlobJsonStore(client).update('ledger', (current) => ({
    ...(current as object),
    wrote: true,
  }))
  assert.equal(writes, 3)
  assert.deepEqual(seen, ['one', 'etag-1', 'etag-2'])
  assert.equal((saved as { wrote: boolean }).wrote, true)
})

test('blob update stops after four conflicts', async () => {
  let reads = 0
  const client: BlobClient = {
    async read() {
      reads += 1
      return { body: '{}', etag: `etag-${reads}` }
    },
    async write() {
      throw new StoreConflict()
    },
  }
  await assert.rejects(() => createBlobJsonStore(client).update('ledger', () => ({ a: 1 })), StoreConflict)
  assert.equal(reads, 4)
})

test('blob memory retries one conflicting write', async () => {
  const rows = new Map<string, { body: string; etag: string }>()
  let conflicts = 0
  const client: BlobClient = {
    async read(pathname) {
      return rows.get(pathname) ?? null
    },
    async write(pathname, body) {
      if (conflicts === 0) {
        conflicts += 1
        throw new StoreConflict()
      }
      rows.set(pathname, { body, etag: 'saved' })
    },
  }
  const store = createBlobMemoryStore(createBlobJsonStore(client))
  await rememberNeed(store, 'casaolarte', { item: 'milk', category: 'groceries' })
  const reader = createBlobMemoryStore(createBlobJsonStore({
    read: client.read,
    async write() {
      throw new Error('read only')
    },
  }))
  const listed = await listNeeds(reader, 'casaolarte')
  assert.match(listed.summary, /milk/)
  assert.equal(conflicts, 1)
})

test('the rate limit window is shared by the store', async () => {
  const store = createMemoryJsonStore()
  const now = 1_000_000
  for (let i = 0; i < 3; i++) {
    assert.equal(await allowStored(store, 'ratelimit:home', now + i, 3), true)
  }
  assert.equal(await allowStored(store, 'ratelimit:home', now + 4, 3), false)
  assert.equal(await allowStored(store, 'ratelimit:home', now + 11 * 60 * 1000, 3), true)
})

test('a busy model is retried once, then the fallback is used', async () => {
  const seen: string[] = []
  const waits: number[] = []
  const busy = Object.assign(new Error('502 model is busy'), { status: 502 })
  await assert.rejects(
    () => withModelRetry({
      model: 'primary',
      run: async (model) => {
        seen.push(model)
        throw new Error('Unauthenticated')
      },
      wait: async () => undefined,
    }),
    /Unauthenticated/,
  )
  assert.deepEqual(seen, ['primary'])

  seen.length = 0
  const value = await withModelRetry({
    model: 'primary',
    fallback: 'backup',
    wait: async (ms) => {
      waits.push(ms)
    },
    run: async (model) => {
      seen.push(model)
      if (model === 'primary') throw busy
      return 'ok'
    },
  })
  assert.equal(value, 'ok')
  assert.deepEqual(seen, ['primary', 'primary', 'backup'])
  assert.deepEqual(waits, [1000])

  seen.length = 0
  await assert.rejects(
    () => withModelRetry({
      model: 'primary',
      fallback: 'backup',
      shouldRetry: () => false,
      wait: async () => undefined,
      run: async (model) => {
        seen.push(model)
        throw busy
      },
    }),
    /busy/,
  )
  assert.deepEqual(seen, ['primary'])
  assert.equal(isModelBusy(busy), true)
  assert.equal(isModelBusy(new Error('not signed in')), false)
})
