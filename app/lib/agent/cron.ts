import { presentedSecret, sharedSecretOk } from './whatsapp'

export type CronRun = {
  summary: string
  confirmed: boolean
  etherscan?: string
}

/**
 * Vercel Cron calls GET /api/cron/dca with Authorization: Bearer CRON_SECRET.
 */
export async function handleDcaCron(
  request: Request,
  deps: { secret: string | undefined; run: () => Promise<CronRun> },
): Promise<Response> {
  if (!sharedSecretOk(presentedSecret(request), deps.secret)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }
  try {
    const result = await deps.run()
    return Response.json({
      ok: result.confirmed,
      summary: result.summary,
      etherscan: result.etherscan ?? null,
    })
  } catch {
    return Response.json({ error: 'DCA did not run.' }, { status: 502 })
  }
}
