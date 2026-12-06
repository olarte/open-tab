import 'server-only'

import {
  BaseError,
  ContractFunctionRevertedError,
  type Address,
  type Hex,
  createPublicClient,
  createWalletClient,
  encodeFunctionData,
  http,
  keccak256,
  toBytes,
  zeroAddress,
} from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { sepolia } from 'viem/chains'
import { config, formatUsdc, parseUsdc, txUrl } from '@/lib/config'
import { searchCatalog } from '@/lib/catalog'
import { agentCoverAbi, creditAbi, insuranceAbi, policyAbi } from '@/lib/contracts'
import { categoryBytes32, paymentCategory } from '@/lib/agent/categories'
import { checkoutPortfolioAbi } from '@/lib/portfolio'
import { checkPaymentUnits } from '@/lib/agent/guardrails'
import { maxPaymentUnits } from '@/lib/limits'

const rpc = process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL || 'https://ethereum-sepolia-rpc.publicnode.com'
const transport = http(rpc)

export const publicClient = createPublicClient({ chain: sepolia, transport })

const erc20Abi = [
  {
    type: 'function',
    name: 'balanceOf',
    stateMutability: 'view',
    inputs: [{ name: 'account', type: 'address' }],
    outputs: [{ type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'allowance',
    stateMutability: 'view',
    inputs: [
      { name: 'owner', type: 'address' },
      { name: 'spender', type: 'address' },
    ],
    outputs: [{ type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'approve',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'spender', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    outputs: [{ type: 'bool' }],
  },
] as const

const creditPointerAbi = [
  {
    type: 'function',
    name: 'agentCover',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ type: 'address' }],
  },
] as const

const repayAbi = [
  {
    type: 'function',
    name: 'repay',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'loanId', type: 'uint256' },
      { name: 'amount', type: 'uint256' },
    ],
    outputs: [],
  },
] as const

export interface ToolResult {
  summary: string
  confirmed: boolean
  reverted?: boolean
  needsConfirmation?: boolean
  reason?: string
  etherscan?: string
  approvals?: string[]
}

let signerTail: Promise<unknown> = Promise.resolve()

function withSigner<T>(fn: () => Promise<T>): Promise<T> {
  const run = signerTail.then(fn, fn)
  signerTail = run.then(
    () => undefined,
    () => undefined,
  )
  return run
}

export function withLuchoSigner<T>(fn: () => Promise<T>): Promise<T> {
  return withSigner(fn)
}

export function luchoAccount() {
  const key = process.env.LUCHO_PRIVATE_KEY
  if (!key || !/^0x[0-9a-fA-F]{64}$/.test(key)) return null
  const account = privateKeyToAccount(key as Hex)
  const published = config.lucho
  if (published !== zeroAddress && published.toLowerCase() !== account.address.toLowerCase()) {
    return { mismatch: true as const, address: account.address, published }
  }
  return account
}

function revertReason(error: unknown): string {
  if (error instanceof BaseError) {
    const reverted = error.walk((item) => item instanceof ContractFunctionRevertedError)
    if (reverted instanceof ContractFunctionRevertedError) {
      return reverted.reason || reverted.data?.errorName || reverted.shortMessage
    }
    return error.shortMessage
  }
  return error instanceof Error ? error.message : 'The call failed'
}

export function resolveHouseholdAddress(): Promise<Address | null> {
  return resolveHousehold()
}

async function resolveHousehold(): Promise<Address | null> {
  try {
    return await publicClient.getEnsAddress({ name: config.ens.household })
  } catch {
    return null
  }
}

function signerAddress(): Address | null {
  const account = luchoAccount()
  if (!account || 'mismatch' in account) return account && 'address' in account ? account.address : null
  return account.address
}

