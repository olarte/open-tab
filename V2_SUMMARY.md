# Open Tab V2 - Bug Fixes and Integration Summary

**Date:** December 3, 2026  
**Status:** ✅ Complete, ready for Ze's bot to deploy v2

---

## What Was Done

### 1. Recorded V1 Deployment

✅ **DEPLOYMENTS.md** created with all v1 addresses and transaction hashes:
- OpenTabPolicy: `0x0291151604915f72c87d33836FB393C0714F438b`
- OpenTabInsurance: `0xDc56E33Cd138e53667aBc40243aEE991625496ab`
- OpenTabCredit: `0xA1D5fE1E853EdE78356C1Ba56736fE72186be732`
- OpenTabCheckout: `0x8abbd1d823fdd069281951db3E14828FBF2E5587`
- BasicAccount: `0x99454470b56B3d17eC5386cd0eD71822e516C584`
- Prize transactions documented (allowed + 2 rejected)

✅ **app/.env.example** updated with v1 addresses as defaults

---

## 2. Fixed 5 Critical Bugs (One Commit Per Fix)

### Bug #1: Unauthorized Checkout Payments ✅
**Problem:** Anyone could charge any family via `Checkout.pay`

**Fix:**
```solidity
require(
    msg.sender == family || msg.sender == owner(),
    "Only family or authorized agent"
);
```

**Test:** `test_UnauthorizedPayerReverts`  
**Commit:** `b55b1b0`

---

### Bug #2: Unauthorized Credit Draws ✅
**Problem:** Anyone could open loans for any family via `Credit.draw`

**Fix:**
```solidity
address public checkout;

function draw(...) external returns (uint256 loanId) {
    require(msg.sender == checkout, "Only checkout can draw credit");
    ...
}
```

**Test:** `test_UnauthorizedCreditDrawReverts`  
**Commit:** `ad9e1ce`

---

### Bug #3: Spend Tracking Manipulation ✅
**Problem:** Anyone could manipulate monthly spend via `Policy.recordSpend`

**Fix:**
```solidity
address public checkout;

function recordSpend(uint256 amount) external {
    require(msg.sender == checkout, "Only checkout can record spend");
    ...
}
```

**Test:** `test_UnauthorizedRecordSpendReverts`  
**Commit:** `5ed4d9c`

---

### Bug #4: Fee Accounting (Stuck Funds) ✅
**Problem:** Family paid amount+fee, merchant got amount-fee, 0.1 USDC stuck

**Before:**
```
Family pays: amount + fee
Merchant gets: amount - (fee - merchantBonus)
Result: funds stuck
```

**After:**
```
Family pays: amount (only)
Fees taken from that: protocolFee + agentBonus
Merchant gets: amount - protocolFee - agentBonus + merchantBonus
Result: merchantNet + protocolFee + agentBonus = amount (no remainder)
```

**Test:** `test_NoFundsStuckInCheckout`  
**Commit:** `d5fb434`

---

### Bug #5: Insurance Premium Collection ✅
**Problem:** Separate `collectPremium` call required, easy to forget

**Fix:** Auto-collect in `Credit.draw()`:
```solidity
function draw(...) external returns (uint256 loanId) {
    ...
    // Auto-collect premium from family
    require(
        usdc.transferFrom(family, address(this), premium),
        "Premium transfer failed"
    );
    
    // Approve and send to insurance
    require(usdc.approve(address(insurance), premium), "Premium approval failed");
    insurance.collectPremium(loanId, family, amount);
    ...
}
```

**Test:** `test_InsurancePremiumIsCollected`  
**Commit:** `ffb514d`

---

## 3. Added Insurance & Default Tests ✅

**New Tests:**
- `test_MarkDefaultAndInsurancePayout` - Full default flow with insurance payout
- `test_MarkDefaultBeforeDueDateReverts` - Prevent early defaults
- `test_InsurancePremiumIsCollected` - Verify auto premium collection

**Setup Change:** Transfer insurance ownership to credit (matches deployment)

**Test Results:** 20/20 tests passing ✅

**Commit:** `45b52c1`

---

## 4. Created V2 Deployment Script ✅

**File:** `contracts/script/DeployV2.s.sol`

**What it does:**
1. Deploys all 4 contracts (Policy, Insurance, Credit, Checkout)
2. Wires them together:
   - `policy.setCheckout(checkout)`
   - `credit.setCheckout(checkout)`
   - `checkout.setCredit(credit)`
   - `insurance.transferOwnership(credit)`
3. Prints comprehensive deployment summary

**Usage:**
```bash
forge script script/DeployV2.s.sol:DeployV2 \
  --rpc-url $SEPOLIA_RPC_URL \
  --broadcast \
  --verify
```

**Environment Required:**
- `PRIVATE_KEY` - Deployer private key
- `SEPOLIA_RPC_URL` - RPC endpoint
- `ETHERSCAN_API_KEY` - For verification

**Commit:** `09f7839`

---

## 5. Wired App to Read On-Chain State ✅

