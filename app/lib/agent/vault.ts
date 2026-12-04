import 'server-only'

import { isAddress, type Address } from 'viem'
import { config, formatUsdc, txUrl } from '@/lib/config'
import { publicClient, resolveHouseholdAddress, sendLuchoCall, withLuchoSigner } from '@/lib/lucho/chain'
import { getMemoryStore, setStoredPortfolio } from './memory/store'
import type { RiskLevel } from './types'
import {
  allocationError,
  describeWeights,
  parseStockTokens,
  proposeAllocation,
  roundupAbi,
  roundupVaultAddress,
  VAULT_NOT_DEPLOYED,
} from './vault-abi'

export type VaultResult = {
  summary: string
  confirmed: boolean
  deployed: boolean
  reverted?: boolean
  etherscan?: string
  reason?: string
}

async function household(): Promise<Address | null> {
  const resolved = await resolveHouseholdAddress()
  if (resolved) return resolved
  return isAddress(config.bloxchain.basicAccount) ? config.bloxchain.basicAccount : null
}

function unavailable(view: string): VaultResult {
  return {
    deployed: true,
    confirmed: false,
    summary: `The round-up vault address is set, but ${view} is not available yet.`,
  }
}

export async function roundupStatus(): Promise<VaultResult> {
  const vault = roundupVaultAddress()
  if (!vault) return { deployed: false, confirmed: false, summary: VAULT_NOT_DEPLOYED }
  const family = await household()
  if (!family) return { deployed: true, confirmed: false, summary: 'The household name does not resolve yet.' }
  try {
    const status = await publicClient.readContract({
      address: vault,
      abi: roundupAbi,
      functionName: 'householdStatus',
      args: [family],
    })
    const when = status[2] > 0n ? new Date(Number(status[2]) * 1000).toISOString() : 'never'
    return {
      deployed: true,
      confirmed: false,
      summary: `Round-up change saved ${formatUsdc(status[0])}. Pending ${formatUsdc(status[1])}. Last DCA ${when}.`,
    }
  } catch {
    return unavailable('householdStatus')
  }
}

export async function portfolioView(householdId: string): Promise<VaultResult & { weights?: { symbol: string; weightBps: number }[] }> {
  const vault = roundupVaultAddress()
  const memory = await getMemoryStore().load(householdId)
  const saved = memory.portfolio
  if (!vault) {
    const extra = saved?.weights.length
      ? ` A preference is saved locally: ${describeWeights(saved.weights)}. It is not on chain.`
      : ''
    return { deployed: false, confirmed: false, summary: `${VAULT_NOT_DEPLOYED}${extra}`, weights: saved?.weights }
  }
  const family = await household()
  if (!family) return { deployed: true, confirmed: false, summary: 'The household name does not resolve yet.' }
  try {
    const row = await publicClient.readContract({
      address: vault,
      abi: roundupAbi,
      functionName: 'portfolioOf',
      args: [family],
    })
    const directory = parseStockTokens(config.stockTokens)
    const tokens = row[0]
    const weights = row[1]
    const balances = row[2]
    if (tokens.length === 0) {
      return { deployed: true, confirmed: false, summary: 'The vault has no portfolio for CasaOlarte yet.' }
    }
    const lines = tokens.map((token, index) => {
      const symbol = directory.find((item) => item.address.toLowerCase() === token.toLowerCase())?.symbol ?? token
      const weight = weights[index] ?? 0n
      const balance = balances[index] ?? 0n
      return `${symbol} ${Number(weight) / 100}% (${formatUsdc(balance)})`
    })
    return { deployed: true, confirmed: false, summary: `Portfolio on the vault: ${lines.join(', ')}.` }
  } catch {
    return unavailable('portfolioOf')
  }
}

export function proposePortfolio(risk: RiskLevel): VaultResult & { weights: { symbol: string; name: string; weightBps: number }[] } {
  const weights = proposeAllocation(risk)
  const deployed = Boolean(roundupVaultAddress())
  const tail = deployed ? '' : ` ${VAULT_NOT_DEPLOYED}`
  return {
    deployed,
    confirmed: false,
    weights,
    summary: `${risk} allocation: ${describeWeights(weights)}. This is a hypothetical mix of tokenized stocks.${tail}`,
  }
}