export async function getHouseholdStatus(): Promise<ToolResult & Record<string, unknown>> {
  const household = await resolveHousehold()
  const lucho = signerAddress()
  const published = config.lucho === zeroAddress ? null : config.lucho
  const agentAddress = (published ?? lucho) as Address | null

  const policy = await publicClient.readContract({
    address: config.contracts.policy,
    abi: policyAbi,
    functionName: 'getPolicyState',
  })
  const allowed = await publicClient.readContract({
    address: config.contracts.policy,
    abi: policyAbi,
    functionName: 'getAllowedMerchants',
  })

  let agentContext: string | null = null
  try {
    agentContext = await publicClient.getEnsText({
      name: config.ens.agent,
      key: 'agent-context',
    })
  } catch {
    agentContext = null
  }

  const balance = household
    ? await publicClient.readContract({
        address: config.tokens.circleUsdc,
        abi: erc20Abi,
        functionName: 'balanceOf',
        args: [household],
      })
    : null

  const loan = household
    ? await publicClient.readContract({
        address: config.contracts.credit,
        abi: creditAbi,
        functionName: 'getActiveLoan',
        args: [household],
      })
    : null

  let agent: {
    name: string
    goal: string
    monthlyBudget: bigint
    spent: bigint
    creditCap: bigint
    active: boolean
  } | null = null
  if (agentAddress) {
    const row = await publicClient.readContract({
      address: config.contracts.policy,
      abi: policyAbi,
      functionName: 'getAgent',
      args: [agentAddress],
    })
    if (row[6]) {
      agent = {
        name: row[1],
        goal: row[2],
        monthlyBudget: row[3],
        spent: row[4],
        creditCap: row[5],
        active: row[6],
      }
    }
  }

  const creditUsed = loan && loan[1].id !== 0n ? loan[1].principal : 0n
  const shops = await labelMerchants(allowed, agentAddress)

  const summary = [
    household
      ? `${config.ens.household} resolves to ${household}. USDC balance ${formatUsdc(balance ?? 0n)}.`
      : `${config.ens.household} does not resolve yet.`,
    agent
      ? `Lucho spent ${formatUsdc(agent.spent)} of ${formatUsdc(agent.monthlyBudget)}. Credit cap ${formatUsdc(agent.creditCap)}.`
      : 'Lucho is not registered on the policy yet.',
    `Contract spend ${formatUsdc(policy[3])} of ${formatUsdc(policy[0])}. Review threshold ${formatUsdc(policy[1])}. Credit limit ${formatUsdc(policy[2])}, used ${formatUsdc(creditUsed)}.`,
    agentContext ? 'An agent-context record is published.' : 'No agent-context record yet.',
  ].join(' ')

  return {
    summary,
    confirmed: false,
    household: { name: config.ens.household, address: household, balance: balance === null ? null : formatUsdc(balance) },
    lucho: {
      name: config.ens.agent,
      address: agentAddress,
      registered: Boolean(agent),
      spent: agent ? formatUsdc(agent.spent) : null,
      budget: agent ? formatUsdc(agent.monthlyBudget) : null,
      creditCap: agent ? formatUsdc(agent.creditCap) : null,
      goal: agent?.goal ?? null,
    },
    policy: {
      monthlyCap: formatUsdc(policy[0]),
      reviewThreshold: formatUsdc(policy[1]),
      creditLimit: formatUsdc(policy[2]),
      spent: formatUsdc(policy[3]),
      creditUsed: formatUsdc(creditUsed),
    },
    activeLoan: loan && loan[1].id !== 0n
      ? {
          id: loan[0].toString(),
          principal: formatUsdc(loan[1].principal),
          premium: formatUsdc(loan[1].insurancePremium),
          repaid: loan[1].repaid,
          defaulted: loan[1].defaulted,
        }
      : null,
    allowedMerchants: shops,
    agentContext,
  }
}

const agentMerchantAbi = [
  {
    type: 'function',
    name: 'agentMerchantAllowed',
    stateMutability: 'view',
    inputs: [
      { name: 'agent', type: 'address' },
      { name: 'merchant', type: 'address' },
    ],
    outputs: [{ type: 'bool' }],
  },
] as const

async function labelMerchants(addresses: readonly Address[], agent: Address | null) {
  const known = [
    ['La Cocina', config.ens.merchants.laCocina],
    ['Diaper shop', config.ens.merchants.diaperShop],
  ] as const
  const resolved = new Map<string, string>()
  for (const [label, name] of known) {
    try {
      const address = await publicClient.getEnsAddress({ name })
      if (address) resolved.set(address.toLowerCase(), `${label} (${name})`)
    } catch {
      // A missing name is reported as an unlabeled address.
    }
  }
  const rows = []
  for (const address of addresses) {
    let luchoAllowed: boolean | null = null
    if (agent) {
      luchoAllowed = await publicClient.readContract({
        address: config.contracts.policy,
        abi: agentMerchantAbi,
        functionName: 'agentMerchantAllowed',
        args: [agent, address],
      })
    }
    rows.push({
      address,
      label: resolved.get(address.toLowerCase()) ?? 'allowed merchant',
      luchoAllowed,
    })
  }
  return rows
}

