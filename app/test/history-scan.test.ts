import assert from 'node:assert/strict'
import { test } from 'node:test'
import { withDeadline } from '../lib/agent/deadline'
import {
  checkoutDeployBlock,
  findDeployBlock,
  LOG_CHUNK,
  sepoliaRpcUrls,
  V4_CHECKOUT,
  V4_CHECKOUT_DEPLOY_BLOCK,
  walkChunks,
} from '../lib/agent/history/scan'

test('v4 checkout uses its deploy block unless the env overrides it', () => {
  assert.equal(checkoutDeployBlock(V4_CHECKOUT, {}), V4_CHECKOUT_DEPLOY_BLOCK)
  assert.equal(checkoutDeployBlock('0xe795aF34FFD60190Fa3920f7ec37B3FB2Fc27a89', {}), null)
  assert.equal(checkoutDeployBlock(V4_CHECKOUT, { NEXT_PUBLIC_CHECKOUT_DEPLOY_BLOCK: '10' }), 10n)
  assert.equal(
    checkoutDeployBlock(V4_CHECKOUT, { NEXT_PUBLIC_CHECKOUT_DEPLOY_BLOCK: 'nope' }),
    V4_CHECKOUT_DEPLOY_BLOCK,
  )
})

test('rpc list starts with the configured url and then the public fallbacks', () => {
  const urls = sepoliaRpcUrls({ NEXT_PUBLIC_SEPOLIA_RPC_URL: 'https://rpc.sepolia.org' })
  assert.equal(urls[0], 'https://rpc.sepolia.org')
  assert.equal(new Set(urls).size, urls.length)
  assert.ok(urls.includes('https://ethereum-sepolia-rpc.publicnode.com'))
  assert.ok(urls.length >= 2)
})

test('chunks are newest first and at most 10000 blocks', async () => {
  const seen: Array<{ from: bigint; to: bigint }> = []
  const status = await walkChunks({
    latest: 25_000n,
    start: 10_000n,
    enough: 100,
    deadline: Date.now() + 1_000,
    onChunk: async (from, to) => {
      seen.push({ from, to })
      return 0
    },
  })
  assert.equal(status, 'done')
  assert.deepEqual(seen, [
    { from: 15_001n, to: 25_000n },
    { from: 10_000n, to: 15_000n },
  ])
  for (const chunk of seen) assert.ok(chunk.to - chunk.from + 1n <= LOG_CHUNK)
})

test('the scan stops once it has enough payments', async () => {
  let calls = 0
  const status = await walkChunks({
    latest: 50_000n,
    start: 0n,
    enough: 2,
    deadline: Date.now() + 1_000,
    onChunk: async () => {
      calls += 1
      return 2
    },
  })
  assert.equal(status, 'done')
  assert.equal(calls, 1)
})

test('binary search finds the first block with code', async () => {
  assert.equal(await findDeployBlock(200n, async (block) => block >= 100n), 100n)
  await assert.rejects(() => findDeployBlock(10n, async () => false), /no code/)
})

test('a deadline returns instead of waiting on a hung call', async () => {
  const value = await withDeadline(
    () => new Promise(() => undefined),
    30,
    () => 'timed out',
    () => 'failed',
  )
  assert.equal(value, 'timed out')
})
