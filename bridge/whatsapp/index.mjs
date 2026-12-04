import { createRequire } from 'node:module'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import pino from 'pino'

const require = createRequire(import.meta.url)
const qrcode = require('qrcode-terminal')
const QRCode = require('qrcode')
const here = path.dirname(fileURLToPath(import.meta.url))

function loadEnv() {
  const file = path.join(here, '.env')
  if (!existsSync(file)) return
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq < 0) continue
    const key = trimmed.slice(0, eq).trim()
    let value = trimmed.slice(eq + 1).trim()
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1)
    }
    if (process.env[key] === undefined) process.env[key] = value
  }
}

loadEnv()

const secret = process.env.BRIDGE_SHARED_SECRET
const apiUrl = (process.env.OPEN_TAB_API_URL || 'http://127.0.0.1:3000').replace(/\/$/, '')
const groupJid = process.env.WHATSAPP_FAMILY_GROUP_JID?.trim()
const groupName = process.env.WHATSAPP_FAMILY_GROUP_NAME?.trim()
const listGroups = process.argv.includes('--list-groups')
const discover = listGroups || (!groupJid && !groupName)
const allowlist = (process.env.WHATSAPP_DM_ALLOWLIST || '')
  .split(',')
  .map((item) => item.replace(/\D/g, ''))
  .filter((item) => item.length >= 8)

if (!discover && !secret) {
  console.error('Set BRIDGE_SHARED_SECRET in bridge/whatsapp/.env. It must match the Next server.')
  process.exit(1)
}

const baileys = await import('@whiskeysockets/baileys')
const makeWASocket = baileys.default ?? baileys.makeWASocket
const { useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion, Browsers } = baileys

const authDir = path.join(here, 'auth')
const history = new Map()
let activeGroup = groupJid || ''
let reconnectTimer = null

function digits(value) {
  return String(value || '').replace(/\D/g, '')
}

function allowedDm(sender) {
  const phone = digits(sender)
  return allowlist.some((item) => phone === item || phone.endsWith(item))
}

function messageText(message) {
  if (!message) return ''
  return message.conversation
    || message.extendedTextMessage?.text
    || message.imageMessage?.caption
    || message.videoMessage?.caption
    || ''
}

function remember(jid, role, text) {
  const rows = history.get(jid) ?? []
  rows.push({ role, text: text.slice(0, 1000) })
  history.set(jid, rows.slice(-12))
}

async function printGroups(sock) {
  const groups = await sock.groupFetchAllParticipating()
  const rows = Object.values(groups).sort((a, b) => String(a.subject).localeCompare(String(b.subject)))
  if (rows.length === 0) {
    console.log('This account is in no groups.')
    return
  }
  for (const group of rows) console.log(`${group.subject}\t${group.id}`)
}

async function forward(payload) {
  const response = await fetch(`${apiUrl}/api/agent/whatsapp`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secret}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(55_000),
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    console.error(`Open Tab returned ${response.status}`)
    return null
  }
  return body
}

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState(authDir)
  const { version } = await fetchLatestBaileysVersion()
  const sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: 'silent' }),
    browser: Browsers.macOS('Open Tab'),
    markOnlineOnConnect: false,
  })
  sock.ev.on('creds.update', saveCreds)

  sock.ev.on('connection.update', async (update) => {
    if (update.qr) {
      console.log('Scan this QR from WhatsApp > Linked devices')
      qrcode.generate(update.qr, { small: true })
      const pngPath = process.env.QR_PNG_PATH || 'qr.png'
      try {
        await QRCode.toFile(pngPath, update.qr)
        console.log(`QR image written to ${pngPath}`)
      } catch (error) {
        console.error(error instanceof Error ? error.message : 'Could not write the QR image')
      }
    }
    if (update.connection === 'open') {
      if (discover) {
        await printGroups(sock)
        if (listGroups) process.exit(0)
        console.log('Not forwarding. Set WHATSAPP_FAMILY_GROUP_JID or WHATSAPP_FAMILY_GROUP_NAME.')
        return
      }
      if (!activeGroup && groupName) {
        const groups = await sock.groupFetchAllParticipating()
        const match = Object.values(groups).find((group) => group.subject === groupName)
        if (!match) {
          console.error(`No group named "${groupName}". Set WHATSAPP_FAMILY_GROUP_JID instead.`)
          return
        }
        activeGroup = match.id
      }
      console.log(`Listening. Family group: ${activeGroup || '(unresolved)'}. This process must stay running.`)
    }
    if (update.connection === 'close') {
      const code = update.lastDisconnect?.error?.output?.statusCode
      if (code === DisconnectReason.loggedOut) {
        console.error('WhatsApp unlinked this device. Delete auth/ and scan the QR again.')
        process.exit(1)
      }
      if (reconnectTimer) return
      console.log('Connection closed. Reconnecting…')
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null
        start().catch((error) => {
          console.error(error instanceof Error ? error.message : 'Reconnect failed')
          process.exit(1)
        })
      }, 2_000)
    }
  })

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (discover || type !== 'notify' || !activeGroup) return
    for (const message of messages) {
      if (message.key.fromMe) continue
      const jid = message.key.remoteJid || ''
      if (!jid || jid === 'status@broadcast') continue
      const isGroup = jid.endsWith('@g.us')
      if (isGroup && jid !== activeGroup) continue
      const sender = isGroup ? (message.key.participant || jid) : jid
      if (!isGroup && !allowedDm(sender)) continue
      const text = messageText(message.message).trim()
      if (!text) continue
      const prior = history.get(jid) ?? []
      remember(jid, 'user', `${message.pushName ? `${message.pushName}: ` : ''}${text}`)
      try {
        const result = await forward({
          jid,
          sender,
          senderName: message.pushName || '',
          text,
          isGroup,
          history: prior,
        })
        if (result?.recorded?.length) {
          console.log(`Silent notes: ${result.recorded.length}`)
        }
        if (result?.reply) {
          await sock.sendMessage(jid, { text: result.reply })
          remember(jid, 'assistant', result.reply)
        }
      } catch (error) {
        console.error(error instanceof Error ? error.message : 'Forward failed')
      }
    }
  })
}

console.log('Open Tab WhatsApp bridge. It must run on an always-on machine, not on Vercel.')
start().catch((error) => {
  console.error(error instanceof Error ? error.message : 'Failed to start')
  process.exit(1)
})
