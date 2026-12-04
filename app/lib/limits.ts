/** Public-demo limits. No secrets. */

const buckets = new Map<string, number[]>()

export function maxPaymentUnits(): bigint {
  const raw = process.env.MAX_PAYMENT_USDC
  if (!raw) return 5_000000n
  const dollars = Number(raw)
  if (!Number.isFinite(dollars) || dollars <= 0 || dollars > 100) return 5_000000n
  return BigInt(Math.floor(dollars * 1_000000))
}

/**
 * Sliding window per IP. Returns false when the caller should be refused.
 * The window is 10 minutes and the cap is 8 messages.
 */
export function allowMessage(ip: string, now = Date.now()): boolean {
  const windowMs = 10 * 60 * 1000
  const limit = 8
  const recent = (buckets.get(ip) ?? []).filter((time) => now - time < windowMs)
  if (recent.length >= limit) {
    buckets.set(ip, recent)
    return false
  }
  recent.push(now)
  buckets.set(ip, recent)
  if (buckets.size > 1000) {
    const oldest = buckets.keys().next().value
    if (oldest) buckets.delete(oldest)
  }
  return true
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim()
    if (first) return first
  }
  return request.headers.get('x-real-ip')?.trim() || 'unknown'
}
