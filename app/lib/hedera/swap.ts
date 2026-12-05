/**
 * SaucerSwap V1 swap. Same call as ethers v6 Contract.swapExactETHForTokens:
 *   swapExactETHForTokens(amountOutMin, [WHBAR, USDC], recipient, deadline, { value })
 * Hashio wants `value` in 18-decimal weibars. The router still sees tinybars,
 * so value is amountInTinybar * 10^10.
 */

import { createPublicClient, createWalletClient, defineChain, http } from 'viem'
import { hederaConfig } from './config'
import { luchoKey } from './keys'
import { amountOutMin, quoteExact, swapPath, v1RouterAbi } from './quote'
import { publicError, tinybarToRelayWei } from './units'

const erc20Balance = [{
  type: 'function',
  name: 'balanceOf',
  stateMutability: 'view',
  inputs: [{ name: 'account', type: 'address' }],
  outputs: [{ type: 'uint256' }],
}] as const

function chain() {
  const cfg = hederaConfig()
  return defineChain({
    id: cfg.chainId,
    name: 'Hedera Testnet',
    nativeCurrency: { name: 'HBAR', symbol: 'HBAR', decimals: 18 },
    rpcUrls: { default: { http: [cfg.jsonRpcUrl] } },
  })
}

async function usdcBalance(holder: `0x${string}`): Promise<bigint | null> {
  try {
    const cfg = hederaConfig()
    const client = createPublicClient({ chain: chain(), transport: http(cfg.jsonRpcUrl) })
    return await client.readContract({
      address: cfg.usdc,
      abi: erc20Balance,
      functionName: 'balanceOf',
      args: [holder],
    })
  } catch {
    return null
  }
}

export async function executeSwap(input: {
  amountInTinybar: bigint
  slippageBps: number
}): Promise<{ hash: `0x${string}`; status: 'success' | 'reverted'; amountOut: bigint; quoted: bigint }> {
  const key = luchoKey()
  if (!key) throw new Error('HEDERA_LUCHO_PRIVATE_KEY is not set. No swap was sent.')
  const cfg = hederaConfig()
  const quoted = await quoteExact(input.amountInTinybar)
  const minimum = amountOutMin(quoted, input.slippageBps)
  const before = await usdcBalance(key.account.address)
  const hedera = chain()
  const wallet = createWalletClient({ account: key.account, chain: hedera, transport: http(cfg.jsonRpcUrl) })
  const publicClient = createPublicClient({ chain: hedera, transport: http(cfg.jsonRpcUrl) })
  let hash: `0x${string}`
  try {
    hash = await wallet.writeContract({
      address: cfg.router,
      abi: v1RouterAbi,
      functionName: 'swapExactETHForTokens',
      args: [minimum, swapPath(), key.account.address, BigInt(Math.floor(Date.now() / 1000) + 180)],
      value: tinybarToRelayWei(input.amountInTinybar, cfg.weibarPerTinybar),
      gas: 500_000n,
    })
  } catch (error) {
    throw new Error(publicError(error))
  }
  const receipt = await publicClient.waitForTransactionReceipt({ hash, timeout: 45_000 })
  const after = await usdcBalance(key.account.address)
  const gained = before !== null && after !== null && after > before ? after - before : quoted
  return {
    hash,
    status: receipt.status === 'success' ? 'success' : 'reverted',
    amountOut: gained,
    quoted,
  }
}
