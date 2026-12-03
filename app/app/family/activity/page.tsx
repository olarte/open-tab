'use client'

import Link from 'next/link'
import { useState } from 'react'
import { usePublicClient } from 'wagmi'
import { config, txUrl } from '@/lib/config'
import { demoActivity, LiveActivity } from '@/components/LiveActivity'
import {
  type ExecutionView,
  isHexHash,
  labelFromStatuses,
  readExecutions,
  type ExecutionLabel,
} from '@/lib/bloxchain'

const basicAccount = config.bloxchain.basicAccount

function labelText(label: ExecutionLabel): string {
  if (label === 'rejected') return 'rejected'
  if (label === 'completed') return 'completed'
  if (label === 'cancelled') return 'cancelled'
  if (label === 'pending') return 'pending'
  return 'unknown'
}

export default function ActivityPage() {
  const client = usePublicClient()
  const [hash, setHash] = useState('')
  const [rows, setRows] = useState<ExecutionView[]>([])
  const [headline, setHeadline] = useState<ExecutionLabel | ''>('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  async function loadAccount() {
    if (!client) return
    if (basicAccount === '0x0000000000000000000000000000000000000000') {
      setNote('Set NEXT_PUBLIC_BASIC_ACCOUNT_ADDRESS to the family BasicAccount.')
      setRows([])
      setHeadline('')
      return
    }
    setBusy(true)
    setNote('')
    try {
      const latest = await client.getBlockNumber()
      const window = BigInt(100000)
      const fromBlock = latest > window ? latest - window : BigInt(0)
      const logs = await client.getLogs({
        address: basicAccount,
        fromBlock,
        toBlock: latest,
      })
      const executions = readExecutions(logs)
      setRows(executions)
      setHeadline(executions.length ? labelFromStatuses(executions.map((row) => row.status)) : '')
      if (executions.length === 0) {
        setNote('No Bloxchain execution events in the recent blocks for this account.')
      }
    } catch (error) {
      setNote(error instanceof Error ? error.message : 'Could not read executions')
    } finally {
      setBusy(false)
    }
  }

  async function loadHash() {
    if (!client) return
    if (!isHexHash(hash.trim())) {
      setNote('Paste a transaction hash.')
      return
    }
    setBusy(true)
    setNote('')
    try {
      const receipt = await client.getTransactionReceipt({ hash: hash.trim() as `0x${string}` })
      const executions = readExecutions(receipt.logs)
      setRows(executions)
      if (executions.length === 0) {
        setHeadline(receipt.status === 'reverted' ? 'rejected' : 'unknown')
        setNote(
          receipt.status === 'reverted'
            ? 'The transaction reverted.'
            : 'The outer transaction succeeded and it carried no Bloxchain execution event.',
        )
      } else {
        const label = labelFromStatuses(executions.map((row) => row.status))
        setHeadline(label)
        setNote(
          label === 'rejected'
            ? 'The outer transaction succeeded. The inner call failed, so this execution is rejected.'
            : '',
        )
      }
    } catch (error) {
      setNote(error instanceof Error ? error.message : 'Could not read that transaction')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="max-w-md mx-auto px-4 py-6 space-y-4">
        <div className="bg-white rounded-lg shadow p-4">
          <h1 className="text-xl font-bold text-gray-900">Executions</h1>
          <p className="text-xs text-gray-500 mt-1">
            A Bloxchain outer transaction can succeed while the inner call fails. Those show up here as rejected.
          </p>
        </div>

        <div className="bg-white rounded-lg shadow p-4 space-y-3">
          <button
            onClick={loadAccount}
            disabled={busy}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-3 px-4 rounded-lg disabled:opacity-50"
          >
            {busy ? 'Reading…' : 'Read recent account executions'}
          </button>
          <input
            value={hash}
            onChange={(event) => setHash(event.target.value)}
            placeholder="Paste a transaction hash"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm font-mono"
          />
          <button
            onClick={loadHash}
            disabled={busy}
            className="w-full bg-gray-100 hover:bg-gray-200 text-gray-800 font-medium py-3 px-4 rounded-lg disabled:opacity-50"
          >
            Check this transaction
          </button>
        </div>

        <LiveActivity items={demoActivity()} />

        {headline && (
          <div
            className={`rounded-lg p-4 font-semibold ${
              headline === 'rejected'
                ? 'bg-red-50 text-red-800 border border-red-200'
                : 'bg-white text-gray-900 shadow'
            }`}
          >
            {labelText(headline)}
          </div>
        )}

        {note && <p className="text-sm text-gray-600 px-1">{note}</p>}

        <div className="space-y-3">
          {rows.map((row, index) => (
            <div key={`${row.txId}-${row.status}-${index}`} className="bg-white rounded-lg shadow p-4 text-sm">
              <div className="flex justify-between">
                <span className="font-semibold text-gray-900">{labelText(row.label)}</span>
                <span className="text-gray-500">tx {row.txId}</span>
              </div>
              {row.reason && <p className="text-xs text-red-700 mt-2">{row.reason}</p>}
              <p className="text-xs text-gray-500 mt-2 break-all">target {row.target}</p>
              <p className="text-xs text-gray-500 break-all">requester {row.requester}</p>
            </div>
          ))}
        </div>

        {isHexHash(hash.trim()) && (
          <a href={txUrl(hash.trim())} className="block text-center text-sm text-indigo-600">
            View transaction
          </a>
        )}

        <Link href="/family" className="block text-center text-sm text-gray-500">
          ← Back to family
        </Link>
      </div>
    </div>
  )
}
