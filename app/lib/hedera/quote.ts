/**
 * SaucerSwap V1 quote. Same call as ethers v6:
 * router.getAmountsOut(amountIn, [WHBAR, USDC]).
 * amountIn is tinybars. 100000000 (1 HBAR) quoted about 2.45 USDC on testnet.
 */

import { decodeFunctionResult, encodeFunctionData } from 'viem'
import { hederaConfig } from './config'
import { publicError } from './units'

export const v1RouterAbi = [
  {
    type: 'function',
    name: 'getAmountsOut',
    stateMutability: 'view',
    inputs: [
      { name: 'amountIn', type: 'uint256' },
      { name: 'path', type: 'address[]' },
    ],
    outputs: [{ name: 'amounts', type: 'uint256[]' }],
  },
  {
    type: 'function',
    name: 'swapExactETHForTokens',
    stateMutability: 'payable',
    inputs: [
      { name: 'amountOutMin', type: 'uint256' },
      { name: 'path', type: 'address[]' },
      { name: 'to', type: 'address' },
      { name: 'deadline', type: 'uint256' },
    ],
    outputs: [{ name: 'amounts', type: 'uint256[]' }],
  },
] as const

export function swapPath(): [`0x${string}`, `0x${string}`] {
  const cfg = hederaConfig()
  return [cfg.whbar, cfg.usdc]
}

function asAmounts(decoded: unknown): bigint[] {
  if (Array.isArray(decoded) && decoded.length && typeof decoded[0] === 'bigint') return decoded as bigint[]
  if (Array.isArray(decoded) && Array.isArray(decoded[0])) return decoded[0] as bigint[]
  throw new Error('The quote result was not a pair of amounts.')
}

export async function quoteExact(amountInTinybar: bigint): Promise<bigint> {
  if (amountInTinybar <= 0n) throw new Error('Quote amount must be positive.')
  const cfg = hederaConfig()
  const data = encodeFunctionData({
    abi: v1RouterAbi,
    functionName: 'getAmountsOut',
    args: [amountInTinybar, swapPath()],
  })
  const response = await fetch(`${cfg.mirrorUrl}/api/v1/contracts/call`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ block: 'latest', to: cfg.router, data }),
    signal: AbortSignal.timeout(8_000),
  })
  const body = await response.json() as { result?: string }
  if (!body.result || body.result === '0x') {
    throw new Error(publicError(new Error('The router quote returned no result.')))
  }
  const decoded = decodeFunctionResult({ abi: v1RouterAbi, functionName: 'getAmountsOut', data: body.result as `0x${string}` })
  const amounts = asAmounts(decoded)
  const out = amounts[amounts.length - 1]
  if (out === undefined || out <= 0n) throw new Error('The router quoted zero USDC.')
  return out
}

export function amountOutMin(quoted: bigint, slippageBps: number): bigint {
  const bps = BigInt(Math.max(0, Math.min(10_000, Math.round(slippageBps))))
  return quoted * (10_000n - bps) / 10_000n
}
