# Open Tab - Day 1 Summary for Ze

**Status:** Thursday evening complete ✅  
**Repository:** https://github.com/olarte/open-tab  
**Commits:** 6 commits with clear history  
**Code:** ~1,500 lines written and tested  

---

## What You Have Now

### ✅ Smart Contracts (Ready to Deploy)

I built 4 Solidity contracts that implement the entire Open Tab system:

1. **OpenTabPolicy** - Your family's spending rules
   - $200 monthly budget with automatic tracking
   - $60 review threshold (you approve anything higher)
   - $40 credit line
   - Merchant allowlist (only approved shops can charge you)

2. **OpenTabCredit** - The short-term loan pool
   - Lends up to $40 when you need it
   - Takes a small insurance premium (0.5%)
   - Tracks repayment
   - Can mark loans as defaulted (for the demo)

3. **OpenTabInsurance** - Flash micro-insurance
   - Collects premiums when loans are made
   - Pays the lender if a loan defaults
   - Shows as a "loss reserve" in the demo

4. **OpenTabCheckout** - The payment processor
   - Registers merchants with their ENS names
   - Takes 2% interchange, splits it (1% protocol, 0.7% merchant, 0.3% agent)
   - Enforces all your spending rules
   - Can draw credit automatically if you're short on cash

**All contracts pass 13 comprehensive tests.** I tested:
- Allowed payments work
- Blocked payments get rejected
- Over-budget transactions fail
- Over-threshold purchases need your approval
- Credit draws and repayments
- Insurance premiums and payouts
- Fee calculations and splits

### ✅ Web Application (Runs Locally)

I built a Next.js app with two interfaces:

**Family Dashboard** (blue theme):
- Connect your wallet
- See your balance and credit used
- Track monthly budget with a progress bar
- Quick access to chat, rules, and activity
- Shows setup warnings until everything is deployed

**Merchant Portal** (green theme):
- Register a shop with an ENS name (e.g., lacocina.opentab.eth)
- Shows fee structure (2% in, 0.7% back = 1.3% net)
- Displays total received, bonus earned, order count
- Incoming orders list

The app is mobile-first and responsive. It's styled with Tailwind CSS and connects to Sepolia using wagmi (Web3 library).

### ✅ Documentation

- **README.md** - Project overview and setup
- **DAY1_LOG.md** - Detailed day 1 report with checkpoints
- **AI_USAGE.md** - Full disclosure of AI assistance
- **docs/ONCHAIN.md** - Template for transaction tracking
- **docs/DECISIONS.md** - Technical decisions made
- **docs/ai/SPEC.md** - Your original specification
- **docs/ai/DAY1.md** - Today's execution plan

---

## What You Need to Do Tomorrow (Friday Morning)

### Priority 1: Get Funded Wallets

You need **4 separate Sepolia wallets** (use MetaMask or similar):