export async function searchProducts(query: string): Promise<ToolResult & { results: unknown[] }> {
  const hits = searchCatalog(query).map((hit) => ({
    merchant: hit.merchant,
    ensName: hit.ensName,
    onAllowlist: hit.allowed,
    product: hit.product,
    category: hit.category,
    price: formatUsdc(BigInt(hit.price)),
    description: hit.description ?? '',
  }))
  const cheapest = hits[0]
  return {
    summary: hits.length
      ? `Found ${hits.length} prices. Cheapest is ${cheapest.product} at ${cheapest.merchant} for ${cheapest.price}. Shops marked onAllowlist false are not payable.`
      : 'No products matched.',
    confirmed: false,
    results: hits,
  }
}

function dollars(amount: number): bigint | null {
  if (!Number.isFinite(amount) || amount <= 0) return null
  return parseUsdc(amount.toFixed(6))
}

async function resolvePayee(merchant: string): Promise<{ address: Address; label: string } | { error: string }> {
  const key = merchant.trim().toLowerCase()
  if (
    key === 'unknown' ||
    key === 'unknown shop' ||
    key === 'unlisted' ||
    key === 'unlisted shop' ||
    key === config.ens.merchants.unlisted
  ) {
    return { address: config.guardrail.unlistedShop, label: 'Unknown shop' }
  }
  let name: string | null = null
  if (key.includes('cocina') || key === config.ens.merchants.laCocina) name = config.ens.merchants.laCocina
  else if (key.includes('diaper') || key.includes('pañal') || key.includes('panal') || key === config.ens.merchants.diaperShop) {
    name = config.ens.merchants.diaperShop
  } else if (key.endsWith('.eth')) name = key
  if (!name) return { error: `No shop named "${merchant}". No transaction was sent.` }
  try {
    const address = await publicClient.getEnsAddress({ name })
    if (!address) return { error: `${name} does not resolve yet. No transaction was sent.` }
    return { address, label: name }
  } catch {
    return { error: `Could not resolve ${name}. No transaction was sent.` }
  }
}

const RECEIPT_WAIT_MS = 30_000
const PENDING_REASON = 'Sent to Sepolia, still confirming. Do not send it again.'

function notConfirmedSummary(sent: { hash?: Hex; pending?: boolean; reason?: string }, what: string): string {
  if (sent.pending) return `Submitted, confirming on Sepolia. The ${what} was sent and is not rejected. Do not send it again. Check the link in a minute.`
  return sent.hash ? `The chain rejected the ${what}: ${sent.reason}` : `No transaction was confirmed. ${sent.reason}`
}

async function sendContract(params: {
  address: Address
  abi: readonly unknown[]
  functionName: string
  args: readonly unknown[]
  gas?: bigint
}): Promise<{ hash?: Hex; confirmed: boolean; reverted: boolean; pending?: boolean; reason?: string }> {
  const account = luchoAccount()
  if (!account) {
    return { confirmed: false, reverted: false, reason: 'LUCHO_PRIVATE_KEY is not set on the server. No transaction was sent.' }
  }
  if ('mismatch' in account) {
    return {
      confirmed: false,
      reverted: false,
      reason: `The signing key does not match NEXT_PUBLIC_LUCHO_ADDRESS (${account.published}). No transaction was sent.`,
    }
  }
  const wallet = createWalletClient({ account, chain: sepolia, transport })
  let predicted = ''
  try {
    await publicClient.simulateContract({
      address: params.address,
      abi: params.abi,
      functionName: params.functionName,
      args: params.args,
      account,
    } as never)
  } catch (error) {
    predicted = revertReason(error)
  }
  try {
    // An explicit gas limit skips estimation, so a call the node would reject
    // still gets mined and the chat can show the reverted transaction.
    const hash = await wallet.sendTransaction({
      to: params.address,
      data: encodeFunctionData({
        abi: params.abi,
        functionName: params.functionName,
        args: params.args,
      } as never),
      gas: params.gas ?? 2_000_000n,
    })
    let receipt
    try {
      receipt = await publicClient.waitForTransactionReceipt({ hash, timeout: RECEIPT_WAIT_MS })
    } catch {
      // The transaction was sent. Sepolia just has not confirmed it inside our wait.
      // Say so, with the hash, so nobody pays twice.
      return { hash, confirmed: false, reverted: false, pending: true, reason: PENDING_REASON }
    }
    if (receipt.status === 'reverted') {
      return { hash, confirmed: false, reverted: true, reason: predicted || 'The transaction reverted.' }
    }
    return { hash, confirmed: true, reverted: false }
  } catch (error) {
    return { confirmed: false, reverted: Boolean(predicted), reason: predicted || revertReason(error) }
  }
}

