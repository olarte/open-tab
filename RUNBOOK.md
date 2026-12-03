# Open Tab runbook

For Ze's bot. Do not commit private keys. Do not print the key. Commands below send transactions only when the bot adds `--broadcast`.

Chain: Ethereum Sepolia (11155111). USDC: `0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238`.

## Environment

Put these in the shell. `PRIVATE_KEY` is the deployer, and for `ConfigureAgents` it must be the household owner. For the demo those can be the same key.

```bash
export SEPOLIA_RPC_URL=https://sepolia.infura.io/v3/YOUR_KEY
export RPC_URL="$SEPOLIA_RPC_URL"
export PRIVATE_KEY=0xYOUR_KEY
export ETHERSCAN_API_KEY=YOUR_KEY

export HOUSEHOLD_ACCOUNT=0xBASIC_ACCOUNT
export HOUSEHOLD_OWNER=0xOWNER_EOA
export BILLY_ADDRESS=0xBILLY
export DIAPER_AGENT_ADDRESS=0xDIAPERS
export DINNER_AGENT_ADDRESS=0xDINNER
export MERCHANT_LACOCINA_ADDRESS=0xLACOCINA
export MERCHANT_DIAPERS_ADDRESS=0xDIAPER_SHOP
export CHECKOUT_ADDRESS=   # filled after step 1
export POLICY_ADDRESS=     # filled after step 1
```

Optional: `PROTOCOL_TREASURY`, `AGENT_WALLET` (default to the deployer), `LOAN_DURATION_SECONDS` (default 7 days, minimum 60), `APP_URL` (published as `agent-endpoint[web]`).

## 1. Deploy v3

```bash
cd contracts
forge install
forge script script/DeployV3.s.sol:DeployV3 \
  --rpc-url "$SEPOLIA_RPC_URL" \
  --broadcast \
  --verify
```

The script deploys Policy, Insurance, Credit, and Checkout. Credit can pay insurance claims. The deployer stays the insurance admin (reserve and premium rate). If `HOUSEHOLD_ACCOUNT` and `HOUSEHOLD_OWNER` are set, it registers the household. `HOUSEHOLD` still works when `HOUSEHOLD_ACCOUNT` is unset.

Copy the four addresses into `DEPLOYMENTS.md` and into:

```bash
export POLICY_ADDRESS=0x...
export CHECKOUT_ADDRESS=0x...
```

Also set `app/.env`:

```bash
NEXT_PUBLIC_POLICY_ADDRESS=
NEXT_PUBLIC_CREDIT_ADDRESS=
NEXT_PUBLIC_INSURANCE_ADDRESS=
NEXT_PUBLIC_CHECKOUT_ADDRESS=
NEXT_PUBLIC_BASIC_ACCOUNT_ADDRESS=
NEXT_PUBLIC_SEPOLIA_RPC_URL=
```

## 2. Create the demo agents

The private key must be `HOUSEHOLD_OWNER`.

```bash
cd contracts
forge script script/ConfigureAgents.s.sol:ConfigureAgents \
  --rpc-url "$SEPOLIA_RPC_URL" \
  --broadcast
```

This creates Billy, the diaper agent, and the dinner agent when their address variables are set. The same owner key allowlists and registers the merchants. Names must be unique.

```bash
cast send "$POLICY_ADDRESS" "setMerchantAllowed(address,bool)" "$MERCHANT_LACOCINA_ADDRESS" true \
  --rpc-url "$SEPOLIA_RPC_URL" --private-key "$PRIVATE_KEY"
cast send "$POLICY_ADDRESS" "setMerchantAllowed(address,bool)" "$MERCHANT_DIAPERS_ADDRESS" true \
  --rpc-url "$SEPOLIA_RPC_URL" --private-key "$PRIVATE_KEY"
cast send "$CHECKOUT_ADDRESS" "registerMerchant(string,address)" "lacocina.opentab.eth" "$MERCHANT_LACOCINA_ADDRESS" \
  --rpc-url "$SEPOLIA_RPC_URL" --private-key "$PRIVATE_KEY"
cast send "$CHECKOUT_ADDRESS" "registerMerchant(string,address)" "diapershop.opentab.eth" "$MERCHANT_DIAPERS_ADDRESS" \
  --rpc-url "$SEPOLIA_RPC_URL" --private-key "$PRIVATE_KEY"
```

