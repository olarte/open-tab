import { sepolia } from 'viem/chains'

/**
 * Open Tab Configuration
 * 
 * Contract addresses will be updated by Ze's bot after Sepolia deployment.
 * See docs/ONCHAIN.md for deployment transaction hashes and addresses.
 */
export const config = {
  // Chain
  chain: sepolia,
  
  // Contracts (PLACEHOLDER - will be updated after deployment)
  contracts: {
    policy: (process.env.NEXT_PUBLIC_POLICY_ADDRESS || '0x0000000000000000000000000000000000000000') as `0x${string}`,
    credit: (process.env.NEXT_PUBLIC_CREDIT_ADDRESS || '0x0000000000000000000000000000000000000000') as `0x${string}`,
    insurance: (process.env.NEXT_PUBLIC_INSURANCE_ADDRESS || '0x0000000000000000000000000000000000000000') as `0x${string}`,
    checkout: (process.env.NEXT_PUBLIC_CHECKOUT_ADDRESS || '0x0000000000000000000000000000000000000000') as `0x${string}`,
  },
  
  // Tokens
  tokens: {
    circleUsdc: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238' as `0x${string}`,
    mockUsdc: '0x240b0316df57887dbbe58b586508b19e633a14aa' as `0x${string}`,
  },
  
  // Bloxchain. The factory address is the official deployment. The family account comes from env.
  bloxchain: {
    basicFactory: '0xd0B7fb73518a6F02A06213c909EcB9F410C48Da8' as `0x${string}`,
    basicAccount: (process.env.NEXT_PUBLIC_BASIC_ACCOUNT_ADDRESS ||
      '0x0000000000000000000000000000000000000000') as `0x${string}`,
  },

  // ENS names are resolved through viem. Do not pin a resolver address here.
  ens: {
    parentName: 'opentab.eth',
  },
  
  // Policy defaults
  policy: {
    monthlyCap: 200_000000, // $200
    reviewThreshold: 60_000000, // $60
    creditLimit: 40_000000, // $40
  },
  
  // Fee structure (basis points)
  fees: {
    interchange: 200, // 2%
    protocol: 100, // 1%
    merchant: 70, // 0.7%
    agent: 30, // 0.3%
  },
}

export function formatUsdc(amount: bigint): string {
  const dollars = Number(amount) / 1_000000
  return `$${dollars.toFixed(2)}`
}

export function parseUsdc(dollars: string): bigint {
  const num = parseFloat(dollars.replace(/[^0-9.]/g, ''))
  return BigInt(Math.floor(num * 1_000000))
}

export const explorerUrl = (address: string) =>
  `https://sepolia.etherscan.io/address/${address}`

export const txUrl = (hash: string) =>
  `https://sepolia.etherscan.io/tx/${hash}`
