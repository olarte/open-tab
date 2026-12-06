'use server'

import { runSmartDca } from '@/lib/hedera/run'
import type { DcaRun } from '@/lib/hedera/types'

export async function runHederaFromPage(input: { approve?: boolean; dry?: boolean }): Promise<DcaRun> {
  return runSmartDca({
    approve: input.approve === true,
    dry: input.dry === true,
  })
}
