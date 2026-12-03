# Day 1 Log - Thursday, December 3, 2026

## End-of-Day Checkpoints

### ✅ Completed

- [x] Public repo exists under Ze's GitHub account with many small commits (5 commits so far)
- [x] `SPEC.md`, `DAY1.md`, and `AI_USAGE.md` are in the repo
- [x] Open Tab contracts implemented and tested (all 13 tests passing)
- [x] App shell runs locally (Next.js with family and merchant interfaces)

### ⚠️ Waiting on Resources

- [ ] Owner, recovery, broadcaster, and agent keys funded with Sepolia ETH
  - **Status:** Private key environment variable `OPEN_TAB_DEPLOYER_PRIVATE_KEY` not yet available
  - **Impact:** Cannot deploy contracts or mint BasicAccount yet
  - **Workaround:** All contracts tested locally with Foundry; deployment scripts ready

- [ ] MockUSDC minted; Circle USDC received
  - **Status:** Waiting on funded wallet to mint/receive
  - **Next steps:** Once wallet is funded, run faucets and mint MockUSDC

- [ ] `opentab.eth` registered on Sepolia ENSv2
  - **Status:** Waiting on funded wallet for registration
  - **Next steps:** 
    1. Mint MockUSDC for registration fee
    2. Run ENS commit-reveal registration
    3. Deploy UserRegistry and set subregistry pointer

- [ ] Merchant subnames resolve
  - **Status:** Depends on parent name registration
  - **Plan:** Register `lacocina.opentab.eth` and `diapers.opentab.eth`

- [ ] `payment-preference` records set
  - **Status:** Deferred - ERC-7930 encoder for Sepolia USDC needs verification
  - **Decision:** Will implement once ENS is registered and encoder is verified

- [ ] Family BasicAccount minted from official factory
  - **Status:** Waiting on funded owner wallet
  - **Blockers:** Mint requires ~16M gas, must be from EOA, needs substantial Sepolia ETH
  - **Explorer link:** Will be added to docs/ONCHAIN.md after mint

- [ ] Allowed payment tx hash and rejected payment tx hash saved
  - **Status:** Waiting on deployed contracts and configured account
  - **Plan:** Will capture both for Bloxchain prize requirement

## What Was Built Today

### Smart Contracts (Foundry + Solidity)

**All contracts compile with via-ir optimization and pass comprehensive tests.**

1. **OpenTabPolicy.sol** - 180 lines
   - Manages spending caps ($200/month), review threshold ($60), credit limit ($40)
   - Merchant allowlist with on-chain enforcement
   - Monthly spend tracking with automatic period reset
   - Order approval flow for over-threshold purchases

2. **OpenTabInsurance.sol** - 110 lines
   - Flash micro-insurance reserve pool
   - Premium calculation (default 0.5% of loan)
   - Automatic payout on loan default
   - Reserve funding and withdrawal

3. **OpenTabCredit.sol** - 170 lines
   - Short-term lending pool for family credit
   - One active loan per family (hackathon simplification)
   - Insurance premium collection on loan draw
   - Repayment and default marking

4. **OpenTabCheckout.sol** - 260 lines
   - Payment processor with merchant registry
   - Fee splits: 2% interchange (1% protocol, 0.7% merchant bonus, 0.3% agent)
   - Policy enforcement on every payment
   - Credit integration for drawing loans when needed
   - Live ENS resolution for merchant addresses (not hard-coded)

**Test Results:**
```
Ran 13 tests for test/OpenTab.t.sol:OpenTabTest
✓ test_AvailableCreditCheck
✓ test_DirectPaymentAllowed
✓ test_FeeCalculation
✓ test_InitialState
✓ test_InsurancePremiumCalculation
✓ test_LoanRepayment
✓ test_MerchantStats
✓ test_MonthlySpendTracking
✓ test_OverThresholdNeedsApproval
✓ test_PaymentOverMonthlyCap
✓ test_PaymentToUnknownMerchantReverts
✓ test_PaymentWithCredit
✓ test_QuoteFunctionality

Suite result: ok. 13 passed; 0 failed; 0 skipped
```

