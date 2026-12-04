import { isAddress, zeroAddress, type Address } from 'viem'
import { config } from '@/lib/config'
import type { RiskLevel } from './types'

/**
 * Expected RoundUpVault surface. The contract is not in this branch.
 * Calls are skipped until NEXT_PUBLIC_ROUNDUP_VAULT_ADDRESS is set.
 *
 * householdStatus(address) -> (uint256 roundupSaved, uint256 pending, uint256 lastDcaAt)
 * portfolioOf(address) -> (address[] tokens, uint256[] weightsBps, uint256[] balances)
 * setPortfolio(address household, address[] tokens, uint256[] weightsBps)
 * runDca(address household)
 *
 * Balances are 6-decimal token units, the same scale as USDC.
 * Symbols map through NEXT_PUBLIC_STOCK_TOKENS=mVOO:0xabc,mAAPL:0xdef.
 */
export const VAULT_NOT_DEPLOYED = 'Round-up vault is not deployed yet.'

export const roundupAbi = [
  {
    type: 'function',
    name: 'householdStatus',
    stateMutability: 'view',
    inputs: [{ name: 'household', type: 'address' }],
    outputs: [
      { name: 'roundupSaved', type: 'uint256' },
      { name: 'pending', type: 'uint256' },
      { name: 'lastDcaAt', type: 'uint256' },
    ],
  },
  {
    type: 'function',
    name: 'portfolioOf',
    stateMutability: 'view',
    inputs: [{ name: 'household', type: 'address' }],
    outputs: [
      { name: 'tokens', type: 'address[]' },
      { name: 'weightsBps', type: 'uint256[]' },
      { name: 'balances', type: 'uint256[]' },
    ],
  },
  {
    type: 'function',
    name: 'setPortfolio',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'household', type: 'address' },
      { name: 'tokens', type: 'address[]' },
      { name: 'weightsBps', type: 'uint256[]' },
    ],
    outputs: [],
  },
  {
    type: 'function',
    name: 'runDca',
    stateMutability: 'nonpayable',
    inputs: [{ name: 'household', type: 'address' }],
    outputs: [],
  },
] as const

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
    { symbol: 'mJNJ', name: 'Tokenized Johnson & Johnson', weightBps: 4000 },
    { symbol: 'mVOO', name: 'Tokenized broad US index', weightBps: 4000 },
    { symbol: 'mAAPL', name: 'Tokenized Apple', weightBps: 1000 },
    { symbol: 'mMSFT', name: 'Tokenized Microsoft', weightBps: 1000 },
  ],
  balanced: [
    { symbol: 'mVOO', name: 'Tokenized broad US index', weightBps: 4000 },
    { symbol: 'mJNJ', name: 'Tokenized Johnson & Johnson', weightBps: 2000 },
    { symbol: 'mAAPL', name: 'Tokenized Apple', weightBps: 2000 },
    { symbol: 'mMSFT', name: 'Tokenized Microsoft', weightBps: 2000 },
  ],
  growth: [
    { symbol: 'mAAPL', name: 'Tokenized Apple', weightBps: 3000 },
    { symbol: 'mMSFT', name: 'Tokenized Microsoft', weightBps: 3000 },
    { symbol: 'mVOO', name: 'Tokenized broad US index', weightBps: 2000 },
    { symbol: 'mJNJ', name: 'Tokenized Johnson & Johnson', weightBps: 2000 },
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
