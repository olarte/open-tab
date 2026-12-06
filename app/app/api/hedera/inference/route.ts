import { connection, type NextRequest } from 'next/server'
import { handleInference } from '@/lib/hedera/inference-route'

export const maxDuration = 90

/** One paid DCA decision. 503 when X402_PAY_TO_ACCOUNT is unset. 402 until a payment settles. */
export async function POST(request: NextRequest) {
  await connection()
  return handleInference(request)
}
