import type { Hex } from 'viem'

/**
 * Sepolia ENSv2 addresses from https://docs.ens.domains/learn/deployments/
 * (Sepolia ENSv2 table, read 3 Dec 2026). Each one can be overridden with an
 * environment variable if ENS ships a new deployment.
 */
function address(envName: string, fallback: Hex): Hex {
  const value = process.env[envName]
  return (value && value.startsWith('0x') ? value : fallback) as Hex
}

export const sepoliaEns = {
  ethRegistrar: address('ETH_REGISTRAR', '0xf633e7fc17e2bbe0d0965d18ec1821dcb754a3d3'),
  ethRegistry: address('ETH_REGISTRY', '0xd4ebcbbdf463c9c45784603db0ddd499bc44a8b4'),
  verifiableFactory: address('ENS_FACTORY', '0xda70306c98e97ece36f997a21368e53298572991'),
  userRegistryImpl: address('USER_REGISTRY_IMPL', '0x9bd8a88719068d09ecee662f36c0e3856708366a'),
  resolverImpl: address('RESOLVER_IMPL', '0x115eb53f0c60696633855f90b138178fb40b2b2c'),
  mockUsdc: address('MOCK_USDC', '0x240b0316df57887dbbe58b586508b19e633a14aa'),
}

export const circleUsdc = address('USDC_ADDRESS', '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238')

/** Roles the name owner receives. Matches ETHRegistrar.REGISTRATION_ROLE_BITMAP. */
export const subnameRoles =
  (1n << 20n) |
  ((1n << 20n) << 128n) |
  (1n << 24n) |
  ((1n << 24n) << 128n) |
  ((1n << 28n) << 128n)

/** Documented "all roles and their admin counterparts" bitmap for a new proxy. */
export const allRoles = 0x1111111111111111111111111111111111111111111111111111111111111111n
