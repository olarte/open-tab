import { allowMessage } from './limits'
import { jsonStoreFromEnv, type JsonStore } from './persist'

const windowMs = 10 * 60 * 1000

function recentTimes(current: unknown, now: number): number[] {
  if (!Array.isArray(current)) return []
  return current.filter((time): time is number => typeof time === 'number' && now - time < windowMs)
}

/** Sliding window stored as a list of timestamps. One process serializes each key. */
export async function allowStored(store: JsonStore, key: string, now: number, limit: number): Promise<boolean> {
  let allowed = false
  await store.update(key, (current) => {
    const recent = recentTimes(current, now)
    if (recent.length >= limit) {
      allowed = false
      return recent
    }
    recent.push(now)
    allowed = true
    return recent
  })
  return allowed
}

function safeKey(key: string): string {
  return key.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'unknown'
}

/**
 * Persistent chat limit. A store error falls back to the in-memory window
 * so a missing Blob token does not lock the family out.
 */
export async function allowRequest(key: string, now = Date.now(), limit = 8): Promise<boolean> {
  try {
    return await allowStored(jsonStoreFromEnv(), `ratelimit:${safeKey(key)}`, now, limit)
  } catch {
    return allowMessage(key, now, limit)
  }
}
