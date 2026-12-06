/**
 * Contract ABIs and addresses for Open Tab
 */

import { config } from './config'

// Minimal ABIs for reading contract state
export const policyAbi = [
  {
    inputs: [],
    name: 'monthlyCap',
    outputs: [{ type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'reviewThreshold',
    outputs: [{ type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'creditLimit',
    outputs: [{ type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'currentPeriodSpend',
    outputs: [{ type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'getRemainingBudget',
    outputs: [{ type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [
      { name: 'household', type: 'address' },
      { name: 'agent', type: 'address' },
      { name: 'name', type: 'string' },
      { name: 'goal', type: 'string' },
      { name: 'monthlyBudget', type: 'uint256' },
      { name: 'creditCap', type: 'uint256' },
      { name: 'merchants', type: 'address[]' },
      { name: 'allowedCategories', type: 'bytes32[]' },
    ],
    name: 'createAgent',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [{ name: 'agent', type: 'address' }],
    name: 'revokeAgent',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [{ name: 'household', type: 'address' }],
    name: 'getHouseholdAgents',
    outputs: [{ name: '', type: 'address[]' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'agent', type: 'address' }],
    name: 'getAgent',
    outputs: [
      { name: 'household', type: 'address' },
      { name: 'name', type: 'string' },
      { name: 'goal', type: 'string' },
      { name: 'monthlyBudget', type: 'uint256' },
      { name: 'spent', type: 'uint256' },
      { name: 'creditCap', type: 'uint256' },
      { name: 'active', type: 'bool' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'getAllowedMerchants',
    outputs: [{ name: '', type: 'address[]' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'getPolicyState',
    outputs: [
      { name: '_monthlyCap', type: 'uint256' },
      { name: '_reviewThreshold', type: 'uint256' },
      { name: '_creditLimit', type: 'uint256' },
      { name: '_currentSpend', type: 'uint256' },
      { name: '_periodId', type: 'uint256' },
      { name: '_periodStart', type: 'uint256' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
] as const

export const creditAbi = [
  {
    inputs: [],
    name: 'poolBalance',
    outputs: [{ type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'family', type: 'address' }],
    name: 'getAvailableCredit',
    outputs: [{ type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'family', type: 'address' }],
    name: 'getActiveLoan',
    outputs: [
      { name: 'loanId', type: 'uint256' },
      {
        name: 'loan',
        type: 'tuple',
        components: [
          { name: 'id', type: 'uint256' },
          { name: 'family', type: 'address' },
          { name: 'principal', type: 'uint256' },
          { name: 'insurancePremium', type: 'uint256' },
          { name: 'timestamp', type: 'uint256' },
          { name: 'dueDate', type: 'uint256' },
          { name: 'repaid', type: 'bool' },
          { name: 'defaulted', type: 'bool' },
        ],
      },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'loanId', type: 'uint256' }],
    name: 'getLoan',
    outputs: [
      {
        name: '',
        type: 'tuple',
        components: [
          { name: 'id', type: 'uint256' },
          { name: 'family', type: 'address' },
          { name: 'principal', type: 'uint256' },
          { name: 'insurancePremium', type: 'uint256' },
          { name: 'timestamp', type: 'uint256' },
          { name: 'dueDate', type: 'uint256' },
          { name: 'repaid', type: 'bool' },
          { name: 'defaulted', type: 'bool' },
        ],
      },
    ],
    stateMutability: 'view',
    type: 'function',
  },
] as const

export const insuranceAbi = [
  {
    inputs: [],
    name: 'getReserveStatus',
    outputs: [
      { name: 'reserve', type: 'uint256' },
      { name: 'premiumsCollected', type: 'uint256' },
      { name: 'payouts', type: 'uint256' },
      { name: 'premiumRate', type: 'uint256' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'amount', type: 'uint256' }],
    name: 'calculatePremium',
    outputs: [{ type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const

export const agentCoverAbi = [
  {
    inputs: [],
    name: 'poolView',
    outputs: [
      { name: 'assets', type: 'uint256' },
      { name: 'shares', type: 'uint256' },
      { name: 'locked', type: 'uint256' },
      { name: 'unlocked', type: 'uint256' },
      { name: 'premiums', type: 'uint256' },
      { name: 'payouts', type: 'uint256' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'agent', type: 'address' }],
    name: 'scoreOf',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'agent', type: 'address' }],
    name: 'profiles',
    outputs: [
      { name: 'initialScore', type: 'uint256' },
      { name: 'creditLimit', type: 'uint256' },
      { name: 'monthlyBudget', type: 'uint256' },
      { name: 'exists', type: 'bool' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [
      { name: 'agent', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    name: 'quote',
    outputs: [
      { name: 'premium', type: 'uint256' },
      { name: 'rateBps', type: 'uint256' },
      { name: 'coverage', type: 'uint256' },
      { name: 'insurable', type: 'bool' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
] as const

export const checkoutAbi = [
  {
    inputs: [{ name: 'merchant', type: 'address' }],
    name: 'getMerchant',
    outputs: [
      {
        name: '',
        type: 'tuple',
        components: [
          { name: 'ensName', type: 'string' },
          { name: 'payoutAddress', type: 'address' },
          { name: 'registered', type: 'bool' },
          { name: 'totalReceived', type: 'uint256' },
          { name: 'bonusEarned', type: 'uint256' },
        ],
      },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'getStats',
    outputs: [
      { name: 'totalPayments', type: 'uint256' },
      { name: 'totalVolume', type: 'uint256' },
      { name: 'totalFees', type: 'uint256' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
] as const

export const usdcAbi = [
  {
    inputs: [{ name: 'account', type: 'address' }],
    name: 'balanceOf',
    outputs: [{ type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const

// Contract addresses from config
export const contracts = {
  policy: {
    address: config.contracts.policy,
    abi: policyAbi,
  },
  credit: {
    address: config.contracts.credit,
    abi: creditAbi,
  },
  insurance: {
    address: config.contracts.insurance,
    abi: insuranceAbi,
  },
  agentCover: {
    address: config.contracts.agentCover,
    abi: agentCoverAbi,
  },
  checkout: {
    address: config.contracts.checkout,
    abi: checkoutAbi,
  },
  usdc: {
    address: config.tokens.circleUsdc,
    abi: usdcAbi,
  },
} as const
