# Open Tab

A household agent that buys what a family needs, on rules they set, paid in USDC.

Open Tab is a Sepolia demo for migrant families. The family sets who can spend, where, and how much. An agent can restock diapers or open a tab at the usual restaurant. A short loan covers a thin week, and a small reserve covers that loan if it is not repaid. Every payment, rejection, and name is on Ethereum Sepolia and can be checked.

This is a testnet prototype. It is not a loan offer and not an insurance policy.

## The product

Ze's household has three agents:

- **Billy** coordinates. He can pay La Cocina and the diaper shop.
- **The diaper agent** can only restock diapers, and only at the diaper shop.
- **The dinner agent** can only open a tab at La Cocina.

The household wallet is a Bloxchain BasicAccount. Billy signs. A broadcaster pays the gas. The agents do not hold ETH.

Try it on a phone, in this order:

1. Home. One sentence, then the four stops.
2. Household. `ze.opentab.eth`, the three agents, their names and limits, spend, loans, the reserve, and the allowed and rejected payments.
3. Billy. Compare diaper prices, then open the real $0.50 transaction. Then the blocked attempt, where the diaper agent tries to pay La Cocina.
4. A shop. One tap reads `lacocina.opentab.eth` and its payment preference from ENS.
5. Insurance. The reserve, the premium rate, and loan 2, which defaulted and was covered.

## Architecture

```mermaid
flowchart TD
  phone[Phone] --> billy[Billy]
  billy --> diaper[Diaper agent]
  billy --> dinner[Dinner agent]
  diaper --> account[Bloxchain BasicAccount]
  dinner --> account
  account --> checkout[OpenTabCheckout]
  checkout --> policy[OpenTabPolicy]
  checkout --> credit[OpenTabCredit]
  credit --> insurance[OpenTabInsurance]
  checkout --> shop[Merchant in USDC]
  ens[ENS names] --> phone
  ens --> checkout
```

Policy stores the household and each agent's budget, merchant list, category, and credit cap. Checkout enforces that before it moves USDC. Credit draws a short loan and collects the premium. Insurance holds the reserve and pays the pool back on a default. The deployer still administers the reserve. Credit can only request a payout.

## How the prizes are used

**ENS.** The app does not pin merchant or agent payout addresses. It resolves `ze.opentab.eth`, `billy.ze.opentab.eth`, `diapers.ze.opentab.eth`, `dinner.ze.opentab.eth`, `lacocina.opentab.eth`, and `diapershop.opentab.eth` on Sepolia. Agent names carry an ENSIP-26 `agent-context` record: owner, household, purpose, limits, and Checkout. Shops carry an ENSIP-31 `payment-preference` record: Circle USDC on Sepolia, encoded as ERC-7930. The parent `opentab.eth` has no records. The subnames do.

**Bloxchain.** The household account only runs calls that were registered and whitelisted. The demo has both outcomes on that account. The diaper restock completed. The diaper agent paying La Cocina was rejected inside the account: the outer transaction succeeded, and the inner call failed with "Merchant not allowed for agent".

**Insurance.** A 0.50% premium is collected when a loan opens. Loan 1 was repaid. Loan 2 was marked defaulted after its 60-second term, and the reserve paid 1 USDC back into the credit pool.

The transaction and name links for each of those are in [DEPLOYMENTS.md](./DEPLOYMENTS.md), under Prize evidence.

## Live links

| What | Where |
|------|--------|
| Household | [ze.opentab.eth](https://sepolia.app.ens.domains/ze.opentab.eth) |
| Billy | [billy.ze.opentab.eth](https://sepolia.app.ens.domains/billy.ze.opentab.eth) |
| Diaper agent | [diapers.ze.opentab.eth](https://sepolia.app.ens.domains/diapers.ze.opentab.eth) |
| Dinner agent | [dinner.ze.opentab.eth](https://sepolia.app.ens.domains/dinner.ze.opentab.eth) |
| La Cocina | [lacocina.opentab.eth](https://sepolia.app.ens.domains/lacocina.opentab.eth) |
| Diaper shop | [diapershop.opentab.eth](https://sepolia.app.ens.domains/diapershop.opentab.eth) |
| Allowed payment | [diaper restock](https://sepolia.etherscan.io/tx/0xcc294134c6a34650ca5d841ade1788964698fa99f95478ea74e53474c154b0cc) |
| Rejected payment | [La Cocina blocked](https://sepolia.etherscan.io/tx/0x156d5b6c4317e37c340873607decd966950f4deedbebac17c6d474bfc2425984) |
| Default covered | [insurance payout](https://sepolia.etherscan.io/tx/0xf891369fdb43f7734eb438f5858faf6815b33670e9bb0aede52656b6be76ad13) |
| BasicAccount | [0x99454470…](https://sepolia.etherscan.io/address/0x99454470b56B3d17eC5386cd0eD71822e516C584) |
| Checkout | [0xe795aF34…](https://sepolia.etherscan.io/address/0xe795aF34FFD60190Fa3920f7ec37B3FB2Fc27a89) |

## Run it

The app only reads Sepolia. It needs no private key and no API key.

```bash
cd app
npm install
npm run dev
```

Open http://localhost:3000. The defaults in `app/lib/config.ts` are the v3 contracts. `app/.env.example` lists the same addresses if you want them in the environment. A public Sepolia RPC is the fallback.

Contracts, from `contracts/`:

```bash
forge install
forge test
```

Deployment commands for a later run are in [RUNBOOK.md](./RUNBOOK.md). v3 is already on Sepolia. Do not redeploy it for the demo.

### Vercel

Deploy the `app` directory as a Next.js project. Set the Vercel root directory to `app`. Leave every environment variable empty. The client bundle has public contract addresses and a public RPC, and no secret. `npm run build` is the production build. This repo does not deploy itself.

## AI usage

Coding assistants wrote most of the contracts, the app, and these docs. Daniel Olarte (Ze) directed the product, holds the keys, and ran the deployment from his own machine. The tool log is [AI_USAGE.md](./AI_USAGE.md).

## What was hard

Notes for the ENS and Bloxchain teams are in [FEEDBACK.md](./FEEDBACK.md).
