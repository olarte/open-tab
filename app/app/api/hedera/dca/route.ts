import { connection } from 'next/server'
import { runSmartDca } from '@/lib/hedera/run'
import { presentedSecret, sharedSecretOk } from '@/lib/agent/whatsapp'

export const maxDuration = 60

function denied(request: Request): Response | null {
  if (sharedSecretOk(presentedSecret(request), process.env.CRON_SECRET)) return null
  return Response.json({ ok: false, summary: 'Unauthorized.' }, { status: 401 })
}

/** Cron and the manual demo run. Vercel sends Authorization: Bearer CRON_SECRET. */
export async function GET(request: Request) {
  await connection()
  const blocked = denied(request)
  if (blocked) return blocked
  const dry = new URL(request.url).searchParams.get('dry') === '1'
  const result = await runSmartDca({ dry })
  return Response.json(result)
}

export async function POST(request: Request) {
  await connection()
  const blocked = denied(request)
  if (blocked) return blocked
  const body = await request.json().catch(() => ({})) as { dry?: unknown; approve?: unknown }
  const result = await runSmartDca({
    dry: body.dry === true || body.dry === 1,
    approve: body.approve === true,
  })
  return Response.json(result)
}
