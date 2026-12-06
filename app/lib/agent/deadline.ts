/** Tool and turn limits so /api/chat and /api/try answer before the platform cuts the function off (90s). */

export const TOOL_DEADLINE_MS = 12_000
/** A Sepolia payment needs a quote, a simulation, and a receipt. 12s returned before a heavy tab transaction was mined. */
export const WRITE_TOOL_DEADLINE_MS = 75_000
export const TURN_DEADLINE_MS = 85_000

export function withDeadline<T>(
  work: () => Promise<T>,
  ms: number,
  onTimeout: () => T,
  onError: () => T,
): Promise<T> {
  return new Promise((resolve) => {
    let settled = false
    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      resolve(onTimeout())
    }, ms)
    work().then(
      (value) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        resolve(value)
      },
      () => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        resolve(onError())
      },
    )
  })
}
