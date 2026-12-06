/** Tool and turn limits so /api/chat and /api/try answer before the platform cuts the function off (90s). */

export const TOOL_DEADLINE_MS = 12_000
/** A Sepolia payment needs an approval and a transaction plus the receipt wait. 12s cut it off while it still landed. */
export const WRITE_TOOL_DEADLINE_MS = 55_000
export const TURN_DEADLINE_MS = 70_000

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
