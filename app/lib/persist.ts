import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'

/**
 * Small JSON documents for family memory and the chat rate limit.
 * Upstash when its REST env is set, otherwise Vercel Blob when
 * BLOB_READ_WRITE_TOKEN is set, otherwise one local file.
 * Blob writes use ifMatch. The etag comes from head(), which is the
 * store etag put() compares. The download etag from get() does not match
 * it, so an update of an existing file would fail every time.
 * A conflict re-reads that etag and retries, up to four attempts.
 */

export class StoreConflict extends Error {
  constructor() {
    super('The stored value changed. Retry the write.')
    this.name = 'StoreConflict'
  }
}

export type JsonStore = {
  read(key: string): Promise<unknown | null>
  update(key: string, mutate: (current: unknown | null) => unknown): Promise<unknown>
}

const tails = new Map<string, Promise<unknown>>()

function locked<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = tails.get(key) ?? Promise.resolve()
  const run = prev.then(fn, fn)
  tails.set(key, run.then(() => undefined, () => undefined))
  return run
}

function parseJson(raw: string): unknown {
  return JSON.parse(raw) as unknown
}

export function createMemoryJsonStore(): JsonStore {
  const rows = new Map<string, unknown>()
  return {
    async read(key) {
      return rows.has(key) ? rows.get(key) ?? null : null
    },
    update(key, mutate) {
      return locked(key, async () => {
        const next = mutate(rows.has(key) ? rows.get(key) ?? null : null)
        rows.set(key, next)
        return next
      })
    },
  }
}

export function createFileJsonStore(filePath: string): JsonStore {
  async function readAll(): Promise<Record<string, unknown>> {
    try {
      const raw = await readFile(filePath, 'utf8')
      const parsed = parseJson(raw)
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Store file is not an object')
      }
      return parsed as Record<string, unknown>
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return {}
      throw error
    }
  }
  return {
    read(key) {
      return locked(`file:${filePath}`, async () => {
        const all = await readAll()
        return Object.prototype.hasOwnProperty.call(all, key) ? all[key] : null
      })
    },
    update(key, mutate) {
      return locked(`file:${filePath}`, async () => {
        const all = await readAll()
        const current = Object.prototype.hasOwnProperty.call(all, key) ? all[key] : null
        const next = mutate(current)
        all[key] = next
        await mkdir(path.dirname(filePath), { recursive: true })
        const tmp = `${filePath}.${process.pid}.tmp`
        await writeFile(tmp, JSON.stringify(all))
        await rename(tmp, filePath)
        return next
      })
    },
  }
}

type RedisOptions = { url: string; token: string; fetchImpl?: typeof fetch }

async function redisCommand(options: RedisOptions, args: string[]): Promise<unknown> {
  const fetchImpl = options.fetchImpl ?? fetch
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

export function createRedisJsonStore(options: RedisOptions, prefix: string): JsonStore {
  const redisKey = (key: string) => `${prefix}:${key}`
  return {
    read(key) {
      return locked(redisKey(key), async () => {
        const result = await redisCommand(options, ['GET', redisKey(key)])
        if (result == null) return null
        return typeof result === 'string' ? parseJson(result) : result
      })
    },
    update(key, mutate) {
      return locked(redisKey(key), async () => {
        const result = await redisCommand(options, ['GET', redisKey(key)])
        const current = result == null ? null : (typeof result === 'string' ? parseJson(result) : result)
        const next = mutate(current)
        await redisCommand(options, ['SET', redisKey(key), JSON.stringify(next)])
        return next
      })
    },
  }
}

export type BlobRecord = { body: string; etag?: string }

export type BlobClient = {
  read(pathname: string): Promise<BlobRecord | null>
  write(pathname: string, body: string, etag?: string): Promise<void>
}

function blobPath(key: string): string {
  const safe = key.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 160)
  return `opentab/${safe || 'item'}.json`
}

const BLOB_ATTEMPTS = 4

/** Store etags are compared without the HTTP weak-prefix or quotes. */
export function blobEtag(value: string | null | undefined): string | undefined {
  if (!value) return undefined
  const stripped = value.trim().replace(/^W\//i, '').replace(/^"+|"+$/g, '')
  return stripped || undefined
}

export function createBlobJsonStore(client: BlobClient): JsonStore {
  return {
    read(key) {
      return locked(key, async () => {
        const record = await client.read(blobPath(key))
        return record ? parseJson(record.body) : null
      })
    },
    update(key, mutate) {
      return locked(key, async () => {
        const pathname = blobPath(key)
        for (let attempt = 0; attempt < BLOB_ATTEMPTS; attempt += 1) {
          const record = await client.read(pathname)
          const current = record ? parseJson(record.body) : null
          const next = mutate(current)
          try {
            await client.write(pathname, JSON.stringify(next), blobEtag(record?.etag))
            return next
          } catch (error) {
            if (!(error instanceof StoreConflict) || attempt === BLOB_ATTEMPTS - 1) throw error
          }
        }
        throw new StoreConflict()
      })
    },
  }
}

export function isConflictError(error: unknown): boolean {
  const message = error instanceof Error ? `${error.name} ${error.message}` : String(error)
  return /412|precondition|if-match|etag|condition/i.test(message)
}

function missingBlob(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const row = error as { name?: string; message?: string }
  return row.name === 'BlobNotFoundError' || /blob not found|\b404\b/i.test(row.message || '')
}

export function vercelBlobClient(token: string): BlobClient {
  return {
    async read(pathname) {
      const { get, head } = await import('@vercel/blob')
      let etag: string | undefined
      try {
        const meta = await head(pathname, { token })
        etag = blobEtag(meta.etag)
      } catch (error) {
        if (missingBlob(error)) return null
      }
      const result = await get(pathname, { access: 'private', token, useCache: false })
      if (!result || result.statusCode !== 200 || !result.stream) return null
      const body = await new Response(result.stream).text()
      return { body, etag: etag || blobEtag(result.blob.etag) }
    },
    async write(pathname, body, etag) {
      const { put } = await import('@vercel/blob')
      const match = blobEtag(etag)
      try {
        await put(pathname, body, {
          access: 'private',
          token,
          addRandomSuffix: false,
          allowOverwrite: true,
          contentType: 'application/json',
          cacheControlMaxAge: 60,
          ...(match ? { ifMatch: match } : {}),
        })
      } catch (error) {
        if (isConflictError(error)) throw new StoreConflict()
        throw error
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

export function defaultRateLimitPath(): string {
  return process.env.RATE_LIMIT_PATH || path.join(process.cwd(), 'data', 'rate-limit.json')
}

/** Upstash or Blob, when one of those is configured. File stays out of short-lived caches. */
export function durableJsonStore(env: NodeJS.ProcessEnv = process.env): JsonStore | null {
  if (!redisConfigFromEnv(env) && !env.BLOB_READ_WRITE_TOKEN) return null
  return jsonStoreFromEnv(env)
}

/** Upstash, then Blob, then a local file. */
export function jsonStoreFromEnv(env: NodeJS.ProcessEnv = process.env): JsonStore {
  const redis = redisConfigFromEnv(env)
  if (redis) return createRedisJsonStore(redis, 'opentab')
  const token = env.BLOB_READ_WRITE_TOKEN
  if (token) return createBlobJsonStore(vercelBlobClient(token))
  return createFileJsonStore(defaultRateLimitPath())
}
