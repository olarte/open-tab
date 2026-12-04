/**
 * Typed reads and writes for round-up savings and the TESTNET MOCK stocks.
 * payAsAgent is unchanged. Use payAsAgentWithItem when the payment should
 * carry an item description. The payment log's category is bytes32("diapers").
 * Addresses stay at zero until DeployAgentCover and DeployStockPools are broadcast.
 */

export const uniswapSepolia = {
  factory: '0x0227628f3F023bb0B980b67D528571c95c6DaC1c',
  positionManager: '0x1238536071E1c677A632429e3655c799b22cDA52',
  swapRouter02: '0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E',
  quoterV2: '0xEd1f6473345F45b75F8179591dd5bA1888cf2FB3',
} as const

export const mockStockAbi = [
  {
    inputs: [],
    name: 'name',
    outputs: [{ type: 'string' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'symbol',
    outputs: [{ type: 'string' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'decimals',
    outputs: [{ type: 'uint8' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'account', type: 'address' }],
    name: 'balanceOf',
    outputs: [{ type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const

export const roundUpVaultAbi = [
  {
    inputs: [
      { name: 'household', type: 'address' },
      { name: 'payment', type: 'uint256' },
    ],
    name: 'quoteChange',
    outputs: [{ name: 'change', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'household', type: 'address' }],
    name: 'savedChange',
    outputs: [{ type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'household', type: 'address' }],
    name: 'totalDca',
    outputs: [{ type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [
      { name: 'household', type: 'address' },
      { name: 'token', type: 'address' },
    ],
    name: 'holdings',
    outputs: [{ type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'household', type: 'address' }],
    name: 'portfolioOf',
    outputs: [
      { name: 'tokens', type: 'address[]' },
      { name: 'weights', type: 'uint16[]' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'household', type: 'address' }],
    name: 'holdingsOf',
    outputs: [
      { name: 'tokens', type: 'address[]' },
      { name: 'amounts', type: 'uint256[]' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [
      { name: 'household', type: 'address' },
      { name: 'optedIn', type: 'bool' },
      { name: 'unit', type: 'uint256' },
      { name: 'maxChange', type: 'uint256' },
    ],
    name: 'setRoundUp',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [
      { name: 'household', type: 'address' },
      { name: 'tokens', type: 'address[]' },
      { name: 'weights', type: 'uint16[]' },
    ],
    name: 'setPortfolio',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [
      { name: 'household', type: 'address' },
      { name: 'slippageBps', type: 'uint256' },
    ],
    name: 'dca',
    outputs: [{ name: 'spent', type: 'uint256' }],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [
      { name: 'household', type: 'address' },
      { name: 'to', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    name: 'withdrawChange',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [
      { name: 'household', type: 'address' },
      { name: 'token', type: 'address' },
      { name: 'to', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    name: 'withdrawHolding',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
] as const

export const agentCoverAumAbi = [
  {
    inputs: [{ name: 'agent', type: 'address' }],
    name: 'aumOf',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'agent', type: 'address' }],
    name: 'scoreBreakdown',
    outputs: [
      { name: 'initial', type: 'int256' },
      { name: 'payments', type: 'int256' },
      { name: 'loans', type: 'int256' },
      { name: 'funding', type: 'int256' },
      { name: 'collateral', type: 'int256' },
      { name: 'aum', type: 'int256' },
      { name: 'total', type: 'uint256' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [
      { name: 'agent', type: 'address' },
      { name: 'household', type: 'address' },
      { name: 'vault', type: 'address' },
    ],
    name: 'setAgentAccounts',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
] as const

export const checkoutPortfolioAbi = [
  {
    inputs: [{ name: 'vault', type: 'address' }],
    name: 'setRoundUpVault',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [
      { name: 'family', type: 'address' },
      { name: 'agent', type: 'address' },
      { name: 'merchant', type: 'address' },
      { name: 'amount', type: 'uint256' },
      { name: 'orderId', type: 'bytes32' },
      { name: 'useCredit', type: 'bool' },
      { name: 'category', type: 'bytes32' },
      { name: 'description', type: 'string' },
    ],
    name: 'payAsAgentWithItem',
    outputs: [{ name: 'paymentId', type: 'uint256' }],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: false, name: 'paymentId', type: 'uint256' },
      { indexed: true, name: 'orderId', type: 'bytes32' },
      { indexed: true, name: 'family', type: 'address' },
      { indexed: false, name: 'merchant', type: 'address' },
      { indexed: false, name: 'amount', type: 'uint256' },
      { indexed: false, name: 'fees', type: 'uint256' },
      { indexed: false, name: 'loanId', type: 'uint256' },
      { indexed: true, name: 'category', type: 'bytes32' },
      { indexed: false, name: 'description', type: 'string' },
    ],
    name: 'PaymentProcessed',
    type: 'event',
  },
] as const
