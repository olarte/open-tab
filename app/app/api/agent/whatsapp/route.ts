import { handleWhatsappRequest } from '@/lib/agent/whatsapp'
import { runLucho } from '@/lib/agent/run'
import { allowRequest } from '@/lib/rate-limit'

export const maxDuration = 60

export function POST(request: Request) {
  return handleWhatsappRequest(request, {
    secret: process.env.BRIDGE_SHARED_SECRET,
    groupJid: process.env.WHATSAPP_FAMILY_GROUP_JID,
    allowlist: process.env.WHATSAPP_DM_ALLOWLIST,
    allow: (key) => allowRequest(key, Date.now(), 40),
    run: (input) => runLucho(input),
  })
}
