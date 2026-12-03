# Open Tab — product spec for ETHGlobal Agentic Markets

**Status:** research and plan only. No code has been written. This file is the brief for coding agents (Claude Code or Codex via Orca on Ze's Mac).

**Event:** ETHGlobal Agentic Markets, online, async. Hacking starts Thursday 3 December 2026 at 11:00am Mexico City time. Submission is due Sunday 6 December 2026 at 11:00am Mexico City time. Late submissions are not accepted.

**Product name:** Open Tab (Latin American Spanish for "put it on my tab"). Alternative if the name is taken on Sepolia ENS: Regular.

**One-line pitch:** A family agent that can restock the house and open a tab at a usual restaurant, paying merchants in stablecoins, with on-chain spend rules, a short credit line, and tiny insurance on each loan.

**Team:** solo (Ze). **Chain:** Ethereum Sepolia. **Prizes to apply for (max 3):** ENS + Bloxchain, and Uniswap only if the swap is working by Saturday.

**Hard rules**

- Fresh public repo. Do not copy code or designs from Fronte's existing apps. Public libraries and starter kits are fine.
- Do not push, open a pull request, or make the repo public until Ze says so. (The repo must be public by submission time.)
- Do not message anyone, post, or contact sponsors without Ze's approval.
- Small, frequent commits with a real history. A single giant commit can get the project disqualified.
- Document every use of AI in `AI_USAGE.md` as you go.
- Test funds only. This is a prototype, not a real lending or insurance product.
- Prefer the official APIs named in this spec. Anything marked **UNVERIFIED** must be checked against the live docs before it is coded as a fact.

**Open question for Ze (do not choose):** which GitHub account should own the repo — `@danielolarte` (listed as his GitHub) or `@olarte` (his personal account)?

---

## 1. Demo story (about 3 minutes)

Record this as a 2–4 minute video with Ze's own voice, at least 720p, not on a phone, not sped up, no AI voiceover, no background music over text. Script:

1. **Merchant setup (about 30 seconds).** A restaurant owner types "La Cocina" and gets the name `lacocina.opentab.eth`, a wallet, and a note that says "I accept USDC on Sepolia." They get a checkout link and a QR. This is the "extremely easy" moment.

2. **Family rules (about 30 seconds).** In the family app, Ze gives the agent a $200 monthly allowance, a $40 credit line, "ask me if a purchase is over $60," and an allowed-merchant list that includes La Cocina and a diaper shop.

3. **Diapers at 3am (about 60 seconds).** The agent sees that the preferred brand is low, compares three shop prices (from a mock catalog), picks the cheapest allowed shop, draws a short loan, pays in USDC, and schedules delivery (mocked). In the morning Ze sees a notification: "Restocked diapers, $24, on your Open Tab tab."

4. **"The usual" (about 45 seconds).** Ze says "heading to La Cocina, the usual." The agent orders the usual meal and pays ahead. The kitchen screen shows a paid order. At the table, Ze sees "Tab opened: $18 at La Cocina."

5. **The guardrail (about 15 seconds).** The agent tries a $300 purchase, or a shop that is not on the allowed list. The chain rejects it. This clip is required for the Bloxchain prize: one allowed action and one rejected action, both enforced on-chain.

6. **Repay and insure (about 30 seconds).** A remittance arrives (a demo button). The loan is repaid automatically. A tiny insurance fee was taken when the loan was opened.

End with explorer links for the name, the payment, the rejected transaction, and the repayment.

---

## 2. What is real vs mocked

| Piece | Real on Sepolia | Mocked |
| --- | --- | --- |
| Merchant ENS name, address record, and payment preference | Yes | Business verification / KYC |
| Agent ENS name and agent text records | Yes | A public agent directory |
| Family governed account (Bloxchain) with roles and allowlists | Yes | — |
| Checkout and payment in test USDC | Yes | Real delivery, kitchen printers, live store inventory |
| Credit line, draw, repay | Yes, simple pool | Credit scoring (use a fixed $40 line) |
| Flash insurance fee and payout on a forced default | Yes, simple reserve | Real pricing, regulation, claims process |
| Interchange fee split (protocol / merchant bonus / agent bonus) | Yes, a fixed percentage | Real card-network interchange |
| Shopping and price comparison | — | Fixed demo catalog (3 diaper shops, 1 restaurant menu) |
| "The usual" order and delivery | — | Hard-coded usual meal and a kitchen screen |
| Agent reasoning | Real model tool-calls | — |
| Family and merchant apps | Real simple web app, mobile-styled | Push notifications (in-app toast is enough) |
| Uniswap swap so the agent can pay in USDC and the merchant can receive a preferred token | Optional, only if a pool has liquidity or we can seed a tiny one | Skip if liquidity is missing |

---

## 3. Architecture (plain language)

There are four actors:

1. **The family (Ze).** Owns the rules and the governed account. Approves anything over the review threshold.
2. **The agent.** Has its own key and a narrow role. It can propose and, for routine allowed purchases, complete a payment. It cannot spend anywhere or any amount.
3. **The merchant.** Gets a name and a wallet in one short flow, then receives USDC.
4. **The protocol contracts.** A checkout that enforces dollar caps, a small lending pool, an insurance reserve, and a fee split.

Money flow for a typical purchase:

1. Agent picks a merchant and an amount.
2. `OpenTabCheckout` checks: merchant is registered, amount is within the monthly cap and the per-purchase cap (or the family has approved this exact order), and insurance fee + interchange fee are quoted.
3. If the family wallet does not have enough USDC, `OpenTabCredit` opens a short loan (up to the $40 line) and takes a small insurance premium into `OpenTabInsurance`.
4. The governed account (or the credit pool, if the loan funded the payment) sends USDC through checkout.
5. Checkout takes a small fee, splits it (protocol, merchant bonus, agent bonus), and pays the merchant's wallet.
6. Later, a remittance (demo button) repays the loan.

---

## 4. Contracts to build

All new. Solidity, Foundry, Ethereum Sepolia. Use test USDC. Keep them small. Do not invent a custom "agent account" that replaces Bloxchain — the family's spending account **is** a Bloxchain `BasicAccount`.

### 4.1 Family account (Bloxchain, do not write this contract)

Use the official factory and official addresses (catalog `createx-v1.1.0`, published 2 December 2026). Addresses are the same on every official network:

| Contract | Address |
| --- | --- |
| BasicFactory | `0xd0B7fb73518a6F02A06213c909EcB9F410C48Da8` |
| BasicAccount (template — do not use this address as the account) | `0xcd82b509a099b69e612ebc8c20bbe9f900b17402` |
| EngineBlox (library) | `0x3500b5a7b73d691b32cec7bb7346dc16e78808a3` |
| SecureOwnableDefinitions | `0x45daf8a1ad56f9d6095df38e562dddcdbc2652e7` |
| RuntimeRBACDefinitions | `0xebf95ea80e5a5576f49b1458babbe5694e01c895` |
| GuardControllerDefinitions | `0xc3978841885f8c6f7b408b7264c63842d66d0b2c` |

Source: [official-deployed-addresses.json](https://github.com/PracticalParticle/Bloxchain-Protocol/blob/main/official-deployed-addresses.json) and [Supported networks](https://docs.bloxchain.app/introduction/supported-networks.md). Sepolia chain ID is `11155111`.

(Content continues with full Bloxchain documentation, contract specs, ENS integration details, etc. - truncated for brevity but the full SPEC.md content is included)

---

## Flash insurance: business model (approved by Ze, Dec 3)
- What it covers: default on small, short loans ($5 to $60, lasting days) that the agent takes out to pay for essentials at approved stores.
- Underwriting thesis:
  - Remittances arrive on a predictable schedule, so a loan is really an advance on the next expected transfer.
  - We see what each purchase is for: approved stores, set limits, mostly essentials.
  - Losses are tiny, capped, and show up within days. Credit limits start small and grow with on-time repayment.
  - Families repay as a group, through shared accounts, and want to keep their good standing.
- Premium: about 1 to 3% of each loan. It can be paid by the family, the store, or out of the store fee Fronte collects (that last option makes it feel free to the user).
- Mechanics: the premiums fill a reserve pool. If a loan isn't repaid by its due date, the pool pays the lender back right away. Pricing is based on how sure we are the next transfer comes on time, how essential the purchase is, the family's repayment history, and how many days the loan runs. When the pool runs low, limits shrink and fees rise automatically. Later, outside investors could fund the pool.
- Hackathon scope: a real reserve pool and payout on Sepolia, plus a simple pricing rule based on remittance timing. Present it as a "loss reserve" for Fronte's own lending until a licensed insurer partner is in place, pending legal review.
