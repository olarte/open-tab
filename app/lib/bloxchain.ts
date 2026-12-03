import { type Hex, type Log, decodeErrorResult, parseEventLogs } from 'viem'

/**
 * EngineBlox TxStatus. The outer transaction can succeed while the inner
 * call is FAILED or REJECTED. Those two are shown as "rejected".
 *
 * UNDEFINED 0, PENDING 1, EXECUTING 2, PROCESSING_PAYMENT 3,
 * CANCELLED 4, COMPLETED 5, FAILED 6, REJECTED 7
 */
export const TxStatus = {
  UNDEFINED: 0,
  PENDING: 1,
  EXECUTING: 2,
  PROCESSING_PAYMENT: 3,
  CANCELLED: 4,
  COMPLETED: 5,
  FAILED: 6,
  REJECTED: 7,
} as const

export type ExecutionLabel = 'completed' | 'rejected' | 'cancelled' | 'pending' | 'unknown'

/**
 * Current EngineBlox event. The last field is resultHash.
 * Signature: TransactionEvent(uint256,bytes4,uint8,address,address,bytes32,bytes32)
 * Topic verified against Sepolia tx 0x5babf6fd…26622c0.
 */
export const transactionEvent = {
  type: 'event',
  name: 'TransactionEvent',
  inputs: [
    { name: 'txId', type: 'uint256', indexed: true },
    { name: 'functionHash', type: 'bytes4', indexed: true },
    { name: 'status', type: 'uint8', indexed: false },
    { name: 'requester', type: 'address', indexed: true },
    { name: 'target', type: 'address', indexed: false },
    { name: 'operationType', type: 'bytes32', indexed: false },
    { name: 'resultHash', type: 'bytes32', indexed: false },
  ],
} as const

export const txExecutionResultEvent = {
  type: 'event',
  name: 'TxExecutionResult',
  inputs: [
    { name: 'txId', type: 'uint256', indexed: true },
    { name: 'result', type: 'bytes', indexed: false },
  ],
} as const

export interface ExecutionView {
  txId: string
  status: number
  label: ExecutionLabel
  target: string
  requester: string
  reason: string
}

export function executionLabel(status: number): ExecutionLabel {
  if (status === TxStatus.COMPLETED) return 'completed'
  if (status === TxStatus.FAILED || status === TxStatus.REJECTED) return 'rejected'
  if (status === TxStatus.CANCELLED) return 'cancelled'
  if (
    status === TxStatus.PENDING ||
    status === TxStatus.EXECUTING ||
    status === TxStatus.PROCESSING_PAYMENT
  ) {
    return 'pending'
  }
  return 'unknown'
}

export function labelFromStatuses(statuses: number[]): ExecutionLabel {
  if (statuses.length === 0) return 'unknown'
  if (statuses.some((status) => executionLabel(status) === 'rejected')) return 'rejected'
  if (statuses.every((status) => executionLabel(status) === 'completed')) return 'completed'
  if (statuses.some((status) => executionLabel(status) === 'cancelled')) return 'cancelled'
  if (statuses.some((status) => executionLabel(status) === 'pending')) return 'pending'
  return 'unknown'
}

const errorStringAbi = [
  {
    type: 'error',
    name: 'Error',
    inputs: [{ name: 'message', type: 'string' }],
  },
] as const

export function revertReason(result: Hex): string {
  if (!result || result === '0x' || !result.startsWith('0x08c379a0')) return ''
  try {
    return decodeErrorResult({ abi: errorStringAbi, data: result }).args[0]
  } catch {
    return ''
  }
}

export function readExecutions(logs: Log[]): ExecutionView[] {
  const parsed = parseEventLogs({
    abi: [transactionEvent, txExecutionResultEvent],
    logs,
  })
  const reasons = new Map<string, string>()
  for (const event of parsed) {
    if (event.eventName !== 'TxExecutionResult') continue
    const reason = revertReason(event.args.result)
    if (reason) reasons.set(event.args.txId.toString(), reason)
  }
  return parsed
    .filter((event) => event.eventName === 'TransactionEvent')
    .map((event) => {
      const txId = event.args.txId.toString()
      return {
        txId,
        status: Number(event.args.status),
        label: executionLabel(Number(event.args.status)),
        target: event.args.target,
        requester: event.args.requester,
        reason: reasons.get(txId) ?? '',
      }
    })
}

export function isHexHash(value: string): value is Hex {
  return /^0x[0-9a-fA-F]{64}$/.test(value)
}
