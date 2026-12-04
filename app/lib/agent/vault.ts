import 'server-only'

import { isAddress, type Address } from 'viem'
import { config, formatUsdc, txUrl } from '@/lib/config'
import { publicClient, resolveHouseholdAddress } from '@/lib/lucho/chain'
import { roundUpVaultAbi } from '@/lib/portfolio'
import { sendKeeperCall } from './keeper'
import { getMemoryStore, setStoredPortfolio } from './memory/store'
import type { RiskLevel } from './types'
import {
  allocationError,
  describeWeights,
  parseStockTokens,
  proposeAllocation,
  roundupVaultAddress,
  VAULT_NOT_DEPLOYED,
} from './vault-abi'

/** One percent. RoundUpVault caps slippage at 50%. */
const DEFAULT_SLIPPAGE_BPS = 100n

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

function formatToken(amount: bigint): string {
  const scale = 10n ** 18n
  const whole = amount / scale
  const frac = (amount % scale).toString().padStart(18, '0').slice(0, 4)
  return `${whole.toString()}.${frac}`
}

export async function roundupStatus(): Promise<VaultResult> {
  const vault = roundupVaultAddress()
  if (!vault) return { deployed: false, confirmed: false, summary: VAULT_NOT_DEPLOYED }
  const family = await household()
  if (!family) return { deployed: true, confirmed: false, summary: 'The household name does not resolve yet.' }
  try {
    const saved = await publicClient.readContract({
      address: vault,
      abi: roundUpVaultAbi,
      functionName: 'savedChange',
      args: [family],
    })
    const swapped = await publicClient.readContract({
      address: vault,
      abi: roundUpVaultAbi,
      functionName: 'totalDca',
      args: [family],
    })
    return {
      deployed: true,
      confirmed: false,
      summary: `Round-up change saved ${formatUsdc(saved)}. Swapped into the basket ${formatUsdc(swapped)}.`,
    }
  } catch {
    return unavailable('savedChange')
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
      abi: roundUpVaultAbi,
      functionName: 'portfolioOf',
      args: [family],
    })
    const held = await publicClient.readContract({
      address: vault,
      abi: roundUpVaultAbi,
      functionName: 'holdingsOf',
      args: [family],
    })
    const directory = parseStockTokens(config.stockTokens)
    const tokens = row[0]
    const weights = row[1]
    if (tokens.length === 0) {
      return { deployed: true, confirmed: false, summary: 'The vault has no portfolio for CasaOlarte yet.' }
    }
    const amountOf = (token: Address) => {
      const index = held[0].findIndex((item) => item.toLowerCase() === token.toLowerCase())
      return index >= 0 ? held[1][index] : 0n
    }
    const lines = tokens.map((token, index) => {
      const symbol = directory.find((item) => item.address.toLowerCase() === token.toLowerCase())?.symbol ?? token
      const weight = Number(weights[index] ?? 0)
      return `${symbol} ${weight / 100}% (${formatToken(amountOf(token))} tokens)`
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
    summary: `${risk} allocation: ${describeWeights(weights)}. These are TESTNET MOCK stocks (oAAPL, oNVDA, oTSLA, oSPY). The household owner has to set this on the vault.${tail}`,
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
  const deployed = Boolean(roundupVaultAddress())
  if (problem) return { deployed, confirmed: false, summary: problem }
  await setStoredPortfolio(getMemoryStore(), householdId, { risk: input.risk ?? null, weights })
  const where = deployed ? '' : ` ${VAULT_NOT_DEPLOYED}`
  return {
    deployed,
    confirmed: false,
    summary: `Saved a proposal: ${describeWeights(weights)}. The household owner calls setPortfolio. Lucho does not send that transaction.${where}`,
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
  const sent = await sendKeeperCall({
    address: vault,
    abi: roundUpVaultAbi,
    functionName: 'dca',
    args: [family, DEFAULT_SLIPPAGE_BPS],
    gas: 4_000_000n,
  })
  const link = sent.hash ? txUrl(sent.hash) : undefined
  if (sent.confirmed) {
    return {
      deployed: true,
      confirmed: true,
      etherscan: link,
      summary: 'Confirmed. The keeper ran dca for CasaOlarte at 1% slippage.',
    }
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
