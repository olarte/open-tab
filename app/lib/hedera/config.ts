/** Public Hedera testnet defaults. The private key is never read here. */

import { toEvmAddress } from './units'

export type HederaConfig = {
  network: string
  jsonRpcUrl: string
  mirrorUrl: string
  chainId: number
  apiUrl: string
  routerId: string
  router: `0x${string}`
  whbarTokenId: string
  whbar: `0x${string}`
  usdcTokenId: string
  usdc: `0x${string}`
  usdcDecimals: number
  v1PoolId: string
  candlePoolId: string
  accountId: string
  evmAddress: `0x${string}`
  topicId: string
  maxBuyHbar: number
  maxDayHbar: number
  monthlyBudgetHbar: number
  maxSlippageBps: number
  feeReserveHbar: number
  availableHbar: number | null
  requireApproval: boolean
  dryRun: boolean
  keyConfigured: boolean
  weibarPerTinybar: bigint
}

type Env = Record<string, string | undefined>

function num(env: Env, name: string, fallback: number): number {
  const raw = env[name]
  if (raw === undefined || raw.trim() === '') return fallback
  const value = Number(raw)
  return Number.isFinite(value) && value >= 0 ? value : fallback
}

function flag(env: Env, name: string): boolean {
  return ['1', 'true', 'yes'].includes((env[name] || '').trim().toLowerCase())
}

function id(env: Env, name: string, fallback: string): string {
  const raw = env[name]?.trim()
  return raw || fallback
}

export function hederaConfig(env: Env = process.env): HederaConfig {
  const network = (env.HEDERA_NETWORK || 'testnet').trim().toLowerCase() || 'testnet'
  const routerId = id(env, 'HEDERA_ROUTER_ID', '0.0.19264')
  const whbarTokenId = id(env, 'HEDERA_WHBAR_TOKEN_ID', '0.0.15058')
  const usdcTokenId = id(env, 'HEDERA_USDC_TOKEN_ID', '0.0.5449')
  const evm = id(env, 'HEDERA_LUCHO_EVM_ADDRESS', '0x381c143ddd3fa36b1816642c70f836dd3f162370')
  const scaleRaw = env.HEDERA_WEIBAR_PER_TINYBAR?.trim()
  const scale = scaleRaw && /^\d+$/.test(scaleRaw) ? BigInt(scaleRaw) : 10n ** 10n
  const availableRaw = env.HEDERA_AVAILABLE_HBAR?.trim()
  const available = availableRaw && Number.isFinite(Number(availableRaw)) ? Number(availableRaw) : null
  return {
    network,
    jsonRpcUrl: id(env, 'HEDERA_JSON_RPC_URL', 'https://testnet.hashio.io/api'),
    mirrorUrl: id(env, 'HEDERA_MIRROR_URL', 'https://testnet.mirrornode.hedera.com').replace(/\/$/, ''),
    chainId: Math.round(num(env, 'HEDERA_CHAIN_ID', 296)) || 296,
    apiUrl: id(env, 'HEDERA_API_URL', 'https://test-api.saucerswap.finance').replace(/\/$/, ''),
    routerId,
    router: toEvmAddress(routerId),
    whbarTokenId,
    whbar: toEvmAddress(whbarTokenId),
    usdcTokenId,
    usdc: toEvmAddress(usdcTokenId),
    usdcDecimals: Math.round(num(env, 'HEDERA_USDC_DECIMALS', 6)) || 6,
    v1PoolId: id(env, 'HEDERA_V1_POOL_ID', '0.0.2661044'),
    candlePoolId: id(env, 'HEDERA_CANDLE_POOL_ID', '91'),
    accountId: id(env, 'HEDERA_LUCHO_ACCOUNT_ID', '0.0.11752243'),
    evmAddress: toEvmAddress(evm),
    topicId: id(env, 'HEDERA_DCA_TOPIC_ID', '0.0.11752271'),
    maxBuyHbar: num(env, 'HEDERA_MAX_BUY_HBAR', 0.5),
    maxDayHbar: num(env, 'HEDERA_MAX_DAY_HBAR', 2),
    monthlyBudgetHbar: num(env, 'HEDERA_MONTHLY_BUDGET_HBAR', 2),
    maxSlippageBps: Math.round(num(env, 'HEDERA_MAX_SLIPPAGE_BPS', 100)) || 100,
    feeReserveHbar: num(env, 'HEDERA_FEE_RESERVE_HBAR', 1),
    availableHbar: available,
    requireApproval: flag(env, 'HEDERA_DCA_REQUIRE_APPROVAL'),
    dryRun: flag(env, 'DRY_RUN'),
    keyConfigured: Boolean(env.HEDERA_LUCHO_PRIVATE_KEY?.trim()),
    weibarPerTinybar: scale > 0n ? scale : 10n ** 10n,
  }
}
