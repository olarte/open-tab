/**
 * Register Open Tab names on Sepolia ENSv2.
 *
 *   node --experimental-strip-types ens/register.ts            # plan only
 *   node --experimental-strip-types ens/register.ts --broadcast
 *
 * Reads PRIVATE_KEY and SEPOLIA_RPC_URL (or RPC_URL) from the environment.
 * Addresses for households, agents, and merchants come from the env names in
 * registration.example.json. This file does not contain a private key.
 *
 * ENSIP-26: agent-context is JSON with owner, household, purpose, limits, and checkout.
 * ENSIP-31: merchants publish a payment-preference data record for USDC on Sepolia.
 */
import { readFileSync, writeFileSync, existsSync, unlinkSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  type Address,
  type Hex,
  concat,
  createPublicClient,
  createWalletClient,
  encodeAbiParameters,
  encodeFunctionData,
  getCreate2Address,
  http,
  keccak256,
  namehash,
  toBytes,
  stringToHex,
  toHex,
  zeroAddress,
  zeroHash,
} from 'viem'
import { privateKeyToAccount, generatePrivateKey } from 'viem/accounts'
import { sepolia } from 'viem/chains'
import { normalize, packetToBytes } from 'viem/ens'
import { encodeErc7930Token, verifyEnsIp31Examples } from '../../app/lib/erc7930.ts'
import { allRoles, circleUsdc, sepoliaEns, subnameRoles } from './sepolia.ts'

const here = dirname(fileURLToPath(import.meta.url))
const broadcast = process.argv.includes('--broadcast')
const zero = zeroAddress

interface AgentSpec {
  label: string
  name: string
  purpose: string
  addressEnv: string
  monthlyBudget: string
  creditCap: string
}

interface HouseholdSpec {
  label: string
  accountEnv: string
  ownerEnv: string
  coordinator: AgentSpec
  agents: AgentSpec[]
}

interface MerchantSpec {
  label: string
  name: string
  addressEnv: string
}

interface RegistrationFile {
  parentLabel: string
  durationSeconds: number
  households: HouseholdSpec[]
  merchants: MerchantSpec[]
}

const registrarAbi = [
  {
    type: 'function',
    name: 'isAvailable',
    stateMutability: 'view',
    inputs: [{ name: 'label', type: 'string' }],
    outputs: [{ type: 'bool' }],
  },
  {
    type: 'function',
    name: 'MIN_COMMITMENT_AGE',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ type: 'uint64' }],
  },
  {
    type: 'function',
    name: 'getRegisterPrice',
    stateMutability: 'view',
    inputs: [
      { name: 'label', type: 'string' },
      { name: 'duration', type: 'uint64' },
      { name: 'paymentToken', type: 'address' },
    ],
    outputs: [
      { name: 'base', type: 'uint256' },
      { name: 'premium', type: 'uint256' },
    ],
  },
  {
    type: 'function',
    name: 'makeCommitment',
    stateMutability: 'pure',
    inputs: [
      { name: 'label', type: 'string' },
      { name: 'owner', type: 'address' },
      { name: 'secret', type: 'bytes32' },
      { name: 'subregistry', type: 'address' },
      { name: 'resolver', type: 'address' },
      { name: 'duration', type: 'uint64' },
      { name: 'referrer', type: 'bytes32' },
    ],
    outputs: [{ type: 'bytes32' }],
  },
  {
    type: 'function',
    name: 'commit',
    stateMutability: 'nonpayable',
    inputs: [{ name: 'commitment', type: 'bytes32' }],
    outputs: [],
  },
  {
    type: 'function',
    name: 'register',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'label', type: 'string' },
      { name: 'owner', type: 'address' },
      { name: 'secret', type: 'bytes32' },
      { name: 'subregistry', type: 'address' },
      { name: 'resolver', type: 'address' },
      { name: 'duration', type: 'uint64' },
      { name: 'paymentToken', type: 'address' },
      { name: 'referrer', type: 'bytes32' },
    ],
    outputs: [{ type: 'uint256' }],
  },
] as const

