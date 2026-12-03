# On-Chain Transactions

This file tracks all Sepolia transactions and deployed contract addresses for Open Tab.

**Chain:** Ethereum Sepolia (Chain ID: 11155111)  
**Explorer:** https://sepolia.etherscan.io/

## Deployed Contracts

| Contract | Address | Deployment Tx | Notes |
|----------|---------|---------------|-------|
| OpenTabPolicy | TBD | TBD | Spending rules and caps |
| OpenTabCredit | TBD | TBD | Lending pool |
| OpenTabInsurance | TBD | TBD | Flash insurance reserve |
| OpenTabCheckout | TBD | TBD | Payment processor |

## Family Account

| Component | Address | Link | Notes |
|-----------|---------|------|-------|
| BasicAccount (Bloxchain) | TBD | TBD | Governed family account |
| Owner Wallet | TBD | TBD | Ze's owner EOA |
| Recovery Wallet | TBD | TBD | Separate recovery address |
| Broadcaster Wallet | TBD | TBD | Meta-tx broadcaster |
| Agent Signer | TBD | TBD | FAMILY_AGENT role |

## ENS Names

| Name | Owner | Address | Resolver | Notes |
|------|-------|---------|----------|-------|
| opentab.eth | TBD | TBD | TBD | Parent name |
| lacocina.opentab.eth | TBD | TBD | TBD | Restaurant merchant |
| diapers.opentab.eth | TBD | TBD | TBD | Diaper shop merchant |
| agent.opentab.eth | TBD | TBD | TBD | Family agent identity |

## Key Transactions

### Demo Transactions (Required for Prizes)

| Description | Tx Hash | Link | Status | Notes |
|-------------|---------|------|--------|-------|
| ✅ Allowed Payment | TBD | TBD | Pending | Payment to allowed merchant |
| ❌ Rejected Payment | TBD | TBD | Pending | Payment to unknown merchant (must revert) |

### Test Transactions

| Description | Tx Hash | Link | Notes |
|-------------|---------|------|-------|
| MockUSDC Mint | TBD | TBD | For ENS registration |
| Circle USDC from Faucet | TBD | TBD | For shop payments |
| ENS Parent Registration | TBD | TBD | opentab.eth |
| Subname Registration | TBD | TBD | Merchant subnames |

## Token Addresses (Official Sepolia)

| Token | Address | Decimals | Usage |
|-------|---------|----------|-------|
| Circle USDC | `0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238` | 6 | Shop payments |
| ENS MockUSDC | `0x240b0316df57887dbbe58b586508b19e633a14aa` | 6 | ENS registration fee |
| MockDAI | `0xf6fac8a58a0be13b9197f27c41b73162fe32572b` | 18 | Backup option |

## Bloxchain Official Addresses (Sepolia)

| Contract | Address | Purpose |
|----------|---------|---------|
| BasicFactory | `0xd0B7fb73518a6F02A06213c909EcB9F410C48Da8` | Mint BasicAccount |
| BasicAccount Template | `0xcd82b509a099b69e612ebc8c20bbe9f900b17402` | Implementation |
| EngineBlox | `0x3500b5a7b73d691b32cec7bb7346dc16e78808a3` | Library |

---

**Last Updated:** Dec 3, 2026
