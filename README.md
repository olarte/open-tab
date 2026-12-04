# Open Tab

A household agent that buys what a family needs, on rules they set, paid in USDC.

Open Tab is a Sepolia demo for migrant families. CasaOlarte has one agent, Lucho. He talks with the family in Spanish or English, compares prices, and pays only where the contract allows. A short tab covers a thin week, and a reserve covers that tab if it is not repaid. Payments and rejections are transactions on Ethereum Sepolia.

This is a testnet prototype. It is not a loan offer and not an insurance policy.

## The product

Lucho is a real model, not a script. The chat calls the Vercel AI Gateway. His tools read the v3 contracts and, when the family asks him to spend, he signs a Sepolia transaction.

- **CasaOlarte** is the household: `casaolarte.opentab.eth`.
- **Lucho** is the only agent: `lucho.casaolarte.opentab.eth`.
- **La Cocina** (`lacocina.opentab.eth`) and the **diaper shop** (`diapershop.opentab.eth`) are the shops.
- The **unknown shop** is not on the list. If Lucho tries to pay it, Checkout reverts, and the chat shows that transaction.

He confirms a purchase above the review threshold before sending it. He does not say a payment happened unless the receipt succeeded.

Try it on a phone:

1. Home. One sentence, then CasaOlarte, Lucho, a shop, and the reserve.
2. Household. The name, Lucho's limits once he is registered, the balance, and any open tab.
3. Lucho. Ask what is left, ask him to restock diapers, or ask him to pay the unknown shop and read the rejection.
4. A shop. One tap reads the ENS payment preference.
5. The reserve. Premiums collected and what has been paid out.

## Architecture

```mermaid
flowchart TD
  phone[Phone] --> lucho[Lucho]
  lucho --> gateway[Vercel AI Gateway]
  gateway --> tools[On-chain tools]
  tools --> checkout[OpenTabCheckout]
  checkout --> policy[OpenTabPolicy]
  checkout --> credit[OpenTabCredit]
  credit --> insurance[OpenTabInsurance]
  checkout --> shop[Merchant in USDC]
  ens[ENS names] --> tools
```

Policy stores the household and Lucho's budget, merchant list, and credit cap. Checkout enforces that before it moves USDC. Credit draws a short loan and collects the premium. Insurance holds the reserve. The deployer still administers the reserve. Credit can only request a payout.

## How the prizes are used

**ENS.** The app resolves `casaolarte.opentab.eth`, `lucho.casaolarte.opentab.eth`, `lacocina.opentab.eth`, and `diapershop.opentab.eth`. It does not pin those payout addresses. Lucho's name is meant to carry an ENSIP-26 `agent-context` record, and the shops carry an ENSIP-31 `payment-preference` for Circle USDC on Sepolia. The parent `opentab.eth` has no records.

**Bloxchain.** The earlier household wallet is a BasicAccount. Allowed and rejected executions from that account are in the historical section of [DEPLOYMENTS.md](./DEPLOYMENTS.md). Lucho's chat uses Checkout directly: a payment that breaks policy is still broadcast, and the revert reason comes back with the transaction link.

**Insurance.** The live demo still draws into the simple reserve. The next contract is AgentCover, a peer pool. Anyone deposits USDC and receives shares. Lucho's premium depends on a public score: his payments, on-time loans, how fully the household tops up his wallet against the monthly budget, and collateral he posts. A score under 250 is uninsurable. On a default his collateral pays first and the pool covers the rest. The script is `contracts/script/DeployAgentCover.s.sol`. It has not been broadcast, so the insurance page still shows the reserve.

## Live links

| What | Where |
|------|--------|
| Household | [casaolarte.opentab.eth](https://sepolia.app.ens.domains/casaolarte.opentab.eth) |
| Lucho | [lucho.casaolarte.opentab.eth](https://sepolia.app.ens.domains/lucho.casaolarte.opentab.eth) |
| La Cocina | [lacocina.opentab.eth](https://sepolia.app.ens.domains/lacocina.opentab.eth) |
| Diaper shop | [diapershop.opentab.eth](https://sepolia.app.ens.domains/diapershop.opentab.eth) |
| Checkout | [0xe795aF34…](https://sepolia.etherscan.io/address/0xe795aF34FFD60190Fa3920f7ec37B3FB2Fc27a89) |

Lucho's wallet is `0xe2e75fF834e4a93A50452e4fa6531fe050aB73Eb`. `casaolarte.opentab.eth` resolves to the household BasicAccount. The earlier Ze household stays in [DEPLOYMENTS.md](./DEPLOYMENTS.md).

## Run it

```bash
cd app
npm install
npm run dev
```

Open http://localhost:3000. Contract addresses and ENS names default from `app/lib/config.ts`.

The chat route needs a model. On Vercel, the deployment's OIDC token authenticates the AI Gateway, so no model key goes in the code. Locally, set `AI_GATEWAY_API_KEY` or pull a token with `vercel env pull`. The default model is `nvidia/nemotron-3.5-lightning-free`, which the Gateway free tier can call and which supports tools. `xai/grok-4-fast` is not on the live catalog. `spacexai/grok-4.20-non-reasoning` is, and it needs AI Gateway credit. Set `AI_GATEWAY_MODEL` to use it.

Payments also need `LUCHO_PRIVATE_KEY` on the server. Leave it unset and Lucho can still read and compare prices. He will say that no transaction was sent.

Contracts, from `contracts/`:

```bash
forge install
forge test
```

### Vercel

Deploy the `app` directory as a Next.js project. Set the root directory to `app`. The chat route is a server route, not a static export. `npm run build` is the production build.

`LUCHO_PRIVATE_KEY` is set on the Vercel project for production and preview. It is a test Sepolia key. Do not commit it. The default `NEXT_PUBLIC_LUCHO_ADDRESS` is `0xe2e75fF834e4a93A50452e4fa6531fe050aB73Eb`. Do not set an OpenAI or Anthropic key. Optional: `AI_GATEWAY_MODEL`, `MAX_PAYMENT_USDC` (default 5), `NEXT_PUBLIC_SEPOLIA_RPC_URL`.

The route allows 8 messages from one IP in 10 minutes. One payment cannot exceed the cap. A payment inside the cap that the contract rejects is still sent, and the chat shows the transaction.

## AI usage

Coding assistants wrote most of the contracts, the app, and these docs. Daniel Olarte (Ze) directed the product, holds the keys, and runs anything that spends. The tool log is [AI_USAGE.md](./AI_USAGE.md).

## What was hard

Notes for the ENS and Bloxchain teams are in [FEEDBACK.md](./FEEDBACK.md).
