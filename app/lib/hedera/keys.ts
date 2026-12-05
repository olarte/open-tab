import 'server-only'

import { PrivateKey } from '@hashgraph/sdk'
import { privateKeyToAccount, type PrivateKeyAccount } from 'viem/accounts'

export type LuchoKey = {
  hedera: PrivateKey
  account: PrivateKeyAccount
}

/** ECDSA only. The same key signs HCS and the EVM swap. Never log the key. */
export function luchoKey(): LuchoKey | null {
  const raw = process.env.HEDERA_LUCHO_PRIVATE_KEY?.trim()
  if (!raw) return null
  const hex = raw.startsWith('0x') ? raw.slice(2) : raw
  const hedera = /^[0-9a-fA-F]{64}$/.test(hex)
    ? PrivateKey.fromStringECDSA(hex)
    : PrivateKey.fromString(raw)
  const type = String(hedera.type || '').toLowerCase()
  if (!type.includes('secp') && !type.includes('ecdsa')) {
    throw new Error('HEDERA_LUCHO_PRIVATE_KEY must be an ECDSA key so the same key can sign the EVM swap.')
  }
  const account = privateKeyToAccount(`0x${hedera.toStringRaw()}` as `0x${string}`)
  return { hedera, account }
}
