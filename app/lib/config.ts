import { sepolia } from 'viem/chains'

/**
 * Open Tab configuration.
 * Defaults are the Sepolia v3 deployment. Env vars override them.
 * Merchant and agent payout addresses are not pinned here. The app resolves ENS names.
 */
const v3 = {
  policy: '0x1118f04020049efA549908eb5D1E8419e533Ca4d',
  credit: '0x2bA2B8354607dD1c673462de81975f461cb97f16',
  insurance: '0x5aAfF5265f618aaA080a879b877cD9328BAedC07',
  checkout: '0xe795aF34FFD60190Fa3920f7ec37B3FB2Fc27a89',
  basicAccount: '0x99454470b56B3d17eC5386cd0eD71822e516C584',
} as const

export const config = {
  // Chain
  chain: sepolia,

  // Contracts. Env overrides the deployed v3 addresses.
  contracts: {
    policy: (process.env.NEXT_PUBLIC_POLICY_ADDRESS || v3.policy) as `0x${string}`,
    credit: (process.env.NEXT_PUBLIC_CREDIT_ADDRESS || v3.credit) as `0x${string}`,
    insurance: (process.env.NEXT_PUBLIC_INSURANCE_ADDRESS || v3.insurance) as `0x${string}`,
    checkout: (process.env.NEXT_PUBLIC_CHECKOUT_ADDRESS || v3.checkout) as `0x${string}`,
    // Zero until DeployAgentCover.s.sol is broadcast. The live v3 stack has no AgentCover.
    agentCover: (process.env.NEXT_PUBLIC_AGENT_COVER_ADDRESS ||
      '0x0000000000000000000000000000000000000000') as `0x${string}`,
    // Zero until the round-up vault is deployed. Tools and the savings page stay empty.
    roundupVault: (process.env.NEXT_PUBLIC_ROUNDUP_VAULT_ADDRESS ||
      '0x0000000000000000000000000000000000000000') as `0x${string}`,
  },

  // "oAAPL:0x…,oNVDA:0x…,oTSLA:0x…,oSPY:0x…" once the TESTNET MOCK stocks are deployed.
  stockTokens: process.env.NEXT_PUBLIC_STOCK_TOKENS || '',
  
  // Tokens
  tokens: {
    circleUsdc: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238' as `0x${string}`,
    mockUsdc: '0x240b0316df57887dbbe58b586508b19e633a14aa' as `0x${string}`,
  },
  
  // Bloxchain factory. The BasicAccount below is the earlier household account, kept for old receipts.
  bloxchain: {
    basicFactory: '0xd0B7fb73518a6F02A06213c909EcB9F410C48Da8' as `0x${string}`,
    basicAccount: (process.env.NEXT_PUBLIC_BASIC_ACCOUNT_ADDRESS || v3.basicAccount) as `0x${string}`,
  },

  // Lucho's Sepolia wallet. NEXT_PUBLIC_LUCHO_ADDRESS overrides this.
  lucho: (process.env.NEXT_PUBLIC_LUCHO_ADDRESS ||
    '0xe2e75fF834e4a93A50452e4fa6531fe050aB73Eb') as `0x${string}`,

  // ENS names are resolved through viem. Do not pin a resolver address here.
  ens: {
    parentName: 'opentab.eth',
    household: 'casaolarte.opentab.eth',
    agent: 'lucho.casaolarte.opentab.eth',
    merchants: {
      laCocina: 'lacocina.opentab.eth',
      diaperShop: 'diapershop.opentab.eth',
      unlisted: 'unknown.opentab.eth',
    },
  },

  // Shop that is not on the allowlist, so a payment reverts on chain.
  guardrail: {
    unlistedShop: '0x8B4951C71FbED7FA0d70A0e7fCbCCdC4B90195fd' as `0x${string}`,
  },

  // Fallback shown before /api/limits answers. The server reads MAX_PAYMENT_USDC.
  limits: {
    maxPaymentUsdc: 5,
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
  const digits = dollars !== 0 && Math.abs(dollars) < 0.01 ? 3 : 2
  return `$${dollars.toFixed(digits)}`
}

export function parseUsdc(dollars: string): bigint {
  const num = parseFloat(dollars.replace(/[^0-9.]/g, ''))
  return BigInt(Math.floor(num * 1_000000))
}

export const explorerUrl = (address: string) =>
  `https://sepolia.etherscan.io/address/${address}`

export const txUrl = (hash: string) =>
  `https://sepolia.etherscan.io/tx/${hash}`
