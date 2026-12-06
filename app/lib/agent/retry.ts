/** One retry when the Gateway says the model is busy, then an optional fallback model. */

export const MODEL_RETRY_MS = 1000

function errorText(error: unknown, depth = 0): string {
  if (!error || depth > 4) return ''
  if (typeof error !== 'object') return String(error)
  const row = error as {
    name?: string
    message?: string
    cause?: unknown
    status?: number
    statusCode?: number
    responseBody?: string
  }
  return [row.status, row.statusCode, row.name, row.message, row.responseBody, errorText(row.cause, depth + 1)]
    .filter((part) => part !== undefined && part !== '')
    .join(' ')
}

export function isModelBusy(error: unknown): boolean {
  const message = errorText(error)
  return /\b(429|502|503|504)\b|rate limit|too many requests|overloaded|model is busy|\bbusy\b|unavailable/i.test(message)
}

export async function withModelRetry<T>(options: {
  model: string
  fallback?: string
  run: (model: string) => Promise<T>
  /** Return false after a tool already sent a transaction, so a retry cannot pay twice. */
  shouldRetry?: () => boolean
  wait?: (ms: number) => Promise<void>
}): Promise<T> {
  const wait = options.wait ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)))
  const canRetry = () => options.shouldRetry?.() !== false
  const fallback = options.fallback?.trim()
  try {
    return await options.run(options.model)
  } catch (error) {
    if (!canRetry() || !isModelBusy(error)) throw error
    await wait(MODEL_RETRY_MS)
    if (!canRetry()) throw error
    try {
      return await options.run(options.model)
    } catch (again) {
      if (!canRetry() || !fallback || fallback === options.model || !isModelBusy(again)) throw again
      return options.run(fallback)
    }
  }
}
