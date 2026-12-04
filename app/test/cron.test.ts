import assert from 'node:assert/strict'
import { test } from 'node:test'
import { handleDcaCron } from '../lib/agent/cron'

function request(secret?: string) {
  return new Request('http://localhost/api/cron/dca', {
    headers: secret ? { authorization: `Bearer ${secret}` } : {},
  })
}

test('the dca cron rejects a missing or wrong secret', async () => {
  const missing = await handleDcaCron(request(), {
    secret: 'cron-secret',
    run: async () => ({ summary: 'ran', confirmed: true }),
  })
  assert.equal(missing.status, 401)

  const wrong = await handleDcaCron(request('nope'), {
    secret: 'cron-secret',
    run: async () => ({ summary: 'ran', confirmed: true }),
  })
  assert.equal(wrong.status, 401)

  const unset = await handleDcaCron(request('cron-secret'), {
    secret: undefined,
    run: async () => ({ summary: 'ran', confirmed: true }),
  })
  assert.equal(unset.status, 401)
})

test('the dca cron returns the keeper result and hides a thrown error', async () => {
  const ok = await handleDcaCron(request('cron-secret'), {
    secret: 'cron-secret',
    run: async () => ({ summary: 'Confirmed. The keeper ran dca.', confirmed: true, etherscan: 'https://sepolia.etherscan.io/tx/0xabc' }),
  })
  assert.equal(ok.status, 200)
  const body = await ok.json()
  assert.equal(body.ok, true)
  assert.match(body.summary, /keeper ran dca/)

  const failed = await handleDcaCron(request('cron-secret'), {
    secret: 'cron-secret',
    run: async () => {
      throw new Error('rpc down')
    },
  })
  assert.equal(failed.status, 502)
})
