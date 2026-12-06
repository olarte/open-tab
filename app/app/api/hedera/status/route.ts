import { connection } from 'next/server'
import { hederaStatus } from '@/lib/hedera/run'

export const maxDuration = 30

/** Public read of signals, the last decision, and the HCS topic. It does not swap. */
export async function GET() {
  await connection()
  return Response.json(await hederaStatus())
}