Fund the pools from a wallet that holds Sepolia USDC. Amounts are 6-decimal units ($400 and $100).

```bash
export USDC_ADDRESS=0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238
export CREDIT_ADDRESS=0x...
export INSURANCE_ADDRESS=0x...
cast send "$USDC_ADDRESS" "approve(address,uint256)" "$CREDIT_ADDRESS" 400000000 \
  --rpc-url "$SEPOLIA_RPC_URL" --private-key "$PRIVATE_KEY"
cast send "$CREDIT_ADDRESS" "fundPool(uint256)" 400000000 \
  --rpc-url "$SEPOLIA_RPC_URL" --private-key "$PRIVATE_KEY"
cast send "$USDC_ADDRESS" "approve(address,uint256)" "$INSURANCE_ADDRESS" 100000000 \
  --rpc-url "$SEPOLIA_RPC_URL" --private-key "$PRIVATE_KEY"
cast send "$INSURANCE_ADDRESS" "fundReserve(uint256)" 100000000 \
  --rpc-url "$SEPOLIA_RPC_URL" --private-key "$PRIVATE_KEY"
```

The family BasicAccount must approve the new Checkout and Credit contracts to spend its USDC. Do that from the governed account, the same way v2 was approved. Do not transfer insurance ownership to Credit.

To demo a default in about a minute, set `CREDIT_ADDRESS` from the deploy output, then before the loan:

```bash
cast send "$CREDIT_ADDRESS" "setLoanDuration(uint256)" 60 \
  --rpc-url "$SEPOLIA_RPC_URL" \
  --private-key "$PRIVATE_KEY"
```

Set it back to 604800 (7 days) when the demo is over. The owner key is the credit admin.

## 3. Register ENS names

From a clean shell this prints the plan and does not send anything:

```bash
cd scripts
npm install
node --experimental-strip-types ens/register.ts
```

Then send:

```bash
node --experimental-strip-types ens/register.ts --broadcast
```

Names:

- `opentab.eth`
- `ze.opentab.eth` resolves to `HOUSEHOLD_ACCOUNT`. Its `agent-context` describes Billy.
- `billy.ze.opentab.eth`, `diapers.ze.opentab.eth`, `dinner.ze.opentab.eth`
- `lacocina.opentab.eth`, `diapershop.opentab.eth` with an ENSIP-31 `payment-preference` for USDC on Sepolia

The parent registration commits, waits for the registrar's minimum commitment age (60 seconds on the current contract), then registers. If it stops after the commit, run the same command again. The secret is kept in `scripts/ens/.commitment.json` until registration finishes. That file is gitignored.

Agent records are ENSIP-26 `agent-context` JSON: `owner`, `household`, `purpose`, `limits` (monthly budget and credit cap), and `checkout`. The script checks its ERC-7930 encoder against the published ENSIP-31 examples before it sends.

## 4. Record afterwards

In `DEPLOYMENTS.md`:

- The four v3 contract addresses and their deployment transactions
- The BasicAccount, if it changed
- Each ENS name, its resolver, and the address it resolves to
- One allowed payment transaction
- One rejected execution. If the outer Bloxchain transaction succeeds, the inner `TransactionEvent` status is what matters. The family activity page labels FAILED and REJECTED as rejected.
- The loan, the insurance premium, and a repayment or a short-term default

Do not commit `PRIVATE_KEY`, `scripts/ens/.commitment.json`, or `contracts/broadcast` cache if it contains the key. `broadcast/` is gitignored.