export async function applyPortfolio(
  householdId: string,
  input: { risk?: RiskLevel; weights?: { symbol: string; weightBps: number }[] },
): Promise<VaultResult> {
  const weights = input.weights?.length
    ? input.weights
    : input.risk
      ? proposeAllocation(input.risk).map(({ symbol, weightBps }) => ({ symbol, weightBps }))
      : []
  const problem = allocationError(weights)
  if (problem) return { deployed: Boolean(roundupVaultAddress()), confirmed: false, summary: problem }
  await setStoredPortfolio(getMemoryStore(), householdId, { risk: input.risk ?? null, weights })
  const vault = roundupVaultAddress()
  if (!vault) {
    return {
      deployed: false,
      confirmed: false,
      summary: `${VAULT_NOT_DEPLOYED} The preference is saved (${describeWeights(weights)}) and will be sent once NEXT_PUBLIC_ROUNDUP_VAULT_ADDRESS is set. No transaction was sent.`,
    }
  }
  const directory = parseStockTokens(config.stockTokens)
  const missing = weights.filter((row) => !directory.some((item) => item.symbol.toLowerCase() === row.symbol.toLowerCase()))
  if (missing.length) {
    return {
      deployed: true,
      confirmed: false,
      summary: `Tokenized stock addresses are not configured yet (NEXT_PUBLIC_STOCK_TOKENS). Missing ${missing.map((row) => row.symbol).join(', ')}. The preference is saved. No transaction was sent.`,
    }
  }
  const family = await household()
  if (!family) {
    return { deployed: true, confirmed: false, summary: 'The household name does not resolve yet. No transaction was sent.' }
  }
  const tokens = weights.map((row) => {
    const hit = directory.find((item) => item.symbol.toLowerCase() === row.symbol.toLowerCase())
    return hit!.address
  })
  const sent = await withLuchoSigner(() => sendLuchoCall({
    address: vault,
    abi: roundupAbi,
    functionName: 'setPortfolio',
    args: [family, tokens, weights.map((row) => BigInt(row.weightBps))],
    gas: 4_000_000n,
  }))
  const link = sent.hash ? txUrl(sent.hash) : undefined
  if (sent.confirmed) {
    return {
      deployed: true,
      confirmed: true,
      etherscan: link,
      summary: `Confirmed. Portfolio set on the round-up vault: ${describeWeights(weights)}.`,
    }
  }
  return {
    deployed: true,
    confirmed: false,
    reverted: sent.reverted,
    reason: sent.reason,
    etherscan: link,
    summary: sent.hash
      ? `The chain rejected the portfolio: ${sent.reason}`
      : `No transaction was confirmed. ${sent.reason}`,
  }
}

export async function runDca(): Promise<VaultResult> {
  const vault = roundupVaultAddress()
  if (!vault) {
    return { deployed: false, confirmed: false, summary: `${VAULT_NOT_DEPLOYED} No transaction was sent.` }
  }
  const family = await household()
  if (!family) {
    return { deployed: true, confirmed: false, summary: 'The household name does not resolve yet. No transaction was sent.' }
  }
  const sent = await withLuchoSigner(() => sendLuchoCall({
    address: vault,
    abi: roundupAbi,
    functionName: 'runDca',
    args: [family],
    gas: 4_000_000n,
  }))
  const link = sent.hash ? txUrl(sent.hash) : undefined
  if (sent.confirmed) {
    return { deployed: true, confirmed: true, etherscan: link, summary: 'Confirmed. One DCA ran on the round-up vault.' }
  }
  return {
    deployed: true,
    confirmed: false,
    reverted: sent.reverted,
    reason: sent.reason,
    etherscan: link,
    summary: sent.hash
      ? `The chain rejected the DCA: ${sent.reason}`
      : `No transaction was confirmed. ${sent.reason}`,
  }
}
