/** Tool and turn limits so /api/chat answers before the platform cuts the function off at 60s. */

export const TOOL_DEADLINE_MS = 12_000
export const TURN_DEADLINE_MS = 36_000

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