const registryAbi = [
  {
    type: 'function',
    name: 'ownerOf',
    stateMutability: 'view',
    inputs: [{ name: 'tokenId', type: 'uint256' }],
    outputs: [{ type: 'address' }],
  },
  {
    type: 'function',
    name: 'getSubregistry',
    stateMutability: 'view',
    inputs: [{ name: 'id', type: 'uint256' }],
    outputs: [{ type: 'address' }],
  },
  {
    type: 'function',
    name: 'setSubregistry',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'id', type: 'uint256' },
      { name: 'subregistry', type: 'address' },
    ],
    outputs: [],
  },
  {
    type: 'function',
    name: 'register',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'label', type: 'string' },
      { name: 'owner', type: 'address' },
      { name: 'subregistry', type: 'address' },
      { name: 'resolver', type: 'address' },
      { name: 'roleBitmap', type: 'uint256' },
      { name: 'expiry', type: 'uint64' },
    ],
    outputs: [{ type: 'uint256' }],
  },
] as const

const factoryAbi = [
  {
    type: 'function',
    name: 'proxyLogic',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ type: 'address' }],
  },
  {
    type: 'function',
    name: 'deployProxy',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'implementation', type: 'address' },
      { name: 'salt', type: 'uint256' },
      { name: 'data', type: 'bytes' },
    ],
    outputs: [{ type: 'address' }],
  },
  {
    type: 'event',
    name: 'ProxyDeployed',
    inputs: [
      { name: 'sender', type: 'address', indexed: true },
      { name: 'proxyAddress', type: 'address', indexed: true },
      { name: 'salt', type: 'uint256', indexed: false },
      { name: 'implementation', type: 'address', indexed: false },
    ],
  },
] as const

const resolverAbi = [
  {
    type: 'function',
    name: 'initialize',
    stateMutability: 'nonpayable',
    inputs: [
      {
        name: 'grants',
        type: 'tuple[]',
        components: [
          { name: 'account', type: 'address' },
          { name: 'roleBitmap', type: 'uint256' },
        ],
      },
      { name: 'calls', type: 'bytes[]' },
    ],
    outputs: [],
  },
  {
    type: 'function',
    name: 'setText',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'name', type: 'bytes' },
      { name: 'key', type: 'string' },
      { name: 'value', type: 'string' },
    ],
    outputs: [],
  },
  {
    type: 'function',
    name: 'setAddress',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'name', type: 'bytes' },
      { name: 'coinType', type: 'uint256' },
      { name: 'addressBytes', type: 'bytes' },
    ],
    outputs: [],
  },
  {
    type: 'function',
    name: 'setData',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'name', type: 'bytes' },
      { name: 'key', type: 'string' },
      { name: 'value', type: 'bytes' },
    ],
    outputs: [],
  },
  {
    type: 'function',
    name: 'multicall',
    stateMutability: 'nonpayable',
    inputs: [{ name: 'data', type: 'bytes[]' }],
    outputs: [{ type: 'bytes[]' }],
  },
] as const

const registryInitAbi = [
  {
    type: 'function',
    name: 'initialize',
    stateMutability: 'nonpayable',
    inputs: [
      {
        name: 'grants',
        type: 'tuple[]',
        components: [
          { name: 'account', type: 'address' },
          { name: 'roleBitmap', type: 'uint256' },
        ],
      },
    ],
    outputs: [],
  },
] as const

const erc20Abi = [
  {
    type: 'function',
    name: 'mint',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'to', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    outputs: [],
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
  {
    type: 'function',
    name: 'balanceOf',
    stateMutability: 'view',
    inputs: [{ name: 'account', type: 'address' }],
    outputs: [{ type: 'uint256' }],
  },
] as const

function requireEnv(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`Missing environment variable ${name}`)
  return value
}

function requireAddress(name: string): Address {
  const value = requireEnv(name)
  if (!/^0x[0-9a-fA-F]{40}$/.test(value)) {
    throw new Error(`${name} must be an address`)
  }
  return value as Address
}

function labelId(label: string): bigint {
  return BigInt(keccak256(toBytes(label)))
}

function dnsName(name: string): Hex {
  return toHex(packetToBytes(normalize(name)))
}

function agentContext(spec: AgentSpec, owner: Address, householdName: string, checkout: Address): string {
  return JSON.stringify({
    name: spec.name,
    owner,
    household: householdName,
    purpose: spec.purpose,
    limits: {
      monthlyBudget: spec.monthlyBudget,
      creditCap: spec.creditCap,
      currency: 'USDC',
      decimals: 6,
    },
    checkout,
    chainId: 11155111,
  })
}

function predictProxy(factory: Address, proxyLogic: Address, deployer: Address, salt: bigint): Address {
  const outerSalt = keccak256(encodeAbiParameters(
    [{ type: 'address' }, { type: 'uint256' }],
    [deployer, salt],
  ))
  const initCode = concat([
    '0x3d604d80600a3d3981f3363d3d373d3d3d363d73',
    proxyLogic,
    '0x5af43d82803e903d91602b57fd5bf3',
    outerSalt,
  ])
  return getCreate2Address({ from: factory, salt: outerSalt, bytecodeHash: keccak256(initCode) })
}