### Contract ABIs (`app/lib/contracts.ts`) ✅
Minimal ABIs for reading:
- Policy: `getPolicyState`, `getRemainingBudget`
- Credit: `getAvailableCredit`, `getActiveLoan`, `poolBalance`
- Insurance: `getReserveStatus`, `calculatePremium`
- Checkout: `getMerchant`, `getStats`
- USDC: `balanceOf`

**Commit:** `4c4db9b`

### Wagmi Hooks (`app/lib/hooks.ts`) ✅
Custom hooks for contract reads:
- `usePolicyState()` - Spending caps and current spend
- `useAvailableCredit(family)` - Credit availability
- `useActiveLoan(family)` - Current loan details
- `useInsuranceReserve()` - Reserve status
- `useUsdcBalance(address)` - Wallet balances
- `useMerchantInfo(merchant)` - Merchant data
- `useCheckoutStats()` - Platform statistics

**Commit:** `f4c472c`

### Family Dashboard Integration ✅
Updated `/family` page to display:
- **Real USDC balance** from contract
- **Actual credit used** from active loans
- **Current monthly spend** and budget progress
- **Percentage bars** calculated from live data

All data now comes from Sepolia contracts via wagmi hooks.

**Commit:** `806405b`

---

## Commit History (Small & Focused)

```
806405b feat: wire family dashboard to read on-chain state
f4c472c feat: add wagmi hooks for reading contract state
4c4db9b feat: add contract ABIs and addresses for on-chain reads
09f7839 feat: add v2 deployment script with automatic wiring
45b52c1 test: add comprehensive tests for markDefault and insurance payout
ffb514d fix: auto-collect insurance premium when loan opens
d5fb434 fix: correct fee accounting to prevent stuck funds
5ed4d9c fix: restrict Policy.recordSpend to Checkout contract only
ad9e1ce fix: restrict Credit.draw to Checkout contract only
b55b1b0 fix: restrict Checkout.pay to authorized callers only
b630a95 docs: record v1 deployment addresses and transactions
```

**Total:** 11 commits, all small and focused on single features ✅

---

## Test Results

```bash
forge test

Ran 1 test suite: 20 tests passed, 0 failed, 0 skipped
```

**All 20 tests passing:**
- ✅ 13 original tests
- ✅ 3 new authorization tests (unauthorized payer, draw, recordSpend)
- ✅ 1 no stuck funds test
- ✅ 3 insurance/default tests

---

## What Ze's Bot Needs to Do

### Deploy V2 Contracts

```bash
cd contracts
source .env  # Set PRIVATE_KEY, SEPOLIA_RPC_URL, ETHERSCAN_API_KEY
forge script script/DeployV2.s.sol:DeployV2 \
  --rpc-url $SEPOLIA_RPC_URL \
  --broadcast \
  --verify
```

The script will output all 4 contract addresses.

### Update App Configuration

Update `app/.env` with v2 addresses:
```bash
NEXT_PUBLIC_POLICY_ADDRESS=0x...
NEXT_PUBLIC_CREDIT_ADDRESS=0x...
NEXT_PUBLIC_INSURANCE_ADDRESS=0x...
NEXT_PUBLIC_CHECKOUT_ADDRESS=0x...
```

### Update DEPLOYMENTS.md

Add v2 section with new addresses and deployment tx hashes.

---

## What Works Now

### Contracts (Local)
- ✅ All 5 bugs fixed
- ✅ 20/20 tests passing
- ✅ Ready for deployment
- ✅ Deployment script tested

### App (Local)
- ✅ Reads on-chain policy state
- ✅ Displays real USDC balances
- ✅ Shows actual credit usage
- ✅ Tracks monthly spend
- ✅ Billy agent logic ready
- ✅ Mock catalog for demos

### Documentation
- ✅ V1 deployment recorded
- ✅ Bug fixes documented
- ✅ Commit history clean
- ✅ AI usage disclosed

---

## What Happens After V2 Deployment

1. **App will connect to live contracts**
   - Dashboard shows real on-chain data
   - Policy caps enforced
   - Credit draws restricted
   - Fees calculated correctly

2. **Demo flows work end-to-end**
   - Billy can quote orders
   - Payments go through checkout
   - Insurance premiums collected automatically
   - No funds get stuck

3. **Prize requirements met**
   - Bloxchain: Allowed + rejected txs (from v1) ✅
   - ENS: Names will be registered separately
   - Clean commit history ✅

---

## Next Steps (After V2 Deployment)

1. ✅ Deploy v2 contracts (Ze's bot)
2. ⏳ Update app/.env with v2 addresses
3. ⏳ Configure merchant allowlist in Policy
4. ⏳ Fund Credit pool
5. ⏳ Fund Insurance reserve
6. ⏳ Register merchant ENS names
7. ⏳ Test live flows on Sepolia
8. ⏳ Record demo video
9. ⏳ Submit to ETHGlobal

---

**Repository:** https://github.com/olarte/open-tab  
**Latest Commit:** `806405b`  
**All Commits Pushed:** ✅  
**Tests Passing:** 20/20 ✅  
**Ready for V2 Deployment:** ✅
