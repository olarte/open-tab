'use client'

import Link from 'next/link'
import { useState } from 'react'
import { usePublicClient } from 'wagmi'
import { Button, Card, Input, Note, Spinner } from '@/components/ui'
import { config, txUrl } from '@/lib/config'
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
    <div className="space-y-4">
      <header>
        <p className="text-label-12 text-gray-900">Activity</p>
        <h1 className="text-heading-24">A transaction</h1>
        <p className="text-copy-14 mt-2 text-gray-900">
          Lucho puts the Etherscan link in the chat. Paste a hash here to read a Bloxchain execution. An outer success with a failed inner call shows as rejected.
        </p>
      </header>

      <Card className="space-y-3 p-4">
        <Button className="w-full" onClick={loadAccount} disabled={busy}>
          {busy ? 'Reading…' : 'Read recent account executions'}
        </Button>
        <Input
          value={hash}
          onChange={(event) => setHash(event.target.value)}
          placeholder="Paste a transaction hash"
          className="num"
        />
        <Button variant="secondary" className="w-full" onClick={loadHash} disabled={busy}>
          Check this transaction
        </Button>
        {busy ? <Spinner label="Reading the chain…" /> : null}
      </Card>

      {headline && (
        headline === 'rejected'
          ? <Note tone="red">{labelText(headline)}</Note>
          : <Card className="p-4"><p className="text-heading-16">{labelText(headline)}</p></Card>
      )}

      {note && <p className="text-copy-14 text-gray-900">{note}</p>}

      <div className="space-y-3">
        {rows.map((row, index) => (
          <Card key={`${row.txId}-${row.status}-${index}`} className="p-4">
            <div className="flex items-start justify-between gap-3">
              <span className="text-label-14">{labelText(row.label)}</span>
              <span className="num text-copy-13 text-gray-900">tx {row.txId}</span>
            </div>
            {row.reason && <p className="mt-2 text-copy-13 text-red-900">{row.reason}</p>}
            <p className="mt-2 break-all text-copy-13 text-gray-900">target {row.target}</p>
            <p className="break-all text-copy-13 text-gray-900">requester {row.requester}</p>
          </Card>
        ))}
      </div>

      {isHexHash(hash.trim()) && (
        <a href={txUrl(hash.trim())} className="inline-flex min-h-11 items-center text-label-14 text-blue-900">
          View transaction
        </a>
      )}

      <Link href="/family" className="inline-flex min-h-11 items-center text-label-14 text-gray-900">
        Household
      </Link>
    </div>
  )
}
