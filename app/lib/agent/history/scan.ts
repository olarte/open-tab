/**
 * Checkout log windows. Public Sepolia nodes reject ranges over 50,000 blocks
 * and prune older history, so the scan stays at or under 10,000 blocks and
 * walks from the tip back to the deploy block.
 */

export const LOG_CHUNK = 10_000n
export const ENOUGH_PURCHASES = 40

/** v4 Checkout. Creation tx 0x3964f37cc117ea9aa77d0d18cb8cd612b2f77bf8132cdd2fe7f045421a11157b. */
export const V4_CHECKOUT = '0x539126BE40ecb7178A229594957fE31bd112964E'
export const V4_CHECKOUT_DEPLOY_BLOCK = 12_271_524n

const PUBLIC_SEPOLIA_RPCS = [
  'https://ethereum-sepolia-rpc.publicnode.com',
  'https://rpc.sepolia.org',
]

export function sepoliaRpcUrls(env: Record<string, string | undefined> = process.env): string[] {
  const configured = env.NEXT_PUBLIC_SEPOLIA_RPC_URL?.trim()
  const urls = [configured, ...PUBLIC_SEPOLIA_RPCS].filter((url): url is string => Boolean(url))
  return [...new Set(urls)]
}

/** Env wins. The known v4 address has a hardcoded deploy block. Other addresses return null. */
export function checkoutDeployBlock(address: string, env: Record<string, string | undefined> = process.env): bigint | null {
  const raw = env.NEXT_PUBLIC_CHECKOUT_DEPLOY_BLOCK?.trim()
  if (raw && /^\d+$/.test(raw)) return BigInt(raw)
  if (address.toLowerCase() === V4_CHECKOUT.toLowerCase()) return V4_CHECKOUT_DEPLOY_BLOCK
  return null
}

/** First block whose code is present. `hasCode(latest)` must be true. */
export async function findDeployBlock(
  latest: bigint,
  hasCode: (block: bigint) => Promise<boolean>,
): Promise<bigint> {
  if (!(await hasCode(latest))) throw new Error('Checkout has no code')
  let lo = 0n
  let hi = latest
  while (lo < hi) {
    const mid = (lo + hi) / 2n
    if (await hasCode(mid)) hi = mid
    else lo = mid + 1n
  }
  return lo
}

export async function walkChunks(args: {
  latest: bigint
  start: bigint
  enough: number
  deadline: number
  onChunk: (from: bigint, to: bigint) => Promise<number>
}): Promise<'done' | 'time'> {
  let kept = 0
  let to = args.latest
  const start = args.start < 0n ? 0n : args.start
  while (to >= start && kept < args.enough) {
    if (Date.now() >= args.deadline) return 'time'
    const from = to - (LOG_CHUNK - 1n) < start ? start : to - (LOG_CHUNK - 1n)
    if (to - from + 1n > LOG_CHUNK) throw new Error('Log chunk is wider than 10000 blocks')
    kept += await args.onChunk(from, to)
    if (from === 0n) break
    to = from - 1n
  }
  return 'done'
}