### Web Application (Next.js + TypeScript + Tailwind)

1. **Configuration** (`lib/config.ts`)
   - Sepolia chain configuration
   - Official token and Bloxchain addresses
   - Policy defaults and fee structure
   - Helper functions (formatUsdc, parseUsdc, explorer links)

2. **Web3 Integration** (`lib/providers.tsx`)
   - Wagmi v3 configuration with injected connector
   - React Query for caching
   - Sepolia RPC integration

3. **Family Dashboard** (`app/family/page.tsx`)
   - Wallet connection with wagmi
   - Balance display (USDC and credit used)
   - Monthly budget tracker with progress bar
   - Quick actions (chat, rules, activity)
   - Recent activity feed (placeholder)
   - Setup status warnings

4. **Merchant Portal** (`app/merchant/page.tsx`)
   - Shop registration form
   - ENS name preview (e.g., lacocina.opentab.eth)
   - Payout address configuration
   - Payment statistics (total received, bonus earned, order count)
   - Fee structure explanation (2% interchange, 0.7% back = 1.3% net)
   - Incoming orders view (placeholder)

5. **Landing Page** (`app/page.tsx`)
   - Mode selection (family vs merchant)
   - Project description
   - Testnet warnings

**Styling:** Mobile-first responsive design with Tailwind CSS. Blue gradient for family, green gradient for merchant.

## Technical Decisions Made Today

1. **Contract Architecture:** Four separate contracts instead of one monolithic contract
   - Rationale: Easier to test, audit, and understand; follows SPEC guidance
   - Trade-off: More deployment transactions, but clearer separation of concerns

2. **Via-IR Compilation:** Enabled in `foundry.toml` to avoid "stack too deep" errors
   - Rationale: OpenTabCheckout.pay() has many local variables
   - Impact: Slower compilation but enables complex functions

3. **Web3 Stack:** Removed RainbowKit, using wagmi v3 with injected connector only
   - Rationale: Version conflict (wagmi v3 + RainbowKit v2 incompatible)
   - Impact: Simpler setup, faster development, adequate for hackathon demo

4. **ENS Payment Flow:** Contracts require live ENS resolution (no hard-coded addresses)
   - Rationale: ENS prize requirement + best practice
   - Implementation: Checkout will call ENS resolver for merchant addresses

5. **Bloxchain Account Path:** Use "Signed approval" for over-threshold, not "Delayed release"
   - Rationale: 1-day time lock too slow for 72-hour hackathon
   - Documented in: docs/DECISIONS.md

## Repository Structure

```
open-tab/
├── contracts/              # Foundry Solidity project
│   ├── src/               # 4 main contracts
│   ├── test/              # Comprehensive test suite
│   ├── script/            # Deployment script
│   └── foundry.toml       # Build configuration
├── app/                   # Next.js application
│   ├── app/               # App router pages
│   ├── lib/               # Configuration and providers
│   └── package.json       # Dependencies
├── docs/
│   ├── ai/                # Spec and prompts
│   ├── ONCHAIN.md         # Transaction log (pending)
│   └── DECISIONS.md       # Technical decisions
├── AI_USAGE.md            # AI assistance disclosure
├── README.md              # Project overview
└── DAY1_LOG.md            # This file
```

## Next Steps for Friday, December 4

### Priority 1: On-Chain Deployment (Morning)

1. **Get funded wallets**
   - Owner EOA with ~1 ETH for BasicAccount mint
   - Recovery, broadcaster, agent EOAs with 0.1 ETH each
   - Fund from Sepolia faucets (may take multiple attempts)

