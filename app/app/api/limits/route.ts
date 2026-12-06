import { connection } from 'next/server'
import { maxPaymentDollars } from '@/lib/limits'

export const maxDuration = 10

/** The cap the server enforces. The banner reads this so a static page does not keep the build-time default. */
export async function GET() {
  await connection()
  return Response.json({ maxPaymentUsdc: maxPaymentDollars() })
}
