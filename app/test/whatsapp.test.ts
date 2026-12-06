import assert from 'node:assert/strict'
import { test } from 'node:test'
import { handleWhatsappRequest, sharedSecretOk } from '../lib/agent/whatsapp'
import type { RunLuchoInput } from '../lib/agent/types'

function request(body: unknown, secret = 'super-secret') {
  return new Request('http://localhost/api/agent/whatsapp', {
    method: 'POST',
    headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

const group = {
  text: 'se acabaron los pañales',
  sender: '5215551112222@s.whatsapp.net',
  senderName: 'Ana',
  isGroup: true,
  jid: '120363000@g.us',
}

test('shared secret rejects a missing, wrong, or different-length value', () => {
  assert.equal(sharedSecretOk(null, 'super-secret'), false)
  assert.equal(sharedSecretOk('nope', 'super-secret'), false)
  assert.equal(sharedSecretOk('super-secret-extra', 'super-secret'), false)
  assert.equal(sharedSecretOk('super-secret', 'super-secret'), true)
  assert.equal(sharedSecretOk('super-secret', undefined), false)
})

test('whatsapp endpoint requires the bridge secret', async () => {
  const calls: RunLuchoInput[] = []
  const run = async (input: RunLuchoInput) => {
    calls.push(input)
    return { reply: 'hola', mode: input.mode ?? 'reply' as const, recorded: [], tools: [] }
  }
  const missing = await handleWhatsappRequest(request(group, ''), {
    secret: undefined,
    run,
  })
  assert.equal(missing.status, 401)
  const wrong = await handleWhatsappRequest(request(group, 'other-secret'), {
    secret: 'super-secret',
    run,
  })
  assert.equal(wrong.status, 401)
  assert.equal(calls.length, 0)
})

test('group chatter is listen-only until the message names Lucho', async () => {
  const calls: RunLuchoInput[] = []
  const run = async (input: RunLuchoInput) => {
    calls.push(input)
    return { reply: 'should not leak', mode: 'reply' as const, recorded: ['Noted diapers'], tools: [] }
  }
  const quiet = await handleWhatsappRequest(request(group), {
    secret: 'super-secret',
    groupJid: '120363000@g.us',
    run,
  })
  assert.equal(quiet.status, 200)
  const quietBody = await quiet.json() as { reply: string | null; mode: string; recorded: string[] }
  assert.equal(quietBody.reply, null)
  assert.equal(quietBody.mode, 'listen')
  assert.equal(calls[0].mode, 'listen')
  assert.equal(calls[0].householdId, 'casaolarte')

  const named = await handleWhatsappRequest(request({ ...group, text: 'Lucho, ¿cuánto queda?' }), {
    secret: 'super-secret',
    groupJid: '120363000@g.us',
    run,
  })
  const namedBody = await named.json() as { reply: string | null; mode: string }
  assert.equal(namedBody.mode, 'reply')
  assert.equal(namedBody.reply, 'should not leak')
})

test('direct messages stay inside the allowlist and another group is refused', async () => {
  let calls = 0
  const run = async (input: RunLuchoInput) => {
    calls += 1
    return { reply: 'ok', mode: input.mode ?? 'reply' as const, recorded: [], tools: [] }
  }
  const stranger = await handleWhatsappRequest(request({
    text: 'hola',
    sender: '5215550000000',
    isGroup: false,
    jid: '5215550000000@s.whatsapp.net',
  }), {
    secret: 'super-secret',
    allowlist: '5215551112222',
    run,
  })
  assert.equal(stranger.status, 403)
  assert.equal(calls, 0)

  const family = await handleWhatsappRequest(request({
    text: 'Lucho paga $1',
    sender: '5215551112222@s.whatsapp.net',
    isGroup: false,
    jid: '5215551112222@s.whatsapp.net',
  }), {
    secret: 'super-secret',
    allowlist: '5215551112222',
    run,
  })
  assert.equal(family.status, 200)
  assert.equal(calls, 1)

  const otherGroup = await handleWhatsappRequest(request({ ...group, jid: '999@g.us' }), {
    secret: 'super-secret',
    groupJid: '120363000@g.us',
    run,
  })
  assert.equal(otherGroup.status, 403)
})

test('a busy sender is rate limited and a model failure is a 502', async () => {
  const limited = await handleWhatsappRequest(request(group), {
    secret: 'super-secret',
    allow: () => false,
    run: async () => {
      throw new Error('should not run')
    },
  })
  assert.equal(limited.status, 429)

  const failed = await handleWhatsappRequest(request({ ...group, text: 'Lucho' }), {
    secret: 'super-secret',
    allow: () => true,
    run: async () => {
      throw new Error('gateway down')
    },
  })
  assert.equal(failed.status, 502)
  const body = await failed.json() as { error: string }
  assert.equal(body.error.includes('gateway'), false)
})
