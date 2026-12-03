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

**Status:** 🚧 In Progress

### Fixes Applied

1. ✅ Restrict `Checkout.pay` to authorized callers
2. ✅ Restrict `Credit.draw` to Checkout only
3. ✅ Restrict `Policy.recordSpend` to Checkout only
4. ✅ Fix fee accounting to prevent stuck funds
5. ✅ Auto-collect insurance premium in `Credit.draw`
6. ✅ Add `markDefault` and insurance payout tests

### Deployment

Pending Ze's bot execution of v2 deployment script.
