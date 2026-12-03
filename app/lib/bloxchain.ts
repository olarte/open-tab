import { type Hex, type Log, parseEventLogs } from 'viem'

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
  ],
} as const

export interface ExecutionView {
  txId: string
  status: number
  label: ExecutionLabel
  target: string
  requester: string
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

export function readExecutions(logs: Log[]): ExecutionView[] {
  const parsed = parseEventLogs({
    abi: [transactionEvent],
    logs,
    eventName: 'TransactionEvent',
  })
  return parsed.map((event) => ({
    txId: event.args.txId.toString(),
    status: Number(event.args.status),
    label: executionLabel(Number(event.args.status)),
    target: event.args.target,
    requester: event.args.requester,
  }))
}

export function isHexHash(value: string): value is Hex {
  return /^0x[0-9a-fA-F]{64}$/.test(value)
}