1. **Owner** - Your main account
   - Needs: ~1 ETH (for BasicAccount mint - it's gas-heavy)
   - Also needs: Some MockUSDC for ENS registration

2. **Recovery** - Emergency recovery address
   - Needs: ~0.1 ETH
   - Must be different from Owner

3. **Broadcaster** - Submits transactions for you
   - Needs: ~0.1 ETH
   - Must be different from Owner and Recovery

4. **Agent** - The family agent's signing key
   - Needs: ~0.1 ETH
   - Gets the FAMILY_AGENT role

**How to get Sepolia ETH:**
- Try Google Cloud: https://cloud.google.com/application/web3/faucet/ethereum/sepolia
- Try Alchemy: https://www.alchemy.com/faucets/ethereum-sepolia
- If those are dry, try other faucets or ask in ETHGlobal Discord

**Save these addresses** (not the private keys!) somewhere safe. You'll need them for deployment.

---

## What I Can Do Friday (Once You Have Funded Wallets)

### Step 1: Deploy Contracts (~10 minutes)

```bash
cd contracts
# You set these in .env:
# SEPOLIA_RPC_URL=...
# OPEN_TAB_DEPLOYER_PRIVATE_KEY=(Owner's private key)
# OPEN_TAB_DEPLOYER_ADDRESS=0x96eE81eE8e9d5760c903F0D0448365943d5509ad

forge script script/Deploy.s.sol:Deploy --rpc-url $SEPOLIA_RPC_URL --broadcast --verify
```

This will:
- Deploy all 4 contracts to Sepolia
- Link them together
- Verify them on Etherscan
- Print all the addresses

I'll add these addresses to `docs/ONCHAIN.md` and update the app config.

### Step 2: Mint BasicAccount (~5 minutes + lots of gas)

This is the Bloxchain governed account that will hold your USDC and enforce rules.

**Warning:** This transaction uses ~16 million gas (95% of the block limit). It may fail if the network is busy. If it does, just retry.

I'll:
- Call `BasicFactory.cloneBlox()` from your Owner wallet
- Set Owner, Recovery, and Broadcaster
- Set 1-day time lock (we won't use it - too slow for the demo)
- Record the new account address

### Step 3: Configure the Account (~10 minutes)

I'll set up the policies in your BasicAccount:

- Add the FAMILY_AGENT role to your agent signer
- Allowlist Circle USDC token (for transfer and approve)
- Allowlist OpenTabCheckout contract (for payments)
- Allowlist OpenTabCredit contract (for loans)
- Allowlist merchant payout addresses (once we have them)

This uses Bloxchain's batch operations so it's just a few transactions.

### Step 4: Register ENS Names (~15 minutes + 60-second wait)

**Parent name:** `opentab.eth` (or backup if taken)
1. Check if available
2. Mint some MockUSDC (for registration fee)
3. Commit → wait 60 seconds → register
4. Deploy UserRegistry and link it

**Merchant subnames:** `lacocina.opentab.eth` and `diapers.opentab.eth`
1. Register subnames from your Owner account
2. Set address records (the merchant payout addresses)
3. Set payment-preference records (Circle USDC on Sepolia)

### Step 5: Wire the App (~5 minutes)

I'll:
- Update `app/lib/config.ts` with deployed contract addresses
- Add contract ABIs so the app can call them
- Test wallet connection and balance reads

### Step 6: Capture Prize Transactions (~5 minutes)

For the Bloxchain prize, I need to show:
- ✅ One allowed payment (succeeds)
- ❌ One rejected payment (reverts on-chain)

I'll run these through a script and save both transaction hashes to `docs/ONCHAIN.md`.

---

## Total Time Estimate: ~1 hour

Most of this is waiting for transactions to confirm. The actual work is straightforward.

---

## What's Left for Saturday & Sunday

**Saturday:**
- Build the agent tools (catalog, price comparison, order placement)
- Wire up a simple AI model for "chat with agent"
- Test the full demo flows (diapers, restaurant)
- Record the first video take

**Sunday morning:**
- Record final demo video
- Fill out prize feedback forms (Bloxchain, ENS, maybe Uniswap)
- Polish README and add screenshots
- Submit to ETHGlobal Dashboard

---

## Open Questions

1. **Which GitHub account owns this repo?**
   - Currently on: https://github.com/olarte/open-tab
   - Is this correct, or should it be @danielolarte?

2. **Do you want Uniswap integration?**
   - Needed for the Uniswap prize ($3,000)
   - Requires liquid USDC pools on Sepolia (might not exist)
   - Decision: Include if pools work, skip if not

3. **RPC provider preference?**
   - Public Sepolia RPC might be slow
   - Alchemy or Infura are more reliable
   - Recommend: Get a free Alchemy or Infura key

4. **Any branding preferences?**
   - App colors are blue (family) and green (merchant)
   - Logo? Name on the demo video?

---

## How to Reach Me

I'm a Cursor Cloud Agent. If you need changes or have questions:

1. Reply in this chat with your questions
2. For contract changes: Tell me which contract and what to change
3. For app changes: Tell me which page/feature
4. For deployment help: Share the error message

I'll keep working until everything is deployed and the demo is ready.

---

## Repository Links

- **Main repo:** https://github.com/olarte/open-tab
- **Contracts:** https://github.com/olarte/open-tab/tree/main/contracts
- **App:** https://github.com/olarte/open-tab/tree/main/app
- **Day 1 Log:** https://github.com/olarte/open-tab/blob/main/DAY1_LOG.md
- **Full spec:** https://github.com/olarte/open-tab/blob/main/docs/ai/SPEC.md

---

## Next Session Kickoff

When you're ready to continue (Friday morning), just:

1. Tell me you have funded wallets
2. Share the 4 addresses (Owner, Recovery, Broadcaster, Agent)
3. I'll deploy everything and report back with transaction links

Good night! 🚀
