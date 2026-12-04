# Open Tab Contracts

Solidity smart contracts for Open Tab, built with Foundry.

## Contracts

### Core Contracts

- **OpenTabPolicy.sol** - Family spending rules, caps, and merchant allowlists
- **OpenTabCredit.sol** - Short-term lending pool for family credit
- **OpenTabInsurance.sol** - Legacy flash reserve. Kept so a tab without an agent still works.
- **AgentCover.sol** - Peer insurance pool for an agent tab
- **OpenTabCheckout.sol** - Payment processor with merchant registry and fee splits

## Architecture

```
Family Account (Bloxchain)
    ↓
OpenTabCheckout ← Enforces → OpenTabPolicy
    ↓                           ↓
    ├─→ Merchant              Monthly caps
    ├─→ Protocol Treasury     Review thresholds
    ├─→ Agent Wallet          Merchant allowlist
    └─→ OpenTabCredit
            ↓
        OpenTabInsurance
```

## Setup

1. Install Foundry:
```bash
curl -L https://foundry.paradigm.xyz | bash
foundryup
```

2. Install dependencies:
```bash
forge install
```

3. Copy environment file:
```bash
cp .env.example .env
# Edit .env with your values
```

## Testing

Run all tests:
```bash
forge test
```

Run with verbosity:
```bash
forge test -vvv
```

Run specific test:
```bash
forge test --match-test test_DirectPaymentAllowed
```

## Deployment

### Deploy to Sepolia

```bash
source .env
forge script script/Deploy.s.sol:Deploy \
    --rpc-url $SEPOLIA_RPC_URL \
    --broadcast \
    --verify
```

### Verify Contracts (if auto-verify fails)

```bash
forge verify-contract <CONTRACT_ADDRESS> <CONTRACT_NAME> \
    --chain sepolia \
    --etherscan-api-key $ETHERSCAN_API_KEY
```

## Configuration

### Policy Defaults

- Monthly Cap: $200 (200_000000 USDC)
- Review Threshold: $60 (60_000000 USDC)
- Credit Limit: $40 (40_000000 USDC)

### Fee Structure

- Total Interchange: 2.0% (200 bps)
  - Protocol Fee: 1.0% (100 bps)
  - Merchant Bonus: 0.7% (70 bps)
  - Agent Bonus: 0.3% (30 bps)

### Insurance

- Premium Rate: 0.5% (50 bps) of loan principal
- Grace Period: 7 days

## Sepolia Addresses

### Official Tokens

- Circle USDC: `0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238`
- ENS MockUSDC: `0x240b0316df57887dbbe58b586508b19e633a14aa`

### Bloxchain (Official Deployment)

- BasicFactory: `0xd0B7fb73518a6F02A06213c909EcB9F410C48Da8`
- BasicAccount Template: `0xcd82b509a099b69e612ebc8c20bbe9f900b17402`

## AgentCover

AgentCover replaces the reserve for a tab opened in an agent's name. `OpenTabInsurance` stays deployed for every other draw. The live v3 Credit has no `setAgentCover`, so the new path needs the fresh stack from `script/DeployAgentCover.s.sol`.

The score starts at the number the app writes, from 0 to 1000. History then moves it.

- Each payment adds 1, up to 100. Each $100 of payment volume adds 1, up to 100.
- A loan repaid by its due date adds 20, up to 200. A late repayment subtracts 15, up to 150. A default subtracts 200, up to 600.
- Funding is not repayment. Each month a reporter records how much the household deposited into the agent's wallet. The month is on time when that sum reaches the monthly budget. Full funding adds 100. No funding subtracts 100. Each on-time month also adds 10, up to 50. An agent with no reported month is unchanged.
- Each $10 of collateral adds 1, up to 150.

A score of 800 or more pays 25 bps. 600 pays 50. 400 pays 100. 250 pays 200. Below 250, `cover` reverts. The most the pool will cover is `credit limit * score / 1000`.

`deposit` pulls USDC and mints shares. The first deposit mints one share per token. Later deposits mint `assets * totalShares / totalAssets`. Premiums raise `totalAssets`, so each share is worth more. `withdraw` pays that value from liquidity that is not backing an open loan.

Credit calls `quote` and then `cover`. The premium moves from Credit into the pool. Repayment calls `releaseCoverage`. A default sends the handler's collateral to the lender first, then pays the rest from the pool.

```bash
cd contracts
forge script script/DeployAgentCover.s.sol:DeployAgentCover \
  --rpc-url "$SEPOLIA_RPC_URL" \
  --broadcast \
  --verify
```

`PRIVATE_KEY` stays in the environment. The script does not print it and does not move USDC.

| Contract | Constructor arguments |
|---|---|
| OpenTabPolicy | none |
| OpenTabInsurance | Circle USDC `0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238` |
| OpenTabCredit | USDC, insurance, policy |
| OpenTabCheckout | USDC, policy, treasury, agent wallet |
| AgentCover | USDC, attester (the deployer) |

After construction the script sets Credit as the lender, Checkout and the deployer as reporters, and points Credit at AgentCover. Optional variables are `PROTOCOL_TREASURY`, `AGENT_WALLET`, `LOAN_DURATION_SECONDS`, `HOUSEHOLD_ACCOUNT`, `HOUSEHOLD_OWNER`, `LUCHO_ADDRESS`, `LUCHO_CREDIT_LIMIT`, `LUCHO_MONTHLY_BUDGET`, and `LUCHO_INITIAL_SCORE`. Fund the pool with `deposit` before any agent tab. Then set `NEXT_PUBLIC_AGENT_COVER_ADDRESS` and the new contract addresses in the app.

## Security Notes

⚠️ **Testnet Prototype Only**

- These contracts are for hackathon demonstration purposes
- Not audited or suitable for production use
- Do not use with real funds or on mainnet
- Flash insurance is a simplified proof-of-concept, not a regulated insurance product

## License

MIT
