/**
 * Custom hooks for reading Open Tab contract state
 */

import { useReadContract } from 'wagmi'
import { contracts } from './contracts'
import { config } from './config'
import { agentCoverAumAbi } from './portfolio'

/**
 * Read family policy state
 */
export function usePolicyState() {
  return useReadContract({
    address: contracts.policy.address,
    abi: contracts.policy.abi,
    functionName: 'getPolicyState',
    chainId: config.chain.id,
  })
}

/**
 * Read monthly budget remaining
 */
export function useRemainingBudget() {
  return useReadContract({
    address: contracts.policy.address,
    abi: contracts.policy.abi,
    functionName: 'getRemainingBudget',
    chainId: config.chain.id,
  })
}

/**
 * Read available credit for a family
 */
export function useAvailableCredit(family?: `0x${string}`) {
  return useReadContract({
    address: contracts.credit.address,
    abi: contracts.credit.abi,
    functionName: 'getAvailableCredit',
    args: family ? [family] : undefined,
    chainId: config.chain.id,
    query: {
      enabled: !!family,
    },
  })
}

/**
 * Read active loan for a family
 */
export function useActiveLoan(family?: `0x${string}`) {
  return useReadContract({
    address: contracts.credit.address,
    abi: contracts.credit.abi,
    functionName: 'getActiveLoan',
    args: family ? [family] : undefined,
    chainId: config.chain.id,
    query: {
      enabled: !!family,
    },
  })
}

/**
 * Agents registered for a household account.
 */
export function useHouseholdAgents(household?: `0x${string}`) {
  return useReadContract({
    address: contracts.policy.address,
    abi: contracts.policy.abi,
    functionName: 'getHouseholdAgents',
    args: household ? [household] : undefined,
    chainId: config.chain.id,
    query: {
      enabled: !!household,
    },
  })
}

/**
 * One loan by id. Loan 1 was repaid. Loan 2 was covered by insurance.
 */
export function useLoan(loanId: bigint) {
  return useReadContract({
    address: contracts.credit.address,
    abi: contracts.credit.abi,
    functionName: 'getLoan',
    args: [loanId],
    chainId: config.chain.id,
  })
}

/**
 * Read credit pool balance
 */
export function usePoolBalance() {
  return useReadContract({
    address: contracts.credit.address,
    abi: contracts.credit.abi,
    functionName: 'poolBalance',
    chainId: config.chain.id,
  })
}

/**
 * Read insurance reserve status
 */
export function useInsuranceReserve() {
  return useReadContract({
    address: contracts.insurance.address,
    abi: contracts.insurance.abi,
    functionName: 'getReserveStatus',
    chainId: config.chain.id,
  })
}

const agentCoverDeployed =
  contracts.agentCover.address !== '0x0000000000000000000000000000000000000000'

/**
 * Peer pool totals. Skipped until NEXT_PUBLIC_AGENT_COVER_ADDRESS is set.
 */
export function useAgentPool() {
  return useReadContract({
    address: contracts.agentCover.address,
    abi: contracts.agentCover.abi,
    functionName: 'poolView',
    chainId: config.chain.id,
    query: { enabled: agentCoverDeployed },
  })
}

/**
 * Lucho's score and a $1 quote. Skipped until the pool address is set.
 */
export function useAgentScore(agent?: `0x${string}`) {
  return useReadContract({
    address: contracts.agentCover.address,
    abi: contracts.agentCover.abi,
    functionName: 'scoreOf',
    args: agent ? [agent] : undefined,
    chainId: config.chain.id,
    query: { enabled: agentCoverDeployed && !!agent },
  })
}

export function useAgentScoreBreakdown(agent?: `0x${string}`) {
  return useReadContract({
    address: contracts.agentCover.address,
    abi: agentCoverAumAbi,
    functionName: 'scoreBreakdown',
    args: agent ? [agent] : undefined,
    chainId: config.chain.id,
    query: { enabled: agentCoverDeployed && !!agent },
  })
}

export function useAgentAum(agent?: `0x${string}`) {
  return useReadContract({
    address: contracts.agentCover.address,
    abi: agentCoverAumAbi,
    functionName: 'aumOf',
    args: agent ? [agent] : undefined,
    chainId: config.chain.id,
    query: { enabled: agentCoverDeployed && !!agent },
  })
}

export function useAgentCoverQuote(agent?: `0x${string}`) {
  return useReadContract({
    address: contracts.agentCover.address,
    abi: contracts.agentCover.abi,
    functionName: 'quote',
    args: agent ? [agent, 1_000000n] : undefined,
    chainId: config.chain.id,
    query: { enabled: agentCoverDeployed && !!agent },
  })
}

export function useAgentProfile(agent?: `0x${string}`) {
  return useReadContract({
    address: contracts.agentCover.address,
    abi: contracts.agentCover.abi,
    functionName: 'profiles',
    args: agent ? [agent] : undefined,
    chainId: config.chain.id,
    query: { enabled: agentCoverDeployed && !!agent },
  })
}

/**
 * Read USDC balance for an address
 */
export function useUsdcBalance(address?: `0x${string}`) {
  return useReadContract({
    address: contracts.usdc.address,
    abi: contracts.usdc.abi,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
    chainId: config.chain.id,
    query: {
      enabled: !!address,
    },
  })
}

/**
 * Read merchant info
 */
export function useMerchantInfo(merchant?: `0x${string}`) {
  return useReadContract({
    address: contracts.checkout.address,
    abi: contracts.checkout.abi,
    functionName: 'getMerchant',
    args: merchant ? [merchant] : undefined,
    chainId: config.chain.id,
    query: {
      enabled: !!merchant,
    },
  })
}

/**
 * Read checkout statistics
 */
export function useCheckoutStats() {
  return useReadContract({
    address: contracts.checkout.address,
    abi: contracts.checkout.abi,
    functionName: 'getStats',
    chainId: config.chain.id,
  })
}
