/** HBAR/USD from the mirror node is the size. The pool is the swap venue. */

import { hederaConfig } from './config'
import { summarizePrices } from './math'
import type { PublicSignal } from './types'

const TIMEOUT_MS = 8_000
const CACHE_MS = 5 * 60_000
const HISTORY_DAYS = 30

type Cache = { at: number; signal: PublicSignal }
let cache: Cache | null = null

async function getJson(url: string): Promise<unknown> {
  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), cache: 'no-store' })
  if (!response.ok) throw new Error(`Signal request failed (${response.status}).`)
  return response.json() as Promise<unknown>
}

/** USD per HBAR from a mirror-node exchange-rate body. */
export function exchangeRateUsd(body: unknown): number {
  if (!body || typeof body !== 'object') return 0
  const rate = (body as { current_rate?: { cent_equivalent?: unknown; hbar_equivalent?: unknown } }).current_rate
  const cents = Number(rate?.cent_equivalent)
  const hbars = Number(rate?.hbar_equivalent)
  if (!(cents > 0) || !(hbars > 0)) return 0
  return cents / hbars / 100
}

function closesFrom(body: unknown): number[] {
  if (!Array.isArray(body)) return []
  const rows = body
    .map((row) => {
      if (!row || typeof row !== 'object') return null
      const item = row as { close?: unknown; timestampSeconds?: unknown }
      const close = Number(item.close)
      const at = Number(item.timestampSeconds)
      if (!(close > 0)) return null
      return { close, at: Number.isFinite(at) ? at : 0 }
    })
    .filter((row): row is { close: number; at: number } => Boolean(row))
  rows.sort((a, b) => a.at - b.at)
  return rows.map((row) => row.close)
}

/**
 * One sample a day. The mirror node returns the rate active at a timestamp,
 * not a range, so the trailing average is built from those daily points.
 */
async function mirrorHistory(mirror: string): Promise<number[]> {
  const now = Math.floor(Date.now() / 1000)
  const stamps = Array.from({ length: HISTORY_DAYS + 1 }, (_, index) => now - (HISTORY_DAYS - index) * 86400)
  const found: { at: number; price: number }[] = []
  let cursor = 0
  async function worker() {
    while (cursor < stamps.length) {
      const at = stamps[cursor]
      cursor += 1
      if (at === undefined) return
      try {
        const price = exchangeRateUsd(await getJson(`${mirror}/api/v1/network/exchangerate?timestamp=${at}`))
        if (price > 0) found.push({ at, price })
      } catch {
        // One missing day does not drop the rest of the series.
      }
    }
  }
  await Promise.all(Array.from({ length: 6 }, () => worker()))
  found.sort((a, b) => a.at - b.at)
  return found.map((row) => row.price)
}

/** Latest synthetic conversion close. Shown beside the decision, not used to size it. */
async function poolSpot(apiUrl: string, poolId: string): Promise<number> {
  const now = Math.floor(Date.now() / 1000)
  try {
    const url = `${apiUrl}/v2/pools/conversionRates/${encodeURIComponent(poolId)}?interval=HOUR&from=${now - 2 * 86400}&to=${now}`
    const closes = closesFrom(await getJson(url))
    return closes.at(-1) ?? 0
  } catch {
    return 0
  }
}

function blank(tokenId: string, source: string): PublicSignal {
  return {
    symbol: 'USDC',
    tokenId,
    spot: 0,
    avg7: 0,
    avg30: 0,
    vol: 0,
    drawdown: 0,
    hbarUsd: 0,
    closes: [],
    poolSpot: 0,
    source,
    stale: false,
    note: 'The buy size uses the mirror-node HBAR/USD rate. Testnet pool prices are synthetic.',
  }
}

export async function loadSignal(force = false): Promise<PublicSignal> {
  const cfg = hederaConfig()
  if (!force && cache && Date.now() - cache.at < CACHE_MS) return cache.signal
  try {
    const [prices, pool] = await Promise.all([
      mirrorHistory(cfg.mirrorUrl),
      poolSpot(cfg.apiUrl, cfg.candlePoolId),
    ])
    const stats = summarizePrices(prices)
    if (!(stats.spot > 0)) throw new Error('No HBAR/USD rate came back.')
    const signal: PublicSignal = {
      symbol: 'USDC',
      tokenId: cfg.usdcTokenId,
      spot: stats.spot,
      avg7: stats.avg7,
      avg30: stats.avg30,
      vol: stats.vol,
      drawdown: stats.drawdown,
      hbarUsd: stats.spot,
      closes: prices,
      poolSpot: pool,
      source: `mirror exchange rate, ${prices.length} daily samples`,
      stale: false,
      note: 'The buy size uses the mirror-node HBAR/USD rate. The SaucerSwap pool is only the swap venue. Testnet pool prices are synthetic.',
    }
    cache = { at: Date.now(), signal }
    return signal
  } catch (error) {
    if (cache) return { ...cache.signal, stale: true }
    const message = error instanceof Error ? error.message : 'Price feeds failed.'
    return blank(cfg.usdcTokenId, message.slice(0, 160))
  }
}
