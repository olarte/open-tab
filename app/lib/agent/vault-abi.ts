import { isAddress, zeroAddress, type Address } from 'viem'
import { config } from '@/lib/config'
import type { RiskLevel } from './types'

/**
 * Helpers for the TESTNET MOCK stocks. Chain calls use roundUpVaultAbi in portfolio.ts.
 * setPortfolio is the household owner's transaction. Lucho only saves a proposal.
 * dca is keeper-only and uses ROUNDUP_KEEPER_PRIVATE_KEY.
 *
 * NEXT_PUBLIC_STOCK_TOKENS=oAAPL:0x…,oNVDA:0x…,oTSLA:0x…,oSPY:0x…
 */
export const VAULT_NOT_DEPLOYED = 'Round-up vault is not deployed yet.'

export function roundupVaultAddress(): Address | null {
  const raw = config.contracts.roundupVault
  if (!raw || raw.toLowerCase() === zeroAddress || !isAddress(raw)) return null
  return raw
}

export type StockToken = { symbol: string; address: Address }

export function parseStockTokens(raw: string | undefined): StockToken[] {
  if (!raw) return []
  const out: StockToken[] = []
  for (const part of raw.split(',')) {
    const [symbol, address] = part.split(':').map((piece) => piece.trim())
    if (!symbol || !address || !isAddress(address) || address.toLowerCase() === zeroAddress) continue
    out.push({ symbol, address })
  }
  return out
}

export type AllocationRow = { symbol: string; name: string; weightBps: number }

const MODEL: Record<RiskLevel, AllocationRow[]> = {
  conservative: [
    { symbol: 'oSPY', name: 'TESTNET MOCK S&P 500', weightBps: 5000 },
    { symbol: 'oAAPL', name: 'TESTNET MOCK Apple', weightBps: 2500 },
    { symbol: 'oNVDA', name: 'TESTNET MOCK Nvidia', weightBps: 1500 },
    { symbol: 'oTSLA', name: 'TESTNET MOCK Tesla', weightBps: 1000 },
  ],
  balanced: [
    { symbol: 'oSPY', name: 'TESTNET MOCK S&P 500', weightBps: 4000 },
    { symbol: 'oAAPL', name: 'TESTNET MOCK Apple', weightBps: 2500 },
    { symbol: 'oNVDA', name: 'TESTNET MOCK Nvidia', weightBps: 2000 },
    { symbol: 'oTSLA', name: 'TESTNET MOCK Tesla', weightBps: 1500 },
  ],
  growth: [
    { symbol: 'oNVDA', name: 'TESTNET MOCK Nvidia', weightBps: 3500 },
    { symbol: 'oTSLA', name: 'TESTNET MOCK Tesla', weightBps: 3000 },
    { symbol: 'oAAPL', name: 'TESTNET MOCK Apple', weightBps: 2000 },
    { symbol: 'oSPY', name: 'TESTNET MOCK S&P 500', weightBps: 1500 },
  ],
}

export function proposeAllocation(risk: RiskLevel): AllocationRow[] {
  return MODEL[risk].map((row) => ({ ...row }))
}

export function allocationError(weights: { symbol: string; weightBps: number }[]): string | null {
  if (weights.length === 0) return 'The portfolio is empty. No transaction was sent.'
  if (weights.length > 8) return 'Use at most 8 holdings. No transaction was sent.'
  const seen = new Set<string>()
  let sum = 0
  for (const row of weights) {
    const symbol = row.symbol.trim()
    if (!symbol) return 'A holding is missing its symbol. No transaction was sent.'
    const key = symbol.toLowerCase()
    if (seen.has(key)) return `Duplicate symbol ${symbol}. No transaction was sent.`
    seen.add(key)
    if (!Number.isInteger(row.weightBps) || row.weightBps < 0 || row.weightBps > 10_000) {
      return 'Weights must be whole basis points. No transaction was sent.'
    }
    sum += row.weightBps
  }
  if (sum !== 10_000) return `Weights must add up to 100%. They add up to ${sum / 100}%. No transaction was sent.`
  return null
}

export function describeWeights(weights: { symbol: string; weightBps: number }[]): string {
  return weights.map((row) => `${row.symbol} ${row.weightBps / 100}%`).join(', ')
}
