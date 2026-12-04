import { connection } from 'next/server'
import { handleDcaCron } from '@/lib/agent/cron'
import { runDca } from '@/lib/agent/vault'

export const maxDuration = 60

/** Daily keeper swap for CasaOlarte. Vercel sends Authorization: Bearer CRON_SECRET. */
export async function GET(request: Request) {
  await connection()
  return handleDcaCron(request, {
    secret: process.env.CRON_SECRET,
    run: runDca,
  })
}
