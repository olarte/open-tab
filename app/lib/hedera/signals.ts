/** HBAR/USD from the mirror node, and hourly pool-91 candles for the average and volatility. */

import { hederaConfig } from './config'
import { summarizeHourly } from './math'
import type { PublicSignal } from './types'

const TIMEOUT_MS = 8_000
const CACHE_MS = 60_000

type Cache = { at: number; signal: PublicSignal }
let cache: Cache | null = null

async function getJson(url: string): Promise<unknown> {
  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), cache: 'no-store' })
  if (!response.ok) throw new Error(`Signal request failed (${response.status}).`)
  return response.json() as Promise<unknown>
}

function hbarUsd(body: unknown): number {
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

function downsample(values: number[], points = 48): number[] {
  if (values.length <= points) return values
  const out: number[] = []
  for (let i = 0; i < points; i += 1) {
    const index = Math.round((i * (values.length - 1)) / (points - 1))
    out.push(values[index] ?? 0)
  }
  return out
}

async function hourlyCloses(apiUrl: string, poolId: string): Promise<number[]> {
  const now = Math.floor(Date.now() / 1000)
  const windows = [29, 7]
  let lastError: unknown = null
  for (const days of windows) {
    const url = `${apiUrl}/v2/pools/conversionRates/${encodeURIComponent(poolId)}?interval=HOUR&from=${now - days * 86400}&to=${now}`
    try {
      const closes = closesFrom(await getJson(url))
      if (closes.length) return closes
    } catch (error) {
      lastError = error
    }
  }
  if (lastError) throw lastError
  return []
}

export async function loadSignal(force = false): Promise<PublicSignal> {
  const cfg = hederaConfig()
  if (!force && cache && Date.now() - cache.at < CACHE_MS) return cache.signal
  try {
    const [rateBody, closes] = await Promise.all([
      getJson(`${cfg.mirrorUrl}/api/v1/network/exchangerate`).catch(() => null),
      hourlyCloses(cfg.apiUrl, cfg.candlePoolId),
    ])
    const stats = summarizeHourly(closes)
    const usd = hbarUsd(rateBody)
    if (!(stats.spot > 0) && !(usd > 0)) throw new Error('No price came back.')
    const signal: PublicSignal = {
      symbol: 'USDC',
      tokenId: cfg.usdcTokenId,
      spot: stats.spot,
      avg7: stats.avg7,
      avg30: stats.avg30,
      vol: stats.vol,
      drawdown: stats.drawdown,
      hbarUsd: usd,
      closes: downsample(closes),
      source: closes.length ? `hourly candles, pool ${cfg.candlePoolId}` : 'mirror HBAR/USD only',
      stale: false,
      note: 'Testnet pool liquidity and prices are synthetic.',
    }
    cache = { at: Date.now(), signal }
    return signal
  } catch (error) {
    if (cache) return { ...cache.signal, stale: true }
    const message = error instanceof Error ? error.message : 'Price feeds failed.'
    return {
      symbol: 'USDC',
      tokenId: cfg.usdcTokenId,
      spot: 0,
      avg7: 0,
      avg30: 0,
      vol: 0,
      drawdown: 0,
      hbarUsd: 0,
      closes: [],
      source: message.slice(0, 160),
      stale: false,
      note: 'Testnet pool liquidity and prices are synthetic.',
    }
  }
}
