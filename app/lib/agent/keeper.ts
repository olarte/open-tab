import 'server-only'

import {
  BaseError,
  ContractFunctionRevertedError,
  createWalletClient,
  encodeFunctionData,
  http,
  type Address,
  type Hex,
} from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { sepolia } from 'viem/chains'
import { publicClient } from '@/lib/lucho/chain'

const rpc = process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL || 'https://ethereum-sepolia-rpc.publicnode.com'

let keeperTail: Promise<unknown> = Promise.resolve()

function redact(text: string): string {
  const key = process.env.ROUNDUP_KEEPER_PRIVATE_KEY
  if (!key || key.length < 8 || !text.includes(key)) return text
  return text.split(key).join('[redacted]')
}

function revertReason(error: unknown): string {
  let text: string
  if (error instanceof BaseError) {
    const reverted = error.walk((item) => item instanceof ContractFunctionRevertedError)
    if (reverted instanceof ContractFunctionRevertedError) {
      text = reverted.reason || reverted.data?.errorName || reverted.shortMessage
    } else {
      text = error.shortMessage
    }
  } else {
    text = error instanceof Error ? error.message : 'The call failed'
  }
  return redact(text)
}

function keeperAccount() {
  const key = process.env.ROUNDUP_KEEPER_PRIVATE_KEY
  if (!key || !/^0x[0-9a-fA-F]{64}$/.test(key)) return null
  return privateKeyToAccount(key as Hex)
}

/**
 * Sends RoundUpVault.dca. The keeper key is read here and is never returned or logged.
 */
export function sendKeeperCall(params: {
  address: Address
  abi: readonly unknown[]
  functionName: string
  args: readonly unknown[]
  gas?: bigint
}): Promise<{ hash?: Hex; confirmed: boolean; reverted: boolean; reason?: string }> {
  const run = keeperTail.then(() => send(params), () => send(params))
  keeperTail = run.then(
    () => undefined,
    () => undefined,
  )
  return run
}

async function send(params: {
  address: Address
  abi: readonly unknown[]
  functionName: string
  args: readonly unknown[]
  gas?: bigint
}): Promise<{ hash?: Hex; confirmed: boolean; reverted: boolean; reason?: string }> {
  const account = keeperAccount()
  if (!account) {
    return {
      confirmed: false,
      reverted: false,
      reason: 'ROUNDUP_KEEPER_PRIVATE_KEY is not set. No transaction was sent.',
    }
  }
  const wallet = createWalletClient({ account, chain: sepolia, transport: http(rpc) })
  let predicted = ''
  try {
    await publicClient.simulateContract({
      address: params.address,
      abi: params.abi,
      functionName: params.functionName,
      args: params.args,
      account,
    } as never)
  } catch (error) {
    predicted = revertReason(error)
  }
  try {
    const hash = await wallet.sendTransaction({
      to: params.address,
      data: encodeFunctionData({
        abi: params.abi,
        functionName: params.functionName,
        args: params.args,
      } as never),
      gas: params.gas ?? 4_000_000n,
    })
    const receipt = await publicClient.waitForTransactionReceipt({ hash, timeout: 45_000 })
    if (receipt.status === 'reverted') {
      return { hash, confirmed: false, reverted: true, reason: predicted || 'The transaction reverted.' }
    }
    return { hash, confirmed: true, reverted: false }
  } catch (error) {
    return { confirmed: false, reverted: Boolean(predicted), reason: predicted || revertReason(error) }
  }
}
