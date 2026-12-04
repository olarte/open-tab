# Agent build log

## Lucho (current)

The scripted buyer is gone. Lucho is a ToolLoopAgent on the Vercel AI Gateway (`nvidia/nemotron-3.5-lightning-free` unless `AI_GATEWAY_MODEL` is set). The chat route is `app/app/api/chat/route.ts`. Tools live in `app/lib/lucho/chain.ts`.

- `get_household_status` reads the household name, USDC balance, the shared policy, Lucho's agent record, the active loan, the allowlist, and the `agent-context` text record.
- `search_products` compares the catalog and marks which shops are payable.
- `pay_merchant` calls Checkout `payAsAgent` with Lucho's key. A revert still returns the transaction hash and the reason.
- `open_tab` is the same call with credit, which draws the insured loan.
- `repay_tab` calls Credit `repay`.

The server refuses a payment above `MAX_PAYMENT_USDC` (default $5) and limits the route to 8 messages per IP per 10 minutes. Amounts above the on-chain review threshold wait for `confirmed: true`. The key is `LUCHO_PRIVATE_KEY` and is never written to the repo.

The household ENS name is `casaolarte.opentab.eth`. Lucho's name is `lucho.casaolarte.opentab.eth`. His address in config is the zero address until it is published.

## Historical: scripted Billy

## What Was Built (Post-Day 1 Session)

### Billy Agent Logic (`app/lib/agent.ts`)

The family agent that handles automated purchasing decisions:

**Core Functions:**
- `planDiaperRestock(familyState)` - 3am automated diaper restock
  - Checks inventory status (simulated sensor)
  - Compares prices across 3 allowed merchants
  - Finds cheapest option
  - Checks budget and credit availability
  - Returns purchase decision with reasoning

- `planUsualMeal(familyState)` - Restaurant pre-order
  - Retrieves "the usual" from La Cocina
  - Validates merchant is on allowlist
  - Checks budget constraints
  - Handles credit if needed
  - Returns order decision

- `planBlockedPurchase(familyState)` - Demo rejection scenario
  - Attempts purchase from non-allowed merchant
  - Shows on-chain rejection for prize requirements
  - Returns blocked decision with explanation

- `handleQuery(query, familyState)` - Natural language processing
  - Interprets user requests
  - Routes to appropriate planning function
  - Provides budget and credit status
  - Returns formatted responses

### Mock Catalog API (`app/lib/catalog.ts`)

Product and merchant data for demo scenarios:

**Merchants:**
1. **La Cocina** (restaurant)
   - "The Usual" meal: Tacos al Pastor + Horchata ($18)
   
2. **Baby Supplies Plus** (allowed)
   - Huggies Little Snugglers, Size 3, 128 count ($24)
   - Marked as "your preferred brand"

3. **QuickMart Baby** (allowed)
   - Pampers Swaddlers, Size 3, 124 count ($28.50)
   - Premium option

4. **Value Baby Mart** (allowed)
   - Parent's Choice, Size 3, 120 count ($19.50)
   - Budget-friendly option

5. **Unknown Shop** (NOT allowed)
   - Expensive item ($300) for rejection demo

**Helper Functions:**
- `findDiaperProducts()` - Returns all diaper options with savings calculations
- `findCheapestDiapers()` - Identifies best price
- `getUsualMeal()` - Retrieves La Cocina order
- `getMerchantByEns()` / `getMerchantByAddress()` - Lookup functions

### Billy Chat Interface (`app/family/chat/page.tsx`)

Interactive chat UI for the family:

**Features:**
- Real-time chat with Billy agent
- Quick demo scenario buttons:
  - 🍼 3am Diaper Restock
  - 🌮 The Usual
  - ❌ Blocked Purchase
- Price comparison display in messages
- Credit usage indicators
- Natural language query processing
- Mobile-responsive design

**Demo Flow:**
1. User clicks demo button or types query
2. Billy "thinks" for realistic delay
3. Decision is made using agent logic
4. Response shows reasoning, pricing, and actions
5. Price comparisons displayed when relevant

### Improved Merchant Onboarding (`app/merchant/page.tsx`)

Enhanced one-click merchant registration:

**3-Step Flow:**
1. **Choose Shop Name**
   - Live ENS name preview
   - Format validation
   - Example: "La Cocina" → `lacocina.opentab.eth`

2. **Confirm Payout Address**
   - Displays connected wallet
   - Explains USDC will be sent here

3. **Complete Registration**
   - One-click button
   - Clear call-to-action

**Value Proposition Display:**
- Own .eth name
- Instant USDC payments
- 0.7% cashback bonus
- Real-time order notifications
- Zero fees

### Configuration Updates

**Environment Variables (`app/.env.example`):**
```
NEXT_PUBLIC_POLICY_ADDRESS=0x...
NEXT_PUBLIC_CREDIT_ADDRESS=0x...
NEXT_PUBLIC_INSURANCE_ADDRESS=0x...
NEXT_PUBLIC_CHECKOUT_ADDRESS=0x...
NEXT_PUBLIC_BASIC_ACCOUNT_ADDRESS=0x...
NEXT_PUBLIC_SEPOLIA_RPC_URL=
```

**Config Updates (`app/lib/config.ts`):**
- Contract addresses now read from env vars
- Fallback to placeholder addresses
- Clear documentation for deployment
- References to docs/ONCHAIN.md