export function sendLuchoCall(params: {
  address: Address
  abi: readonly unknown[]
  functionName: string
  args: readonly unknown[]
  gas?: bigint
}) {
  return sendContract(params)
}

async function ensureAllowance(owner: Address, spender: Address, amount: bigint): Promise<string | null> {
  const account = luchoAccount()
  if (!account || 'mismatch' in account) return null
  // The household BasicAccount already approved Checkout and Credit.
  // Lucho does not approve for it, and he does not send a meta-transaction.
  if (owner.toLowerCase() !== account.address.toLowerCase()) return null
  const current = await publicClient.readContract({
    address: config.tokens.circleUsdc,
    abi: erc20Abi,
    functionName: 'allowance',
    args: [owner, spender],
  })
  if (current >= amount) return null
  const sent = await sendContract({
    address: config.tokens.circleUsdc,
    abi: erc20Abi,
    functionName: 'approve',
    args: [spender, amount],
  })
  if (!sent.confirmed) {
    throw new Error(sent.pending ? 'The USDC approval is submitted and still confirming. Ask again in a minute. Nothing was paid yet.' : sent.reason || 'USDC approval did not confirm.')
  }
  return sent.hash ? txUrl(sent.hash) : null
}

function categoryWord(input: { category?: string; merchant: string; item?: string }): string {
  if (input.category?.trim()) return paymentCategory(input.category)
  const blob = `${input.merchant} ${input.item ?? ''}`.toLowerCase()
  if (/diaper|pañal|panal|huggies|pampers/.test(blob)) return 'diapers'
  if (/groc|despensa|mandado/.test(blob)) return 'groceries'
  if (/utilit|luz|agua|internet/.test(blob)) return 'utilities'
  if (/school|escuela|colegio/.test(blob)) return 'school'
  if (/health|salud|farmacia|pharmacy/.test(blob)) return 'health'
  return 'other'
}

async function pay(input: {
  merchant: string
  amount: number
  useCredit: boolean
  confirmed?: boolean
  category?: string
  item?: string
}): Promise<ToolResult> {
  const amount = dollars(input.amount)
  if (amount === null) {
    return { summary: 'The amount is not a positive number of dollars. No transaction was sent.', confirmed: false }
  }
  const capped = checkPaymentUnits(amount)
  if (!capped.ok) return { summary: capped.summary, confirmed: false }
  if (input.useCredit && amount < 1_000000n) {
    return { summary: 'A tab starts at $1. No transaction was sent.', confirmed: false }
  }

  const policy = await publicClient.readContract({
    address: config.contracts.policy,
    abi: policyAbi,
    functionName: 'getPolicyState',
  })
  if (amount > policy[1] && !input.confirmed) {
    return {
      summary: `${formatUsdc(amount)} is above the review threshold of ${formatUsdc(policy[1])}. Ask the user to confirm, then call again with confirmed true. No transaction was sent.`,
      confirmed: false,
      needsConfirmation: true,
    }
  }

  const family = await resolveHousehold()
  if (!family) {
    return { summary: `${config.ens.household} does not resolve yet. No transaction was sent.`, confirmed: false }
  }
  const payee = await resolvePayee(input.merchant)
  if ('error' in payee) return { summary: payee.error, confirmed: false }

  const account = luchoAccount()
  if (!account) {
    return { summary: 'LUCHO_PRIVATE_KEY is not set on the server. No transaction was sent.', confirmed: false }
  }
  if ('mismatch' in account) {
    return {
      summary: `The signing key does not match NEXT_PUBLIC_LUCHO_ADDRESS (${account.published}). No transaction was sent.`,
      confirmed: false,
    }
  }

  return withSigner(async () => {
    const approvals: string[] = []
    const orderId = keccak256(toBytes(`casaolarte-${Date.now()}-${Math.random()}`))
    const category = categoryWord(input)
    const description = (input.item?.trim() || category).slice(0, 96)
    let drawForAgent = false
    try {
      if (input.useCredit) {
        let pointer: Address = zeroAddress
        try {
          pointer = await publicClient.readContract({
            address: config.contracts.credit,
            abi: creditPointerAbi,
            functionName: 'agentCover',
          })
        } catch {
          pointer = zeroAddress
        }
        if (pointer !== zeroAddress) {
          drawForAgent = true
          const quoted = await publicClient.readContract({
            address: pointer,
            abi: agentCoverAbi,
            functionName: 'quote',
            args: [account.address, amount],
          })
          if (!quoted[3]) {
            return {
              summary: 'AgentCover will not cover this tab. No transaction was sent.',
              confirmed: false,
              approvals,
            }
          }
          const approval = await ensureAllowance(family, config.contracts.credit, quoted[0])
          if (approval) approvals.push(approval)
        } else {
          const premium = await publicClient.readContract({
            address: config.contracts.insurance,
            abi: insuranceAbi,
            functionName: 'calculatePremium',
            args: [amount],
          })
          const approval = await ensureAllowance(family, config.contracts.credit, premium)
          if (approval) approvals.push(approval)
        }
      } else {
        const approval = await ensureAllowance(family, config.contracts.checkout, amount)
        if (approval) approvals.push(approval)
      }
    } catch (error) {
      return { summary: revertReason(error), confirmed: false, approvals }
    }

    // payAsAgentWithItem from Lucho. He pays gas. Checkout pulls USDC from the household.
    // useCredit makes Checkout call Credit.drawForAgent when that contract points at AgentCover.
    const sent = await sendContract({
      address: config.contracts.checkout,
      abi: checkoutPortfolioAbi,
      functionName: 'payAsAgentWithItem',
      args: [
        family,
        account.address,
        payee.address,
        amount,
        orderId,
        input.useCredit,
        categoryBytes32(category),
        description,
      ],
    })
    const link = sent.hash ? txUrl(sent.hash) : undefined
    if (sent.confirmed) {
      const how = input.useCredit
        ? drawForAgent
          ? 'on a tab through Credit.drawForAgent'
          : config.contracts.agentCover !== zeroAddress
            ? 'on a tab. Credit is not pointed at AgentCover yet, so this uses the reserve'
            : 'on a tab'
        : 'from the household balance'
      return {
        summary: `Confirmed. Lucho sent payAsAgentWithItem for ${formatUsdc(amount)} to ${payee.label} (${category}: ${description}) ${how}. USDC came from the household account. Lucho paid the gas.`,
        confirmed: true,
        etherscan: link,
        approvals,
      }
    }
    return {
      summary: notConfirmedSummary(sent, 'payment'),
      confirmed: false,
      pending: sent.pending,
      reverted: sent.reverted,
      reason: sent.reason,
      etherscan: link,
      approvals,
    }
  })
}

