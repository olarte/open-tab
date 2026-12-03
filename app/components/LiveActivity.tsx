'use client'

import { useEffect, useState } from 'react'
import { usePublicClient } from 'wagmi'
import { config, txUrl } from '@/lib/config'
import { labelFromStatuses, readExecutions, type ExecutionLabel } from '@/lib/bloxchain'

export interface ActivityItem {
  hash: `0x${string}`
  title: string
  detail: string
}

interface LoadedItem extends ActivityItem {
  label: ExecutionLabel | 'reading'
  reason: string
}

function labelText(label: ExecutionLabel | 'reading'): string {
  if (label === 'reading') return 'reading'
  if (label === 'rejected') return 'rejected'
  if (label === 'completed') return 'completed'
  if (label === 'cancelled') return 'cancelled'
  if (label === 'pending') return 'pending'
  return 'unknown'
}

export function LiveActivity({ items }: { items: readonly ActivityItem[] }) {
  const client = usePublicClient()
  const [rows, setRows] = useState<LoadedItem[]>(
    items.map((item) => ({ ...item, label: 'reading', reason: '' })),
  )

  useEffect(() => {
    if (!client) return
    let cancelled = false
    const list = items.map((item) => ({ ...item }))

    async function load() {
      const next: LoadedItem[] = []
      for (const item of list) {
        try {
          const receipt = await client!.getTransactionReceipt({ hash: item.hash })
          const executions = readExecutions(receipt.logs)
          const label = executions.length
            ? labelFromStatuses(executions.map((row) => row.status))
            : receipt.status === 'reverted'
              ? 'rejected'
              : 'completed'
          const reason = executions.find((row) => row.reason)?.reason ?? ''
          next.push({ ...item, label, reason })
        } catch {
          next.push({ ...item, label: 'unknown', reason: 'Could not read this transaction' })
        }
      }
      if (!cancelled) setRows(next)
    }

    load()
    return () => {
      cancelled = true
    }
  }, [client, items])

  return (
    <div className="space-y-3">
      {rows.map((row) => (
        <a
          key={row.hash}
          href={txUrl(row.hash)}
          className="block bg-white rounded-lg shadow p-4 text-sm"
        >
          <div className="flex justify-between gap-3">
            <span className="font-semibold text-gray-900">{row.title}</span>
            <span
              className={
                row.label === 'rejected'
                  ? 'text-red-700 font-semibold'
                  : row.label === 'completed'
                    ? 'text-green-700 font-semibold'
                    : 'text-gray-500'
              }
            >
              {labelText(row.label)}
            </span>
          </div>
          <p className="text-xs text-gray-600 mt-1">{row.detail}</p>
          {row.reason && <p className="text-xs text-red-700 mt-2">{row.reason}</p>}
          <p className="text-xs text-indigo-600 mt-2">View on Etherscan</p>
        </a>
      ))}
    </div>
  )
}

export function demoActivity(count?: number): readonly ActivityItem[] {
  return count ? config.demo.activity.slice(0, count) : config.demo.activity
}