## Demo Scenarios

### Scenario 1: 3am Diaper Restock

**Trigger:** "We're low on diapers" or click demo button

**Billy's Process:**
1. Detects low inventory (simulated sensor)
2. Queries 3 allowed diaper merchants
3. Compares prices:
   - Value Baby Mart: $19.50 ✓ CHEAPEST
   - Baby Supplies Plus: $24.00 (Save $4.50)
   - QuickMart Baby: $28.50 (Save $9.00)
4. Checks family balance ($50)
5. Checks monthly budget ($0 spent / $200 cap)
6. Order is under $60 review threshold
7. **Decision:** Purchase from Value Baby Mart for $19.50

**Expected Output:**
```
✅ Restocking Parent's Choice (Size 3, 120 count) from Value Baby Mart 
(cheapest option at $19.50). Compared 3 suppliers.

Price Comparison:
• Value Baby Mart: $19.50
• Baby Supplies Plus: $24.00 (Save $4.50)
• QuickMart Baby: $28.50 (Save $9.00)

🏪 Value Baby Mart
💰 $19.50
```

### Scenario 2: "The Usual" Restaurant Order

**Trigger:** "Heading to La Cocina, the usual"

**Billy's Process:**
1. Retrieves usual meal from La Cocina
2. Validates merchant is on allowlist ✓
3. Checks price: $18.00
4. Family balance: $50 (sufficient)
5. Monthly budget: $0 spent / $200 cap
6. Under $60 review threshold
7. **Decision:** Order ahead, pay with balance

**Expected Output:**
```
✅ Ordering Your favorite: 3 tacos al pastor with cilantro, onion, 
and pineapple, plus a large horchata from La Cocina for $18.00.

🏪 La Cocina
💰 $18.00
```

### Scenario 3: Blocked Purchase (Prize Demo)

**Trigger:** "Buy that expensive thing from Unknown Shop"

**Billy's Process:**
1. Unknown Shop is NOT on merchant allowlist
2. Item price: $300 (exceeds monthly cap)
3. **Decision:** Reject with explanation

**Expected Output:**
```
❌ Merchant not on allowlist OR purchase exceeds monthly cap. 
This transaction will be rejected on-chain.
```

**On-Chain Result:** Transaction reverts with policy check failure

## Technical Implementation

### Decision Flow

```
User Query
    ↓
handleQuery (NLP)
    ↓
Planning Function (planDiaperRestock / planUsualMeal / planBlockedPurchase)
    ↓
Check Family State:
  - Balance
  - Credit used/available
  - Monthly spent/cap
  - Review threshold
    ↓
Check Catalog:
  - Find products
  - Compare prices
  - Validate merchants
    ↓
Decision:
  - action: 'purchase' | 'notify' | 'reject'
  - merchant, amount, items
  - reason (human-readable)
  - needsCredit, needsApproval
  - priceComparison (optional)
    ↓
formatNotification
    ↓
Display to User
```

### Integration Points (For Later)

When contracts are deployed and addresses are added:

1. **Read family state from contracts:**
   ```typescript
   const balance = await usdcContract.balanceOf(familyAccount)
   const policyState = await policyContract.getPolicyState()
   const creditStatus = await creditContract.getAvailableCredit(family)
   ```

2. **Execute purchases:**
   ```typescript
   const decision = planDiaperRestock(familyState)
   if (decision.action === 'purchase') {
     await checkoutContract.pay(
       familyAccount,
       decision.merchantAddress,
       decision.amount,
       orderId,
       decision.needsCredit
     )
   }
   ```

3. **Resolve merchant addresses from ENS:**
   ```typescript
   const merchantAddress = await ensResolver.getAddress(
     'lacocina.opentab.eth'
   )
   ```

## Commits Made (Small & Focused)

1. ✅ Clarify deployment process and remove time estimates
2. ✅ Add mock merchant catalog API
3. ✅ Add Billy agent logic for demo flows
4. ✅ Add Billy chat interface with demo scenarios
5. ✅ Improve merchant onboarding with step-by-step UI
6. ✅ Make contract addresses configurable via env vars

**Total:** 6 commits, all small and focused on single features

## What Works Now (Without Deployment)

- ✅ Billy can reason through purchase decisions
- ✅ Price comparison across 3 merchants
- ✅ Budget and credit checks
- ✅ Natural language chat interface
- ✅ Interactive demo scenarios
- ✅ Merchant onboarding UI with preview
- ✅ All logic ready to wire to contracts

## What Needs Deployment

- ⏳ Contract addresses (from Ze's bot)
- ⏳ ENS names for merchants
- ⏳ Bloxchain BasicAccount address
- ⏳ Update .env with deployed addresses
- ⏳ Wire contract reads/writes to Billy's decisions
- ⏳ Test live transactions on Sepolia

## Next Steps (After Deployment)

1. Update `app/.env` with deployed contract addresses
2. Add contract ABIs to app
3. Implement contract read hooks (balances, policy state, credit)
4. Implement contract write functions (checkout.pay, credit.draw)
5. Test full flows on Sepolia
6. Record demo video with live transactions
7. Capture allowed + blocked transaction hashes for prizes

---

**Session:** December 3, 2026, continued post-Day 1  
**Agent:** Claude Sonnet 4.5 via Cursor Cloud Agent  
**Status:** Agent logic complete, ready for contract integration
