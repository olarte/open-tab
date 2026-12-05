import 'server-only'

import { Client, TopicMessageSubmitTransaction } from '@hashgraph/sdk'
import { hederaConfig } from './config'
import { luchoKey } from './keys'
import { buildDecisionMessage, type DecisionMessage } from './message'
import type { HcsEntry } from './types'
import { hashscanTopic, publicError } from './units'

export async function submitDecision(input: DecisionMessage): Promise<{ status: string; sequence: string | null; topic: string | null; hashscan: string | null }> {
  const cfg = hederaConfig()
  const topic = cfg.topicId || null
  const link = topic ? hashscanTopic(cfg.network, topic) : null
  if (!topic) return { status: 'not submitted (no topic)', sequence: null, topic: null, hashscan: null }
  const key = luchoKey()
  if (!key) return { status: 'not submitted (no key)', sequence: null, topic, hashscan: link }
  if (!cfg.accountId) return { status: 'not submitted (no account id)', sequence: null, topic, hashscan: link }
  const client = cfg.network === 'mainnet' ? Client.forMainnet() : Client.forTestnet()
  try {
    client.setOperator(cfg.accountId, key.hedera)
    const submitted = await new TopicMessageSubmitTransaction()
      .setTopicId(topic)
      .setMessage(buildDecisionMessage(input))
      .execute(client)
    const receipt = await submitted.getReceipt(client)
    const sequence = receipt.topicSequenceNumber?.toString() ?? null
    return { status: sequence ? `submitted #${sequence}` : 'submitted', sequence, topic, hashscan: link }
  } catch (error) {
    return { status: `not submitted (${publicError(error)})`, sequence: null, topic, hashscan: link }
  } finally {
    client.close()
  }
}

export async function readTopicMessages(limit = 15): Promise<HcsEntry[]> {
  const cfg = hederaConfig()
  if (!cfg.topicId) return []
  const response = await fetch(
    `${cfg.mirrorUrl}/api/v1/topics/${cfg.topicId}/messages?limit=${limit}&order=desc`,
    { signal: AbortSignal.timeout(8_000), cache: 'no-store' },
  )
  if (!response.ok) throw new Error(`Mirror topic read failed (${response.status}).`)
  const body = await response.json() as {
    messages?: Array<{ consensus_timestamp?: string; sequence_number?: number; message?: string; payer_account_id?: string }>
  }
  return (body.messages ?? []).map((row) => {
    const text = row.message ? Buffer.from(row.message, 'base64').toString('utf8') : ''
    let parsed: Record<string, unknown> | null = null
    try {
      const value = JSON.parse(text) as unknown
      if (value && typeof value === 'object' && !Array.isArray(value)) parsed = value as Record<string, unknown>
    } catch {
      parsed = null
    }
    const seconds = Number((row.consensus_timestamp || '0').split('.')[0])
    return {
      sequence: row.sequence_number ?? 0,
      at: Number.isFinite(seconds) && seconds > 0 ? new Date(seconds * 1000).toISOString() : '',
      text,
      parsed,
      payer: row.payer_account_id ?? null,
    }
  })
}
