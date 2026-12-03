# Open Tab Deployments

## Version 1 (v1) - Initial Deployment

**Network:** Ethereum Sepolia (Chain ID: 11155111)  
**Deployed:** December 3, 2026  
**Status:** ⚠️ Bugs found, v2 in progress

### Contract Addresses

| Contract | Address | Etherscan |
|----------|---------|-----------|
| OpenTabPolicy | `0x0291151604915f72c87d33836FB393C0714F438b` | [View](https://sepolia.etherscan.io/address/0x0291151604915f72c87d33836FB393C0714F438b) |
| OpenTabInsurance | `0xDc56E33Cd138e53667aBc40243aEE991625496ab` | [View](https://sepolia.etherscan.io/address/0xDc56E33Cd138e53667aBc40243aEE991625496ab) |
| OpenTabCredit | `0xA1D5fE1E853EdE78356C1Ba56736fE72186be732` | [View](https://sepolia.etherscan.io/address/0xA1D5fE1E853EdE78356C1Ba56736fE72186be732) |
| OpenTabCheckout | `0x8abbd1d823fdd069281951db3E14828FBF2E5587` | [View](https://sepolia.etherscan.io/address/0x8abbd1d823fdd069281951db3E14828FBF2E5587) |

### Bloxchain BasicAccount

| Component | Address | Link |
|-----------|---------|------|
| BasicAccount | `0x99454470b56B3d17eC5386cd0eD71822e516C584` | [View](https://sepolia.etherscan.io/address/0x99454470b56B3d17eC5386cd0eD71822e516C584) |
| Factory | `0xd0B7fb73518a6F02A06213c909EcB9F410C48Da8` | [View](https://sepolia.etherscan.io/address/0xd0B7fb73518a6F02A06213c909EcB9F410C48Da8) |
| Owner | `0x96eE81eE8e9d5760c903F0D0448365943d5509ad` | Deployer wallet |
| Mint Tx | `0xfdf1d5b6670411830a1ee04a0acf191c54966f100f548f367aa8922460a1cac8` | [View](https://sepolia.etherscan.io/tx/0xfdf1d5b6670411830a1ee04a0acf191c54966f100f548f367aa8922460a1cac8) |

**Configuration:**
- Time lock: 1 day
- Roles/Whitelists: Not configured yet
- Gas used: ~100M (Glamsterdam gas rules on Sepolia)

### Test Transactions

#### ✅ Successful Transactions

| Description | Tx Hash | Link |
|-------------|---------|------|
| Allowed $5 credit payment | `0xfd5ca090919a8620effa5c0f1f1836e17eb2681ba3e7369054c0348c87a766fb` | [View](https://sepolia.etherscan.io/tx/0xfd5ca090919a8620effa5c0f1f1836e17eb2681ba3e7369054c0348c87a766fb) |
| Insurance premium collection | `0x75f30325f063689d41f1c9be7b70ed5358a95de0207fe7ff55cb609654e00df5` | [View](https://sepolia.etherscan.io/tx/0x75f30325f063689d41f1c9be7b70ed5358a95de0207fe7ff55cb609654e00df5) |
| Loan repayment | `0xbfae82833897dbfaae369ec7ee06c40a2a4072d44a4a6c6742b4f670d22bdc0b` | [View](https://sepolia.etherscan.io/tx/0xbfae82833897dbfaae369ec7ee06c40a2a4072d44a4a6c6742b4f670d22bdc0b) |

#### ❌ Rejected Transactions (Prize Requirements)

| Description | Tx Hash | Link |
|-------------|---------|------|
| Non-allowlisted merchant | `0xc6c656ce919297289f7c8288b39eb8f6f73c51a3e42d84b49ed158b332e20e97` | [View](https://sepolia.etherscan.io/tx/0xc6c656ce919297289f7c8288b39eb8f6f73c51a3e42d84b49ed158b332e20e97) |
| Over monthly cap | `0xf285a7a02a3bf98df696eb53610986fc8442ff28f1e2492206b7b23b111ccc7c` | [View](https://sepolia.etherscan.io/tx/0xf285a7a02a3bf98df696eb53610986fc8442ff28f1e2492206b7b23b111ccc7c) |

### Configuration Notes

- Credit contract is the owner of Insurance contract
- No merchant allowlist configured yet
- No FAMILY_AGENT role set up yet

### Bugs Found in v1

1. ❌ `Checkout.pay` has no caller restriction - anyone can charge any family
2. ❌ `Credit.draw` has no caller restriction - anyone can open loans for any family
3. ❌ `Policy.recordSpend` is callable by anyone
4. ❌ Fee accounting double-counts: family pays amount+fee, merchant receives amount-fee, 0.1 USDC stuck in Checkout
5. ❌ Insurance premium collection requires separate `collectPremium` call

**Status:** Bugs fixed in v2, pending deployment

---

## Version 2 (v2) - Bug Fixes

**Network:** Ethereum Sepolia (Chain ID: 11155111)  
**Deployed:** December 3, 2026  
**Status:** ✅ Deployed and Tested

### Contract Addresses

| Contract | Address | Etherscan |
|----------|---------|-----------|
| OpenTabPolicy | `0x2B39E3B42B56076f733A37B693F286dE8F701F7e` | [View](https://sepolia.etherscan.io/address/0x2B39E3B42B56076f733A37B693F286dE8F701F7e) |
| OpenTabInsurance | `0xa27c5a9A778790216Dc18634187250ff5a61950f` | [View](https://sepolia.etherscan.io/address/0xa27c5a9A778790216Dc18634187250ff5a61950f) |
| OpenTabCredit | `0x6319132fd364F49262d05fa67cb0B3254921f9Af` | [View](https://sepolia.etherscan.io/address/0x6319132fd364F49262d05fa67cb0B3254921f9Af) |
| OpenTabCheckout | `0x90006Fb7218a883944D87aA3464478AC34379e1F` | [View](https://sepolia.etherscan.io/address/0x90006Fb7218a883944D87aA3464478AC34379e1F) |

### Bloxchain BasicAccount Configuration

| Component | Address | Link | Notes |
|-----------|---------|------|-------|
| BasicAccount | `0x99454470b56B3d17eC5386cd0eD71822e516C584` | [View](https://sepolia.etherscan.io/address/0x99454470b56B3d17eC5386cd0eD71822e516C584) | Same as v1 |
| Billy Agent | `0xE9e2...dDb7` | - | FAMILY_AGENT role |

**Configuration:**
- SDK: @bloxchain/sdk 2.0.2
- Functions registered: `pay`, `approve` (USDC)
- Whitelisted: Checkout, USDC
- Configured via signed meta-transactions

### Test Transactions

#### ✅ Successful Transactions

| Description | Tx Hash | Link |
|-------------|---------|------|
| Allowed payment ($1 credit, Billy-signed) | `0x07c3a92421f1d24520214f439bc5b4d7aa7964c0f0e0ab5a8d5f76c9012e5366` | [View](https://sepolia.etherscan.io/tx/0x07c3a92421f1d24520214f439bc5b4d7aa7964c0f0e0ab5a8d5f76c9012e5366) |
| Owner payment | `0xccc02a360dab105918b244851b4858451bf8e1c509153da2a3c58cbf231798de` | [View](https://sepolia.etherscan.io/tx/0xccc02a360dab105918b244851b4858451bf8e1c509153da2a3c58cbf231798de) |
| Family payment | `0x196d728a41f54c9f2a8422acd57d009adc1d4d313b587c0fdc398daf43eecbde` | [View](https://sepolia.etherscan.io/tx/0x196d728a41f54c9f2a8422acd57d009adc1d4d313b587c0fdc398daf43eecbde) |
| Loan repayment | `0xa415ad007b35eda4872599fb877bd560be731dced2c20c6a0c23e1991f2dd7aa` | [View](https://sepolia.etherscan.io/tx/0xa415ad007b35eda4872599fb877bd560be731dced2c20c6a0c23e1991f2dd7aa) |

#### ❌ Rejected Transactions (Prize Requirements)

| Description | Tx Hash | Link | Rejection Type |
|-------------|---------|------|----------------|
| Bloxchain rejected (TargetNotWhitelisted) | `0xc3df509c91458dd0ac5a8c28fd54dc79c9db80d461b1b42ec494c6dea8482eba` | [View](https://sepolia.etherscan.io/tx/0xc3df509c91458dd0ac5a8c28fd54dc79c9db80d461b1b42ec494c6dea8482eba) | Bloxchain guard |
| Open Tab rejected (inner call) | `0x5babf6fdd6e442be1a2425538f71f4ca0ef6673d6a2b9784d13dc618b26622c0` | [View](https://sepolia.etherscan.io/tx/0x5babf6fdd6e442be1a2425538f71f4ca0ef6673d6a2b9784d13dc618b26622c0) | Policy check (outer tx succeeds) |
| v2 reject | `0x6e2081f5...` | - | Various policy violations |
| v2 reject | `0x5c1beb6e...` | - | Various policy violations |
| v2 reject | `0xdca18fab...` | - | Various policy violations |
| v2 reject | `0x8e516a9c...` | - | Various policy violations |
| v2 reject | `0xba9be2c8...` | - | Various policy violations |

**Note:** Inner-call failures show as successful outer transactions. UI must read events/status to detect rejection.

### Fixes Applied in v2

1. ✅ Restrict `Checkout.pay` to authorized callers
2. ✅ Restrict `Credit.draw` to Checkout only
3. ✅ Restrict `Policy.recordSpend` to Checkout only
4. ✅ Fix fee accounting to prevent stuck funds
5. ✅ Auto-collect insurance premium in `Credit.draw`
6. ✅ Add `markDefault` and insurance payout tests

---

## Version 3 (v3) - Additional Fixes

**Status:** Code complete. Ze's bot deploys it. See [RUNBOOK.md](./RUNBOOK.md).

### Fixes in this version

1. ✅ Non-credit pay pulls USDC from the family (`e4b4233`)
2. ✅ Owner approvals are bound to family, merchant, amount, and expiry (`2667d67`)
3. ✅ Insurance admin (the deployer) controls the reserve and the premium rate. Credit is only the payout caller.
4. ✅ Partial insurance payouts are added to the Credit pool
5. ✅ Tiny payments keep rounding dust with the merchant and do not revert
6. ✅ Merchant registration is owner-only (or an onboarding role) and names are unique
7. ✅ Loan term defaults to 7 days and can be set down to 60 seconds, or set per loan

### Not deployed yet

Run `contracts/script/DeployV3.s.sol`, then `ConfigureAgents.s.sol`, then `scripts/ens/register.ts --broadcast`. Paste the resulting addresses and transaction hashes here. Do not transfer insurance ownership to Credit.

| Contract | Address | Deployment tx |
|----------|---------|---------------|
| OpenTabPolicy | | |
| OpenTabInsurance | | |
| OpenTabCredit | | |
| OpenTabCheckout | | |

ENS names to record after registration: `opentab.eth`, `ze.opentab.eth`, `billy.ze.opentab.eth`, `diapers.ze.opentab.eth`, `dinner.ze.opentab.eth`, `lacocina.opentab.eth`, `diapershop.opentab.eth`.