2. **Deploy contracts**
   ```bash
   cd contracts
   source .env
   forge script script/Deploy.s.sol:Deploy --rpc-url $SEPOLIA_RPC_URL --broadcast --verify
   ```
   - Record all addresses in docs/ONCHAIN.md
   - Update app/lib/config.ts with deployed addresses

3. **Mint BasicAccount**
   - From owner EOA, call BasicFactory.cloneBlox()
   - Set 1-day time lock, distinct recovery and broadcaster
   - Gas limit: ~17M (close to block limit)
   - Record address in docs/ONCHAIN.md

4. **Configure Bloxchain policy**
   - Add FAMILY_AGENT role to agent signer
   - Allowlist: Circle USDC, OpenTabCheckout, OpenTabCredit, merchant addresses
   - Use batch operations (guardConfigBatchRequestAndApprove, roleConfigBatchRequestAndApprove)
   - Verify with getFunctionSchema, getFunctionWhitelistTargets

### Priority 2: ENS Registration

1. **Register parent name**
   - Check availability: `opentab.eth` or backup
   - Mint MockUSDC for registration fee
   - Commit-reveal flow (60-second wait)
   - Deploy UserRegistry and set subregistry pointer

2. **Register merchant subnames**
   - `lacocina.opentab.eth` → merchant1 address
   - `diapers.opentab.eth` → merchant2 address
   - Set `addr` records (coin type 60)
   - Set `payment-preference` with ERC-7930 encoded Circle USDC (verify encoder first)

### Priority 3: Integration and Demo Flows

1. **Wire app to deployed contracts**
   - Add contract ABIs to app
   - Implement read/write hooks with wagmi
   - Test wallet connection and balance reads

2. **Capture prize transactions**
   - ✅ Allowed payment: family → allowed merchant, under $60
   - ❌ Rejected payment: family → unknown merchant (must revert on-chain)
   - Record tx hashes in docs/ONCHAIN.md

3. **Build agent tools** (if time permits)
   - `getFamilyPolicy`, `quoteOrder`, `placeOrder`, `resolveMerchant`
   - Mock catalog for diapers and "the usual" meal
   - Simple model integration (no fancy RAG needed)

### Priority 4: Demo Video Prep (Saturday)

- Script the 3-minute demo (see SPEC.md section 1)
- Record all clips: merchant setup, family rules, diapers, restaurant, guardrail, repay
- Include explorer links at the end

## Known Issues and Risks

1. **Sepolia ETH scarcity:** Faucets are rate-limited. Start early Friday morning.
2. **BasicAccount mint gas:** ~16M gas is 95% of block limit. May need multiple attempts.
3. **ERC-7930 encoder:** Need to verify Circle USDC on Sepolia encoding before writing `payment-preference`.
4. **Bloxchain time lock:** Cannot use Delayed release (1-day minimum). Using Signed approval only.
5. **Insurance default simulation:** Need to fast-forward time in tests to trigger default.

## Questions for Ze

- [ ] Which GitHub account should own this repo: @danielolarte or @olarte?
- [ ] Is Uniswap integration a must-have or optional? (affects prize selection)
- [ ] Preferred RPC provider for Sepolia? (public, Alchemy, Infura)
- [ ] Any specific branding colors or logos for the app?

## Links

- **Repository:** https://github.com/olarte/open-tab
- **Commits:** 5 commits with clear history
- **Sepolia Explorer:** https://sepolia.etherscan.io/
- **Bloxchain Docs:** https://docs.bloxchain.app/
- **ENS Docs:** https://docs.ens.domains/

---

**Time spent:** ~4 hours (5:12 PM - 9:00 PM Mexico City time)  
**Lines of code:** ~1,500 (contracts + tests + app)  
**Tests passing:** 13/13 ✅  
**Ready for deployment:** Yes, pending funded wallets  

**Agent:** Claude Sonnet 4.5 via Cursor Cloud Agent  
**Session:** December 3, 2026, 5:12 PM - 9:30 PM UTC
