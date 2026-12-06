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

AgentCover replaces the reserve for a tab opened in an agent's name. `OpenTabInsurance` stays deployed for every other draw. The live v3 Credit has no `setAgentCover`. v4 Credit does: `setAgentCover` is `onlyOwner` and can be called again, so a new pool is `script/RedeployAgentCover.s.sol`. The zero address is rejected, so the pointer cannot be cleared. Checkout reads `credit.agentCover()` and does not keep its own copy.

The score starts at the number the app writes, from 0 to 1000. History then moves it.

- Each payment adds 1, up to 100. Each $100 of payment volume adds 1, up to 100.
- A loan repaid by its due date adds 20, up to 200. A late repayment subtracts 15, up to 150. A default subtracts 200, up to 600.
- Funding is not repayment. Each month a reporter records how much the household deposited into the agent's wallet. The month is on time when that sum reaches the monthly budget. Full funding adds 100. No funding subtracts 100. Each on-time month also adds 10, up to 50. An agent with no reported month is unchanged.
- Each $10 of collateral adds 1, up to 150. Only this deposited collateral can be seized.
- AUM adds 1 per $5, up to 150. If AUM is at least the credit limit, add 50 more. AUM is the agent wallet's USDC, the linked household wallet's USDC, RoundUpVault savings, and stock holdings. Stocks use a 30-minute Uniswap TWAP, or the spot price when that window does not exist yet. One stock counts for at most the credit limit. Wallet balances and vault holdings are not slashed.

A score of 800 or more pays 25 bps. 600 pays 50. 400 pays 100. 250 pays 200. Below 250, `cover` reverts. The most the pool will cover is `credit limit * score / 1000`.

Only a registered household can deposit. The attester calls `setHousehold(account, true)`. `setAgentAccounts` also registers that household. The account is the BasicAccount, and that account calls `deposit(assets)` itself, so the payer and the share receiver are the same address. `deposit(assets, receiver)` pulls USDC from the caller and mints to another household; both must be registered. The first deposit mints one share per token. Later deposits mint `assets * totalShares / totalAssets`. Premiums raise `totalAssets`, so each share is worth more. `withdraw` pays that value from liquidity that is not backing an open loan, and it stays open after the household is removed from the registry. An outsider's deposit reverts with `NotHousehold`.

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
| RoundUpVault | USDC, policy, SwapRouter02, QuoterV2, keeper |
| MockTokenizedStock | name, symbol, 18, whole supply (oAAPL, oNVDA, oTSLA, oSPY) |

After construction the script sets Credit as the lender, Checkout and the deployer as reporters, and points Credit at AgentCover. It also points Checkout at RoundUpVault. When `HOUSEHOLD_ACCOUNT` is set, that account is registered as a pool peer. Optional variables are `PROTOCOL_TREASURY`, `AGENT_WALLET`, `LOAN_DURATION_SECONDS`, `HOUSEHOLD_ACCOUNT`, `HOUSEHOLD_OWNER`, `LUCHO_ADDRESS`, `LUCHO_CREDIT_LIMIT`, `LUCHO_MONTHLY_BUDGET`, `LUCHO_INITIAL_SCORE`, `ROUNDUP_KEEPER`, and `STOCK_SUPPLY`. This broadcast spends gas only. A registered household calls `deposit` before any agent tab.

To replace the pool on the Credit that is already deployed, without redeploying Credit or Checkout:

```bash
cd contracts
CREDIT_ADDRESS=0x682Be6fF9f526A48C844d8a36a60e405195A70af \
CHECKOUT_ADDRESS=0x539126BE40ecb7178A229594957fE31bd112964E \
HOUSEHOLD_ACCOUNT=<casaolarte BasicAccount> \
LUCHO_ADDRESS=0xe2e75fF834e4a93A50452e4fa6531fe050aB73Eb \
LUCHO_CREDIT_LIMIT=<usdc units> \
LUCHO_MONTHLY_BUDGET=<usdc units> \
ROUNDUP_VAULT_ADDRESS=<vault> \
forge script script/RedeployAgentCover.s.sol:RedeployAgentCover \
  --rpc-url "$SEPOLIA_RPC_URL" \
  --broadcast \
  --verify
```

`PRIVATE_KEY` must be the Credit owner `0x96eE81eE8e9d5760c903F0D0448365943d5509ad`. The script does not print it. Shares already in the old pool stay there. Set `NEXT_PUBLIC_AGENT_COVER_ADDRESS` to the new address the script logs. `LUCHO_*` and `ROUNDUP_VAULT_ADDRESS` are optional; without them the script still registers `HOUSEHOLD_ACCOUNT` when that variable is set.

## Round-up and mock stocks

`MockTokenizedStock` is labelled TESTNET MOCK. It is not a share of Apple, Nvidia, Tesla, or the S&P 500, and it cannot be redeemed.

When a household opts in, an agent payment rounds up to the next multiple of `unit` (1 USDC by default). The difference, capped by `maxChange`, is pulled from the household's own USDC into `RoundUpVault`. The household must approve Checkout for that change. It is not added to the loan and it is not reported to AgentCover. Credit still refuses a loan under $1, so a credited tab has to clear that floor before the spare change is saved. `payAsAgent` is unchanged. `payAsAgentWithItem` adds the item description. Every payment log now carries an indexed `bytes32` category and a description string. A category looks like `bytes32("diapers")`.

The household owner sets token weights in bps that sum to 10000. A keeper calls `dca(household, slippageBps)`. The vault asks QuoterV2 for the expected output and reverts if the swap would return less than `quote * (10000 - slippageBps) / 10000`. Slippage cannot be set above 50%. Stock tokens stay in the vault until the household withdraws them.

The second script creates the Uniswap v3 pools. It needs the four stock addresses from the first script, about 6 USDC, and gas. It does not spend ETH as liquidity.

```bash
cd contracts
forge script script/DeployStockPools.s.sol:DeployStockPools \
  --rpc-url "$SEPOLIA_RPC_URL" \
  --broadcast
```

Required there: `PRIVATE_KEY`, `STOCK_AAPL`, `STOCK_NVDA`, `STOCK_TSLA`, `STOCK_SPY`. Optional: `USDC_PER_POOL` (default 1.5 USDC, hard-capped at 2), `POOL_FEE` (default 3000), `PRICE_AAPL`, `PRICE_NVDA`, `PRICE_TSLA`, `PRICE_SPY`. Default prices are the Dec 4, 2026 prints rounded to the dollar: 346, 139, 411, and 730.

Sepolia Uniswap addresses are the Sepolia column of the [Uniswap v3 Ethereum deployments](https://developers.uniswap.org/docs/protocols/v3/deployments/v3-ethereum-deployments):

| Contract | Address |
|---|---|
| UniswapV3Factory | `0x0227628f3F023bb0B980b67D528571c95c6DaC1c` |
| NonfungiblePositionManager | `0x1238536071E1c677A632429e3655c799b22cDA52` |
| SwapRouter02 | `0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E` |
| QuoterV2 | `0xEd1f6473345F45b75F8179591dd5bA1888cf2FB3` |

The typed client for the new calls is `app/lib/portfolio.ts`.

## Security Notes

⚠️ **Testnet Prototype Only**

- These contracts are for hackathon demonstration purposes
- Not audited or suitable for production use
- Do not use with real funds or on mainnet
- Flash insurance is a simplified proof-of-concept, not a regulated insurance product

## License

MIT