function loadRegistration(): RegistrationFile {
  const path = process.env.REGISTRATION_FILE || join(here, 'registration.example.json')
  return JSON.parse(readFileSync(path, 'utf8')) as RegistrationFile
}

function printPlan(file: RegistrationFile) {
  verifyEnsIp31Examples()
  const preference = encodeErc7930Token(11155111, circleUsdc)
  console.log('ENSIP-31 USDC on Sepolia:')
  console.log(preference)
  console.log('')
  console.log(`Parent: ${file.parentLabel}.eth`)
  for (const household of file.households) {
    const householdName = `${household.label}.${file.parentLabel}.eth`
    console.log(`Household: ${householdName} (account ${household.accountEnv}, owner ${household.ownerEnv})`)
    const people = [household.coordinator, ...household.agents]
    for (const agent of people) {
      console.log(`  Agent: ${agent.label}.${householdName} ← ${agent.addressEnv} (${agent.name})`)
    }
  }
  for (const merchant of file.merchants) {
    console.log(`Merchant: ${merchant.label}.${file.parentLabel}.eth ← ${merchant.addressEnv}`)
  }
  const needed = [
    'CHECKOUT_ADDRESS',
    ...file.households.flatMap((household) => [
      household.accountEnv,
      household.ownerEnv,
      household.coordinator.addressEnv,
      ...household.agents.map((agent) => agent.addressEnv),
    ]),
    ...file.merchants.map((merchant) => merchant.addressEnv),
  ]
  const missing = needed.filter((name) => !process.env[name])
  if (missing.length) {
    console.log('')
    console.log('Not set yet:')
    for (const name of missing) console.log(`  ${name}`)
  }
  console.log('')
  console.log(broadcast ? 'Broadcast is on.' : 'Plan only. Pass --broadcast to send transactions.')
}

