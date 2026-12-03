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
  },
  
  // Tokens
  tokens: {
    circleUsdc: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238' as `0x${string}`,
    mockUsdc: '0x240b0316df57887dbbe58b586508b19e633a14aa' as `0x${string}`,
  },
  
  // Bloxchain. The factory address is the official deployment.
  bloxchain: {
    basicFactory: '0xd0B7fb73518a6F02A06213c909EcB9F410C48Da8' as `0x${string}`,
    basicAccount: (process.env.NEXT_PUBLIC_BASIC_ACCOUNT_ADDRESS || v3.basicAccount) as `0x${string}`,
  },

  // ENS names are resolved through viem. Do not pin a resolver address here.
  ens: {
    parentName: 'opentab.eth',
    household: 'ze.opentab.eth',
    agents: {
      billy: 'billy.ze.opentab.eth',
      diapers: 'diapers.ze.opentab.eth',
      dinner: 'dinner.ze.opentab.eth',
    },
    merchants: {
      laCocina: 'lacocina.opentab.eth',
      diaperShop: 'diapershop.opentab.eth',
    },
  },

  // Transactions from the Sepolia demo. The app reads each receipt live.
  demo: {
    diaperRestock: '0xcc294134c6a34650ca5d841ade1788964698fa99f95478ea74e53474c154b0cc' as `0x${string}`,
    blocked: '0x156d5b6c4317e37c340873607decd966950f4deedbebac17c6d474bfc2425984' as `0x${string}`,
    creditDraw: '0xdd9232dac60c475fef223ebc0e06b8f2a4fb86c0886d0145ffcbb06031202a6e' as `0x${string}`,
    defaultCovered: '0xf891369fdb43f7734eb438f5858faf6815b33670e9bb0aede52656b6be76ad13' as `0x${string}`,
    activity: [
      {
        hash: '0xcc294134c6a34650ca5d841ade1788964698fa99f95478ea74e53474c154b0cc' as `0x${string}`,
        title: 'Diaper restock',
        detail: 'Diaper agent paid the diaper shop $0.50',
      },
      {
        hash: '0x156d5b6c4317e37c340873607decd966950f4deedbebac17c6d474bfc2425984' as `0x${string}`,
        title: 'Blocked attempt',
        detail: 'Diaper agent tried to pay La Cocina',
      },
      {
        hash: '0xdd9232dac60c475fef223ebc0e06b8f2a4fb86c0886d0145ffcbb06031202a6e' as `0x${string}`,
        title: 'Credit draw',
        detail: '$1 loan, premium collected',
      },
      {
        hash: '0xf891369fdb43f7734eb438f5858faf6815b33670e9bb0aede52656b6be76ad13' as `0x${string}`,
        title: 'Default covered',
        detail: 'Insurance paid 1 USDC back into the pool',
      },
    ],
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
