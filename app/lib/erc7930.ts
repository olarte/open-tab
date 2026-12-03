import type { Hex } from 'viem'

/**
 * ERC-7930 version 1 interoperable address, encoded the way ENSIP-31's
 * published examples are: version 0x0001, chain type 0x0000, a big-endian
 * chain reference with no leading zero bytes, then the token address.
 *
 * Verified against https://docs.ens.domains/ensip/31/ (3 Dec 2026):
 * USDC on Ethereum, USDC on Base, and native ETH on Ethereum.
 */

export interface Erc7930Entry {
  chainId: number
  /** Null is the chain's native asset (address length 0). */
  token: Hex | null
}

function chainReference(chainId: number): number[] {
  if (!Number.isInteger(chainId) || chainId < 0) {
    throw new Error('Invalid chain id')
  }
  if (chainId === 0) return []
  const bytes: number[] = []
  let rest = chainId
  while (rest > 0) {
    bytes.push(rest % 256)
    rest = Math.floor(rest / 256)
  }
  return bytes.reverse()
}

function addressBytes(token: Hex): number[] {
  const hex = token.toLowerCase().replace(/^0x/, '')
  if (!/^[\da-f]{40}$/.test(hex)) {
    throw new Error('Token address must be 20 bytes')
  }
  const bytes: number[] = []
  for (let i = 0; i < hex.length; i += 2) {
    bytes.push(Number.parseInt(hex.slice(i, i + 2), 16))
  }
  return bytes
}

function toHex(bytes: number[]): Hex {
  return `0x${bytes.map((byte) => byte.toString(16).padStart(2, '0')).join('')}`
}

function fromHex(data: Hex): number[] {
  const hex = data.toLowerCase().replace(/^0x/, '')
  if (hex.length % 2 !== 0 || /[^0-9a-f]/.test(hex)) {
    throw new Error('Malformed payment preference')
  }
  const bytes: number[] = []
  for (let i = 0; i < hex.length; i += 2) {
    bytes.push(Number.parseInt(hex.slice(i, i + 2), 16))
  }
  return bytes
}

/** Token on an EVM chain. */
export function encodeErc7930Token(chainId: number, token: Hex): Hex {
  const reference = chainReference(chainId)
  const address = addressBytes(token)
  return toHex([
    0x00, 0x01, 0x00, 0x00, reference.length, ...reference, address.length, ...address,
  ])
}

/** Native asset on an EVM chain (zero-length address). */
export function encodeErc7930Native(chainId: number): Hex {
  const reference = chainReference(chainId)
  return toHex([0x00, 0x01, 0x00, 0x00, reference.length, ...reference, 0x00])
}

export function decodeErc7930(data: Hex): Erc7930Entry[] {
  const bytes = fromHex(data)
  const entries: Erc7930Entry[] = []
  let index = 0
  while (index < bytes.length) {
    if (index + 5 > bytes.length) throw new Error('Malformed payment preference')
    const version = (bytes[index] << 8) | bytes[index + 1]
    const chainType = (bytes[index + 2] << 8) | bytes[index + 3]
    if (version !== 1 || chainType !== 0) throw new Error('Malformed payment preference')
    const referenceLength = bytes[index + 4]
    const referenceStart = index + 5
    const addressLengthIndex = referenceStart + referenceLength
    if (addressLengthIndex >= bytes.length) throw new Error('Malformed payment preference')
    let chainId = 0
    for (let cursor = referenceStart; cursor < addressLengthIndex; cursor++) {
      chainId = chainId * 256 + bytes[cursor]
    }
    const addressLength = bytes[addressLengthIndex]
    const addressStart = addressLengthIndex + 1
    const addressEnd = addressStart + addressLength
    if (addressEnd > bytes.length) throw new Error('Malformed payment preference')
    const token = addressLength === 0 ? null : toHex(bytes.slice(addressStart, addressEnd))
    if (token && addressLength !== 20) throw new Error('Malformed payment preference')
    entries.push({ chainId, token })
    index = addressEnd
  }
  return entries
}

/** Throws if the encoder disagrees with the ENSIP-31 examples. */
export function verifyEnsIp31Examples(): void {
  const ethUsdc = encodeErc7930Token(1, '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48')
  const baseUsdc = encodeErc7930Token(8453, '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913')
  const ethNative = encodeErc7930Native(1)
  const expectedEth = '0x00010000010114a0b86991c6218b36c1d19d4a2e9eb0ce3606eb48'
  const expectedBase = '0x0001000002210514833589fcd6edb6e08f4c7c32d4f71b54bda02913'
  const expectedNative = '0x00010000010100'
  if (ethUsdc !== expectedEth || baseUsdc !== expectedBase || ethNative !== expectedNative) {
    throw new Error('ERC-7930 encoding does not match the ENSIP-31 examples')
  }
  const combined = `${expectedEth}${expectedBase.slice(2)}${expectedNative.slice(2)}` as Hex
  const decoded = decodeErc7930(combined)
  if (decoded.length !== 3 || decoded[0].chainId !== 1 || decoded[1].chainId !== 8453 || decoded[2].token !== null) {
    throw new Error('ERC-7930 decoder does not match the ENSIP-31 examples')
  }
  const sepolia = encodeErc7930Token(11155111, '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238')
  const [entry] = decodeErc7930(sepolia)
  if (entry.chainId !== 11155111 || entry.token !== '0x1c7d4b196cb0c7b01d743fbc6116a902379c7238') {
    throw new Error('Sepolia USDC payment preference did not round-trip')
  }
}
