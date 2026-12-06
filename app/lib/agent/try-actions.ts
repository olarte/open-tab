import 'server-only'

import { jsonStoreFromEnv } from '@/lib/persist'
import { mexicoCityDate } from './history/decode'
import { nextDemoClaim, TRY_DAILY_ACTIONS, usedOnDay, type DayCount } from './try-budget'

const KEY = 'try:demo-actions'
const memory: { current: DayCount | null } = { current: null }

export async function demoActionsUsed(now = new Date()): Promise<number> {
  const day = mexicoCityDate(now)
  try {
    return usedOnDay(await jsonStoreFromEnv().read(KEY), day)
  } catch {
    return usedOnDay(memory.current, day)
  }
}

/** One shared slot for the public demo. A refused claim does not spend another. */
export async function claimDemoAction(now = new Date()): Promise<boolean> {
  const day = mexicoCityDate(now)
  try {
    let ok = false
    await jsonStoreFromEnv().update(KEY, (current) => {
      const result = nextDemoClaim(current, day, TRY_DAILY_ACTIONS)
      ok = result.ok
      return result.next
    })
    return ok
  } catch {
    const result = nextDemoClaim(memory.current, day, TRY_DAILY_ACTIONS)
    memory.current = result.next
    return result.ok
  }
}
