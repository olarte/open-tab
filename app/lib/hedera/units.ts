/** Hedera ids, tinybar amounts, and the JSON-RPC relay's wei scale. */

export const TINYBAR = 100_000_000n
export const WEIBAR_PER_TINYBAR = 10n ** 10n
const MIN_MODEL_TINYBAR = 1_000_000n

export function toEvmAddress(idOrHex: string): `0x${string}` {
  const value = idOrHex.trim()
  if (/^0x[0-9a-fA-F]{40}$/.test(value)) return value.toLowerCase() as `0x${string}`
  const parts = value.split('.')
  if (parts.length !== 3 || parts[0] !== '0' || parts[1] !== '0' || !/^\d+$/.test(parts[2] ?? '')) {
    throw new Error('Expected a Hedera id 0.0.N or a 20-byte hex address.')
  }
  return `0x${BigInt(parts[2] ?? '0').toString(16).padStart(40, '0')}`
}

/**
 * Hashio's relay takes `value` in weibars (18 decimals) and the EVM sees tinybars.
 * 1 tinybar sent as value must be multiplied by 10^10. Calldata amountIn stays in tinybars.
 */
export function tinybarToRelayWei(tinybar: bigint, scale = WEIBAR_PER_TINYBAR): bigint {
  return tinybar * scale
}

export function relayWeiToTinybar(wei: bigint, scale = WEIBAR_PER_TINYBAR): bigint {
  if (scale <= 0n) return 0n
  return wei / scale
}

export function hbarToTinybar(hbar: number): bigint {
  if (!Number.isFinite(hbar) || hbar <= 0) return 0n
  return BigInt(Math.round(hbar * 100_000_000))
}

export function formatTinybar(value: bigint): string {
  const sign = value < 0n ? '-' : ''
  const abs = value < 0n ? -value : value
  const whole = abs / TINYBAR
  const frac = (abs % TINYBAR).toString().padStart(8, '0').slice(0, 4)
  return `${sign}${whole.toString()}.${frac}`
}

/** HBAR and USDC from a public mirror-node account body. No key is involved. */
export function balancesFromAccount(
  body: unknown,
  usdcTokenId: string,
  decimals: number,
): { hbar: string; usdc: string } | null {
  if (!body || typeof body !== 'object') return null
  const balance = (body as { balance?: { balance?: unknown; tokens?: unknown } }).balance
  const tiny = Number(balance?.balance)
  if (!Number.isFinite(tiny) || tiny < 0) return null
  const tokens = Array.isArray(balance?.tokens) ? balance.tokens : []
  const match = tokens.find((row) => {
    if (!row || typeof row !== 'object') return false
    return (row as { token_id?: unknown }).token_id === usdcTokenId
  }) as { balance?: unknown } | undefined
  const raw = Number(match?.balance ?? 0)
  return {
    hbar: formatTinybar(BigInt(Math.floor(tiny))),
    usdc: formatTokenUnits(BigInt(Math.floor(Number.isFinite(raw) && raw > 0 ? raw : 0)), decimals),
  }
}

export function formatTokenUnits(amount: bigint, decimals: number): string {
  const scale = 10n ** BigInt(Math.max(0, Math.min(18, decimals)))
  const whole = amount / scale
  const frac = (amount % scale).toString().padStart(decimals, '0').slice(0, 4)
  return `${whole.toString()}.${frac}`
}

/** HBAR as a JSON number, matching the smoke message where 1 means 1 HBAR. */
export function hbarInMessage(tinybar: bigint): number {
  return Math.round(Number(tinybar) / 1e8 * 10_000) / 10_000
}

/** USDC (or any HTS input) units for an HBAR tinybar amount at a USD price. */
export function hbarTinyToTokenUnits(tinybar: bigint, hbarUsd: number, decimals: number): bigint {
  if (tinybar <= 0n || !(hbarUsd > 0) || !Number.isInteger(decimals) || decimals < 0 || decimals > 18) return 0n
  const priceMicros = BigInt(Math.round(hbarUsd * 1_000_000))
  return (tinybar * priceMicros * 10n ** BigInt(decimals)) / (TINYBAR * 1_000_000n)
}

/**
 * The model is asked for tinybars. A small integer or a decimal is read as HBAR,
 * because "2" from the model means 2 HBAR, not 2 tinybars.
 */
export function parseModelAmount(raw: unknown): bigint | null {
  if (typeof raw === 'bigint') return raw >= 0n ? raw : null
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw < 0) return null
    if (Number.isInteger(raw) && raw >= 1_000_000) return BigInt(raw)
    return BigInt(Math.round(raw * 100_000_000))
  }
  if (typeof raw !== 'string') return null
  const text = raw.trim()
  if (!text) return null
  if (text.includes('.')) {
    const value = Number(text)
    if (!Number.isFinite(value) || value < 0) return null
    return BigInt(Math.round(value * 100_000_000))
  }
  if (!/^\d+$/.test(text)) return null
  const whole = BigInt(text)
  if (whole < MIN_MODEL_TINYBAR) return whole * TINYBAR
  return whole
}

function describeError(error: unknown, depth = 0): string {
  if (depth > 3 || error == null) return ''
  if (typeof error !== 'object') return String(error)
  const row = error as { message?: unknown; status?: unknown; statusCode?: unknown; cause?: unknown }
  return [row.status, row.statusCode, row.message, describeError(row.cause, depth + 1)]
    .filter((part) => part !== undefined && part !== null && part !== '')
    .join(' ')
}

export function publicError(error: unknown): string {
  return describeError(error)
    .replace(/bearer\s+\S+/gi, 'bearer [redacted]')
    .replace(/\bsk-[A-Za-z0-9_-]{8,}\b/g, '[redacted]')
    .replace(/([A-Z0-9_]*(?:KEY|TOKEN|SECRET)[A-Z0-9_]*)[=:]\s*\S+/gi, '$1=[redacted]')
    .replace(/0x[0-9a-fA-F]{64}/g, '0x[redacted]')
    .replace(/(^|[^0-9a-fA-F])[0-9a-fA-F]{64}(?![0-9a-fA-F])/g, '$1[redacted]')
    .slice(0, 400)
}

export function hashscanTx(network: string, hash: string): string {
  const net = network === 'mainnet' ? 'mainnet' : 'testnet'
  return `https://hashscan.io/${net}/transaction/${hash}`
}

export function hashscanTopic(network: string, topic: string): string {
  const net = network === 'mainnet' ? 'mainnet' : 'testnet'
  return `https://hashscan.io/${net}/topic/${topic}`
}

export function hashscanMessage(network: string, topic: string, sequence: number): string {
  return `${hashscanTopic(network, topic)}/message/${sequence}`
}
