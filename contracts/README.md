# Open Tab Contracts

Solidity smart contracts for Open Tab, built with Foundry.

## Contracts

### Core Contracts

- **OpenTabPolicy.sol** - Family spending rules, caps, and merchant allowlists
- **OpenTabCredit.sol** - Short-term lending pool for family credit
- **OpenTabInsurance.sol** - Flash micro-insurance reserve for loan defaults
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

## Security Notes

⚠️ **Testnet Prototype Only**

- These contracts are for hackathon demonstration purposes
- Not audited or suitable for production use
- Do not use with real funds or on mainnet
- Flash insurance is a simplified proof-of-concept, not a regulated insurance product

## License

MIT