async function main() {
  const file = loadRegistration()
  printPlan(file)
  if (!broadcast) return

  const rpc = process.env.SEPOLIA_RPC_URL || process.env.RPC_URL
  if (!rpc) throw new Error('Set SEPOLIA_RPC_URL or RPC_URL')
  const account = privateKeyToAccount(requireEnv('PRIVATE_KEY') as Hex)
  const checkout = requireAddress('CHECKOUT_ADDRESS')
  const publicClient = createPublicClient({ chain: sepolia, transport: http(rpc) })
  const wallet = createWalletClient({ account, chain: sepolia, transport: http(rpc) })

  async function send(parameters: Parameters<typeof wallet.writeContract>[0]) {
    const hash = await wallet.writeContract(parameters)
    console.log('  tx', hash)
    const receipt = await publicClient.waitForTransactionReceipt({ hash })
    if (receipt.status !== 'success') throw new Error(`Transaction reverted: ${hash}`)
    return receipt
  }

  const proxyLogic = await publicClient.readContract({
    address: sepoliaEns.verifiableFactory,
    abi: factoryAbi,
    functionName: 'proxyLogic',
  })

  const resolverSalt = BigInt(keccak256(encodeAbiParameters(
    [{ type: 'bytes32' }, { type: 'address' }, { type: 'uint256' }],
    [keccak256(stringToHex('OwnedResolver')), account.address, 0n],
  )))
  let resolver = predictProxy(sepoliaEns.verifiableFactory, proxyLogic, account.address, resolverSalt)
  const resolverCode = await publicClient.getBytecode({ address: resolver })
  if (!resolverCode) {
    console.log('Deploying resolver', resolver)
    const initData = encodeFunctionData({
      abi: resolverAbi,
      functionName: 'initialize',
      args: [[{ account: account.address, roleBitmap: allRoles }], []],
    })
    await send({
      address: sepoliaEns.verifiableFactory,
      abi: factoryAbi,
      functionName: 'deployProxy',
      args: [sepoliaEns.resolverImpl, resolverSalt, initData],
    })
  } else {
    console.log('Resolver already deployed', resolver)
  }

  const parent = `${file.parentLabel}.eth`
  const available = await publicClient.readContract({
    address: sepoliaEns.ethRegistrar,
    abi: registrarAbi,
    functionName: 'isAvailable',
    args: [file.parentLabel],
  })
  if (available) {
    await registerParent(file.parentLabel, resolver)
  } else {
    const owner = await publicClient.readContract({
      address: sepoliaEns.ethRegistry,
      abi: registryAbi,
      functionName: 'ownerOf',
      args: [labelId(file.parentLabel)],
    })
    if (owner !== '0x0000000000000000000000000000000000000000' && owner.toLowerCase() !== account.address.toLowerCase()) {
      throw new Error(`${parent} is owned by ${owner}. Change parentLabel or use that owner key.`)
    }
    console.log(`${parent} is already registered`)
  }

  const parentRegistry = await ensureRegistry(parent, sepoliaEns.ethRegistry, labelId(file.parentLabel))
  const duration = BigInt(file.durationSeconds)
  const expiry = BigInt(Math.floor(Date.now() / 1000)) + duration

  for (const household of file.households) {
    const householdName = `${household.label}.${parent}`
    const owner = requireAddress(household.ownerEnv)
    const householdAccount = requireAddress(household.accountEnv)
    await ensureSubname(parentRegistry, household.label, owner, resolver, expiry)
    // The household name resolves to the household account. Its agent-context describes the coordinator.
    await publishAgent(householdName, household.coordinator, owner, householdName, householdAccount, checkout)
    const childRegistry = await ensureRegistry(householdName, parentRegistry, labelId(household.label))
    for (const agent of [household.coordinator, ...household.agents]) {
      const agentName = `${agent.label}.${householdName}`
      await ensureSubname(childRegistry, agent.label, owner, resolver, expiry)
      await publishAgent(agentName, agent, owner, householdName, requireAddress(agent.addressEnv), checkout)
    }
  }

  const preference = encodeErc7930Token(11155111, circleUsdc)
  for (const merchant of file.merchants) {
    const merchantName = `${merchant.label}.${parent}`
    const payout = requireAddress(merchant.addressEnv)
    await ensureSubname(parentRegistry, merchant.label, payout, resolver, expiry)
    await publishMerchant(merchantName, payout, preference)
  }

  console.log('ENS registration finished.')
  console.log('Record the names above in DEPLOYMENTS.md.')

  async function registerParent(label: string, resolverAddress: Address) {
    const pendingPath = join(here, '.commitment.json')
    const durationSeconds = BigInt(file.durationSeconds)
    let secret: Hex
    let committedAt = 0
    if (existsSync(pendingPath)) {
      const pending = JSON.parse(readFileSync(pendingPath, 'utf8')) as { secret: Hex, committedAt: number, label: string }
      if (pending.label !== label) throw new Error(`Pending commitment is for ${pending.label}, not ${label}`)
      secret = pending.secret
      committedAt = pending.committedAt
      console.log('Reusing pending commitment')
    } else {
      secret = generatePrivateKey()
      const commitment = await publicClient.readContract({
        address: sepoliaEns.ethRegistrar,
        abi: registrarAbi,
        functionName: 'makeCommitment',
        args: [label, account.address, secret, zero, resolverAddress, durationSeconds, zeroHash],
      })
      console.log('Committing', commitment)
      await send({
        address: sepoliaEns.ethRegistrar,
        abi: registrarAbi,
        functionName: 'commit',
        args: [commitment],
      })
      committedAt = Math.floor(Date.now() / 1000)
      writeFileSync(pendingPath, JSON.stringify({ secret, committedAt, label }))
    }

    const minAge = await publicClient.readContract({
      address: sepoliaEns.ethRegistrar,
      abi: registrarAbi,
      functionName: 'MIN_COMMITMENT_AGE',
    })
    const waitMs = Math.max(0, (Number(minAge) + 5 - (Math.floor(Date.now() / 1000) - committedAt)) * 1000)
    if (waitMs > 0) {
      console.log(`Waiting ${Math.ceil(waitMs / 1000)} seconds for the commitment`)
      await new Promise((resolve) => setTimeout(resolve, waitMs))
    }

    const [base, premium] = await publicClient.readContract({
      address: sepoliaEns.ethRegistrar,
      abi: registrarAbi,
      functionName: 'getRegisterPrice',
      args: [label, durationSeconds, sepoliaEns.mockUsdc],
    })
    const cost = base + premium
    const balance = await publicClient.readContract({
      address: sepoliaEns.mockUsdc,
      abi: erc20Abi,
      functionName: 'balanceOf',
      args: [account.address],
    })
    if (balance < cost) {
      console.log('Minting MockUSDC')
      await send({
        address: sepoliaEns.mockUsdc,
        abi: erc20Abi,
        functionName: 'mint',
        args: [account.address, cost - balance + 1_000000n],
      })
    }
    console.log('Approving the ETH registrar')
    await send({
      address: sepoliaEns.mockUsdc,
      abi: erc20Abi,
      functionName: 'approve',
      args: [sepoliaEns.ethRegistrar, cost],
    })
    console.log(`Registering ${label}.eth`)
    await send({
      address: sepoliaEns.ethRegistrar,
      abi: registrarAbi,
      functionName: 'register',
      args: [label, account.address, secret, zero, resolverAddress, durationSeconds, sepoliaEns.mockUsdc, zeroHash],
    })
    if (existsSync(pendingPath)) unlinkSync(pendingPath)
  }

  async function ensureRegistry(name: string, parentRegistry: Address, id: bigint): Promise<Address> {
    let current: Address = zero
    try {
      current = await publicClient.readContract({
        address: parentRegistry,
        abi: registryAbi,
        functionName: 'getSubregistry',
        args: [id],
      })
    } catch {
      current = zero
    }
    if (current !== zero) {
      console.log(`Subregistry for ${name}: ${current}`)
      return current
    }
    const salt = BigInt(keccak256(encodeAbiParameters(
      [{ type: 'bytes32' }, { type: 'bytes32' }, { type: 'uint256' }],
      [keccak256(stringToHex('UserRegistry')), namehash(normalize(name)), 0n],
    )))
    const predicted = predictProxy(sepoliaEns.verifiableFactory, proxyLogic, account.address, salt)
    const code = await publicClient.getBytecode({ address: predicted })
    if (!code) {
      console.log(`Deploying subregistry for ${name}`)
      const initData = encodeFunctionData({
        abi: registryInitAbi,
        functionName: 'initialize',
        args: [[{ account: account.address, roleBitmap: allRoles }]],
      })
      await send({
        address: sepoliaEns.verifiableFactory,
        abi: factoryAbi,
        functionName: 'deployProxy',
        args: [sepoliaEns.userRegistryImpl, salt, initData],
      })
    }
    console.log(`Pointing ${name} at ${predicted}`)
    await send({
      address: parentRegistry,
      abi: registryAbi,
      functionName: 'setSubregistry',
      args: [id, predicted],
    })
    return predicted
  }

  async function ensureSubname(
    registry: Address,
    label: string,
    owner: Address,
    resolverAddress: Address,
    nameExpiry: bigint,
  ) {
    let current: Address = zero
    try {
      current = await publicClient.readContract({
        address: registry,
        abi: registryAbi,
        functionName: 'ownerOf',
        args: [labelId(label)],
      })
    } catch {
      current = zero
    }
    if (current !== zero) {
      console.log(`${label} already registered, owner ${current}`)
      return
    }
    console.log(`Registering ${label}`)
    await send({
      address: registry,
      abi: registryAbi,
      functionName: 'register',
      args: [label, owner, zero, resolverAddress, subnameRoles, nameExpiry],
    })
  }

  async function publishAgent(
    name: string,
    spec: AgentSpec,
    owner: Address,
    householdName: string,
    resolvedAddress: Address,
    checkoutAddress: Address,
  ) {
    const dns = dnsName(name)
    const calls = [
      encodeFunctionData({
        abi: resolverAbi,
        functionName: 'setAddress',
        args: [dns, 60n, resolvedAddress],
      }),
      encodeFunctionData({
        abi: resolverAbi,
        functionName: 'setText',
        args: [dns, 'agent-context', agentContext(spec, owner, householdName, checkoutAddress)],
      }),
    ]
    const appUrl = process.env.APP_URL
    if (appUrl) {
      calls.push(encodeFunctionData({
        abi: resolverAbi,
        functionName: 'setText',
        args: [dns, 'agent-endpoint[web]', appUrl],
      }))
    }
    console.log(`Publishing ENSIP-26 records for ${name}`)
    await send({
      address: resolver,
      abi: resolverAbi,
      functionName: 'multicall',
      args: [calls],
    })
  }

  async function publishMerchant(name: string, payout: Address, preference: Hex) {
    const dns = dnsName(name)
    console.log(`Publishing ENSIP-31 payment preference for ${name}`)
    await send({
      address: resolver,
      abi: resolverAbi,
      functionName: 'multicall',
      args: [[
        encodeFunctionData({
          abi: resolverAbi,
          functionName: 'setAddress',
          args: [dns, 60n, payout],
        }),
        encodeFunctionData({
          abi: resolverAbi,
          functionName: 'setData',
          args: [dns, 'payment-preference', preference],
        }),
      ]],
    })
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