export function payMerchant(input: {
  merchant: string
  amount: number
  confirmed?: boolean
  category?: string
  item?: string
}) {
  return pay({ ...input, useCredit: false })
}

export function openTab(input: {
  merchant: string
  amount: number
  confirmed?: boolean
  category?: string
  item?: string
}) {
  return pay({ ...input, useCredit: true })
}

export async function repayTab(loanId?: number): Promise<ToolResult> {
  const family = await resolveHousehold()
  if (!family) {
    return { summary: `${config.ens.household} does not resolve yet. No transaction was sent.`, confirmed: false }
  }
  let id = loanId ? BigInt(loanId) : 0n
  if (id === 0n) {
    const active = await publicClient.readContract({
      address: config.contracts.credit,
      abi: creditAbi,
      functionName: 'getActiveLoan',
      args: [family],
    })
    id = active[0]
  }
  if (id === 0n) {
    return { summary: 'There is no open tab to repay. No transaction was sent.', confirmed: false }
  }
  const loan = await publicClient.readContract({
    address: config.contracts.credit,
    abi: creditAbi,
    functionName: 'getLoan',
    args: [id],
  })
  if (loan.id === 0n) {
    return { summary: `Loan ${id.toString()} does not exist. No transaction was sent.`, confirmed: false }
  }
  if (loan.repaid || loan.defaulted) {
    return {
      summary: `Loan ${id.toString()} is already ${loan.repaid ? 'repaid' : 'defaulted'}. No transaction was sent.`,
      confirmed: false,
    }
  }
  const cap = maxPaymentUnits()
  if (loan.principal > cap) {
    return {
      summary: `The tab is ${formatUsdc(loan.principal)}, above the ${formatUsdc(cap)} demo cap. No transaction was sent.`,
      confirmed: false,
    }
  }
  return withSigner(async () => {
    const sent = await sendContract({
      address: config.contracts.credit,
      abi: repayAbi,
      functionName: 'repay',
      args: [id, loan.principal],
    })
    const link = sent.hash ? txUrl(sent.hash) : undefined
    if (sent.confirmed) {
      return {
        summary: `Confirmed. Repaid loan ${id.toString()} for ${formatUsdc(loan.principal)}.`,
        confirmed: true,
        etherscan: link,
      }
    }
    return {
      summary: notConfirmedSummary(sent, 'repayment'),
      confirmed: false,
      pending: sent.pending,
      reverted: sent.reverted,
      reason: sent.reason,
      etherscan: link,
    }
  })
}
