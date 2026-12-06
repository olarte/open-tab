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

Judges can open the pitch at `/pitch` or talk to Lucho at `/try` without WhatsApp. `/try` calls the same `runLucho` harness as `POST /api/chat` and `POST /api/agent/whatsapp`. A network or session can send 10 messages per 10 minutes, each up to 500 characters. The shared demo budget is 3 chain actions per Mexico City day. Each payment still stops at the existing testnet cap (default $5). When that daily budget is used up, Lucho still answers and points at the last real transactions. He cannot change payees, limits, or keys.

Try it on a phone:

1. Home. One sentence, then CasaOlarte, Lucho, a shop, and the reserve.
2. Household. The name, Lucho's limits once he is registered, the balance, and any open tab.
3. Lucho. Ask what is left, ask him to restock diapers, or ask him to pay the unknown shop and read the rejection.
4. A shop. One tap reads the ENS payment preference.
5. The reserve. Premiums collected and what has been paid out.

## Architecture

Lucho is one harness, `app/lib/agent`. The web chat and WhatsApp both call `runLucho({ channel, householdId, sender, text, history })`. The harness builds the persona, injects a short family-context snapshot, and hands the model a tool registry. Guardrails sit in front of the tools: a public payment cap, and no spending from overheard group chat. Merchant allowlists stay on the contracts. A payment the chain will reject is still sent, so the family can see the transaction.

```mermaid
flowchart TD
  web[Web chat]
  group[WhatsApp family group]
  bridge[bridge/whatsapp Baileys]
  chatRoute["POST /api/chat"]
  waRoute["POST /api/agent/whatsapp"]
  run[runLucho]
  gateway[Vercel AI Gateway]
  tools[Tool registry]
  guard[Guardrails]
  memory[(Memory: Upstash or a local file)]
  chain[Sepolia via viem]
  vault[RoundUpVault when its address is set]

  web --> chatRoute --> run
  group --> bridge --> waRoute --> run
  run --> gateway
  run --> guard --> tools
  tools --> memory
  tools --> chain
  tools --> vault
```

Tools are grouped by domain:

| Domain | Tools |
| --- | --- |
| Spending | `get_household_status`, `search_products`, `pay_merchant` |
| Credit | `open_tab`, `repay_tab` |
| Insurance | `insurance_status` |
| Memory | `remember_need`, `list_needs`, `resolve_need`, `remember_fact`, `recall` |
| History | `get_purchase_history`, `last_purchase` |
| Budget | `spending_summary`, `budget_advice`, `set_savings_goal`, `savings_status` |
| Savings and portfolio | `get_portfolio`, `propose_portfolio`, `set_portfolio`, `roundup_status`, `run_dca` |

Policy stores the household and Lucho's budget, merchant list, and credit cap. Checkout enforces that before it moves USDC. Credit draws a short loan and collects the premium. Insurance holds the reserve. The deployer still administers the reserve. Credit can only request a payout.

Purchase history reads Checkout `PaymentProcessed` logs. The current event has no category. A later event may add a category and an item. Until then Lucho maps the merchant through the product catalog. Diapers are treated as due about every 14 days, groceries every 7, dinner every 3.

Family notes (needs, facts, a savings goal, a portfolio preference) and the chat rate limit use the same store order. Upstash Redis wins when `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are set, or the same pair under the Vercel KV names `KV_REST_API_URL` and `KV_REST_API_TOKEN`. Otherwise a Vercel Blob store is used when `BLOB_READ_WRITE_TOKEN` is set (`@vercel/blob`, private JSON documents). Otherwise notes sit in `app/data/family-memory.json` and the rate limit in `app/data/rate-limit.json`, and in process memory if the file cannot be written. On Vercel the file does not last. A Blob write uses the previous etag and retries once if another instance wrote the same key.

Payments go through `payAsAgentWithItem` with a category word (`diapers`, `groceries`, `utilities`, `school`, `health`, or `other`) and a short item description. Purchase history reads that `PaymentProcessed` log. Older logs, which have no category, still fall back to the shop catalog.

The round-up vault is `RoundUpVault`. `roundup_status` and `get_portfolio` read `savedChange`, `totalDca`, `portfolioOf`, and `holdingsOf` when `NEXT_PUBLIC_ROUNDUP_VAULT_ADDRESS` is set, and otherwise say the vault is not deployed yet. `/family/savings` reads the same views. `set_portfolio` only saves a proposal: `setPortfolio` is the household owner's call. `run_dca` calls `dca` with `ROUNDUP_KEEPER_PRIVATE_KEY`, which is keeper-only and is never logged. A daily Vercel cron hits `GET /api/cron/dca` with `CRON_SECRET` at 15:00 UTC. Token symbols map through `NEXT_PUBLIC_STOCK_TOKENS` (`oAAPL:0x…,oNVDA:0x…,oTSLA:0x…,oSPY:0x…`). A hypothetical mix is `propose_portfolio`: conservative, balanced, or growth, in those four TESTNET MOCK stocks.

`get_insurance_quote` calls `AgentCover.quote`. `get_risk_score` calls `scoreBreakdown` and `aumOf`, and falls back to the public counters when those views are missing. The insurance page shows that breakdown and the pool when `NEXT_PUBLIC_AGENT_COVER_ADDRESS` is set. `open_tab` still pays through Checkout. When Credit's `agentCover` pointer is set, Checkout calls `drawForAgent`.

### WhatsApp

The bridge in [bridge/whatsapp](./bridge/whatsapp/README.md) is a long-running Node process using Baileys (linked device). It is not a Vercel function. It has to run on a machine that stays on.

It listens only to `WHATSAPP_FAMILY_GROUP_JID` (or a group name in `WHATSAPP_FAMILY_GROUP_NAME`), plus direct messages from `WHATSAPP_DM_ALLOWLIST`. Every message is posted to `POST /api/agent/whatsapp` with `BRIDGE_SHARED_SECRET`. In the group, Lucho records needs and does not reply unless the message says "Lucho". A direct message gets a reply only from an allowlisted number. Payments use the same cap as the web chat.

```bash
cd bridge/whatsapp
npm install
cp .env.example .env
npm start
```

Then on the phone: WhatsApp > Linked devices > Link a device, and scan the QR in the terminal. The same code is written to `qr.png`. `npm run list-groups` prints each group's subject and id and does not forward messages. The session is stored in `bridge/whatsapp/auth/`, which is gitignored. The exact steps are in the bridge README.

## Recording `/demo`

Open `/demo` full screen on the laptop. The iPhone mirror sits on the left, so the page leaves 380px clear. `?inset=380` is the default. `?inset=0` uses the full width when the phone is not over the screen. `?since=<block>` starts the log read at that block instead of the latest 500. Later polls only ask for new blocks.

The left side is the live Sepolia timeline for Lucho and CasaOlarte: policy, AgentCover quote, premium into the household pool, the tab, the merchant payment, and the round-up. A reverted payment is a red card. The right side is La Cocina and the diaper shop. A matching payment stamps the item “Bought by Lucho” and adds it to Orders. Reset view clears that screen only. The counters and the log read keep going.

Say “buy the meal and put it on the tab” in WhatsApp. Lucho calls `open_tab`, which sends `payAsAgentWithItem` with credit. Checkout calls `Credit.drawForAgent`, so the quote, the premium, and the tab land in one transaction. The payment cap still applies.

## Opening the video on `/pitch`

`/pitch` is ten slides for the ETHGlobal video. The script, the timings, and the recording checklist are in [docs/VIDEO_SCRIPT.md](docs/VIDEO_SCRIPT.md). The whole voiceover is 3:50. Slide 9's x402 panel reads `inference` from the same public status as `/hedera`.

Arrow right, space, or a click advances. Arrow left goes back. Keys 1 to 9 jump, and 0 jumps to slide 10. The hash (`#1` to `#10`) keeps the slide on refresh. Slide 6 builds the tab flywheel one click at a time. Slide 8 is the agent's live timeline and counters from `/demo`, full width, without the shop list. The standalone `/demo` page is unchanged, including `?inset=380`. Slide 9 reads the same public Hedera status as `/hedera` and shows the target mix beside the live HBAR and USDC. Press N, or open `?notes=1`, for the voiceover of the current slide. Notes stay hidden until then.

The title slide has no Fronte mark. The phone on slide 3 is the Fronte home screen, `app/public/pitch/fronte-home.webp`. The navy wordmark on that slide is `fronte-logo.svg`. In dark mode that mark is inverted so it stays readable.

## Hedera: Smart DCA agent

Lucho can buy USDC with HBAR on Hedera testnet. This is separate from the Sepolia round-up vault. The page is `/hedera`. In chat, “Lucho, invest our savings on Hedera” calls `hedera_smart_dca`.

**Decision.** The size comes from the real HBAR/USD rate on the mirror node, `GET /api/v1/network/exchangerate`. That route returns the rate at one timestamp, so the 7 day and 30 day averages are daily samples of it. From those samples Lucho gets the spot, the two averages, a drawdown, and the daily volatility. The SaucerSwap pool is the place the swap executes, and the router quote is the slippage check. Pool 91’s conversion rate is shown next to the decision and is not used to size the buy. Testnet pool liquidity and prices are synthetic.

The baseline is deterministic. It starts at 25% of the amount it is allowed to size (the per-buy cap, or less if the wallet or the daily room is smaller). It buys more when HBAR/USD is below its 30 day average, up to double at 20% under. It buys less as the rate rises, and skips at 15% or more above the average. Volatility of about 4% halves the buy. About 8% cuts it to a quarter. A drawdown of 25% or more adds 10%. The model is the decider. It sees that baseline and the caps in a short JSON prompt, and may deviate. The reasoning has to say why. The call waits 25 seconds. A timeout or any other error tries `AI_GATEWAY_FALLBACK_MODEL` once. The baseline is used only when both fail, and `modelError` says why. `decidedBy` and `modelName` are on the response, the HCS message, and the page.

**x402.** When `X402_PAY_TO_ACCOUNT` is set, Lucho pays for that model call from his own Hedera testnet account before the model runs. `POST /api/hedera/inference` is an x402 v2 resource (`@x402/core` and `@x402/hedera`, scheme `exact`, network `hedera:testnet`). The price is `X402_INFERENCE_PRICE_TINYBARS` (default `1000000`, which is 0.01 HBAR) of asset `0.0.0`. The facilitator is `X402_FACILITATOR_URL`, default `https://x402.org/facilitator`. If that facilitator does not answer `GET /supported` with an exact Hedera testnet fee payer, the route tries `https://api.testnet.blocky402.com`. The fee payer is copied from that response. It is not a constant in this repo. The route verifies the payment, settles it, and only then calls the same Gateway model, timeout, and fallback the DCA uses. The JSON result includes the decision and the settlement transaction id. The DCA signs with `@x402/hedera`'s client signer and `HEDERA_LUCHO_PRIVATE_KEY`. That key stays on the server. A separate daily cap, `X402_DAILY_INFERENCE_CAP_TINYBARS` (default ten calls at the current price), is checked before anything is signed, and the payment is refused when the HBAR left above `HEDERA_FEE_RESERVE_HBAR` is less than the price. The swap caps are unchanged. If the payment or the facilitator fails, the run uses the baseline and `modelError` says why. It does not call the model for free. The only unpaid model calls are a dry run and a server with no payee account. `?dry=1` skips the paywall and marks the decision `unpaid (dry run)`. Each settled payment is stored on the DCA ledger (transaction id, amount, payee) and copied into the HCS decision message. `/api/hedera/status` exposes the count, the total, and the latest HashScan link as `inference`. Slide 9 and `/hedera` show dashes and “Coming online” until a payee is set or a payment exists. With a payee and no payments yet, the count is 0.

**Guard.** The model’s JSON is `{action, token, amountIn, maxSlippageBps, confidence, reasoning, signals_used}`. A deterministic guard then runs. The token must be USDC. The action must be buy or skip. A buy with no price is a skip. Amounts above the per-buy cap, the remaining daily cap, or the savings on hand are clamped down. Anything left under 0.1 HBAR is a skip. Slippage is clamped to the configured cap, and never above 10%. The default caps are 0.5 HBAR per buy and 2 HBAR per day, because the testnet balance is small. `HEDERA_DCA_REQUIRE_APPROVAL=1` posts the decision and waits. The page Approve button, or a second tool call with `confirmed: true`, sends it. The default is to send automatically inside the caps. A pending yes expires after 30 minutes.

**Swap.** SaucerSwap V1 router `0.0.19264` (`0x0000000000000000000000000000000000004b40`). The call is Uniswap V2 `swapExactETHForTokens(amountOutMin, path, to, deadline)` with path WHBAR `0.0.15058` → USDC `0.0.5449`. The app sends it with viem. Hashio’s relay takes `value` in 18-decimal weibars and the contract sees tinybars, so `value` is tinybars times 10^10. The quote is `getAmountsOut` on the same router. A checked quote of 1 HBAR returned about 2.45 USDC, in line with the earlier 2.447224 USDC fill. The V1 pair is `0.0.2661044`. USDC on Lucho’s account is already associated. Pool 91 is a different USDC/HBAR pool. Its latest conversion close is recorded as `poolSpot` so the synthetic rate stays visible, and it is not the fill price.

**Log.** After the decision, one JSON line goes to HCS topic `0.0.11752271` with `TopicMessageSubmitTransaction`. The keys match the smoke message already on that topic (`v`, `agent`, `action`, `venue`, `hbarIn`, `tokenOut`, `amountOut`, `tx`) and add `signals`, `decision`, `reasoning`, and `guard`. A paid inference also adds `inference` (`status`, `tx`, `tinybar`, `payTo`). `signals` carries the HBAR/USD series and `poolSpot`. `DRY_RUN=1`, or a missing key, computes the decision and the quote and does not send the swap or the HCS message. A dry run does not pay for inference. A ledger write that fails after that does not turn the response into an error: the HTTP status stays 200 and `ledgerSaved` is false.

**Verify on HashScan.** Account [0.0.11752243](https://hashscan.io/testnet/account/0.0.11752243) (`0x381c143ddd3fa36b1816642c70f836dd3f162370`). Topic [0.0.11752271](https://hashscan.io/testnet/topic/0.0.11752271). Router [0.0.19264](https://hashscan.io/testnet/contract/0.0.19264). A swap hash opens at `https://hashscan.io/testnet/transaction/<hash>`. The `/hedera` page reads the topic back from the mirror node. `?slide=1` enlarges the decision for a recording.

One live decision and swap, with the server already running and the key set:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/hedera/dca
```

Quote and decision only, even when `DRY_RUN` is unset:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" "http://localhost:3000/api/hedera/dca?dry=1"
```

Approve a decision that is waiting:

```bash
curl -X POST -H "Authorization: Bearer $CRON_SECRET" -H "content-type: application/json" -d '{"approve":true}' http://localhost:3000/api/hedera/dca
```

`/api/hedera/status` is public and does not swap. The daily cron is `0 16 * * *` UTC, beside the Sepolia keeper at 15:00 UTC.

Env: `HEDERA_NETWORK`, `HEDERA_JSON_RPC_URL`, `HEDERA_MIRROR_URL`, `HEDERA_CHAIN_ID`, `HEDERA_API_URL`, `HEDERA_ROUTER_ID`, `HEDERA_WHBAR_TOKEN_ID`, `HEDERA_USDC_TOKEN_ID`, `HEDERA_USDC_DECIMALS`, `HEDERA_V1_POOL_ID`, `HEDERA_CANDLE_POOL_ID`, `HEDERA_LUCHO_ACCOUNT_ID`, `HEDERA_LUCHO_EVM_ADDRESS`, `HEDERA_LUCHO_PRIVATE_KEY` (server only), `HEDERA_DCA_TOPIC_ID`, `HEDERA_MAX_BUY_HBAR`, `HEDERA_MAX_DAY_HBAR`, `HEDERA_MONTHLY_BUDGET_HBAR`, `HEDERA_MAX_SLIPPAGE_BPS`, `HEDERA_FEE_RESERVE_HBAR`, `HEDERA_AVAILABLE_HBAR`, `HEDERA_DCA_REQUIRE_APPROVAL`, `HEDERA_WEIBAR_PER_TINYBAR`, `DRY_RUN`, `X402_PAY_TO_ACCOUNT`, `X402_FACILITATOR_URL`, `X402_INFERENCE_PRICE_TINYBARS`, `X402_DAILY_INFERENCE_CAP_TINYBARS`, plus the existing `CRON_SECRET`, `AI_GATEWAY_MODEL`, and `AI_GATEWAY_FALLBACK_MODEL`. Public ids above are the defaults. Only the key has to be set for a live swap. Inference stays on the direct model call until `X402_PAY_TO_ACCOUNT` is set. Do not put the key in the repo.

**Extra credit**

- Pays for its own inference over x402 on Hedera testnet. Every decision is a settled HBAR payment from Lucho's account to a separate inference account, then a Gateway call, then an HCS line that carries the payment next to the trade.

## How the prizes are used

**ENS.** The app resolves `casaolarte.opentab.eth`, `lucho.casaolarte.opentab.eth`, `lacocina.opentab.eth`, and `diapershop.opentab.eth`. It does not pin those payout addresses. Lucho's name is meant to carry an ENSIP-26 `agent-context` record, and the shops carry an ENSIP-31 `payment-preference` for Circle USDC on Sepolia. The parent `opentab.eth` has no records.

**Bloxchain.** The earlier household wallet is a BasicAccount. Allowed and rejected executions from that account are in the historical section of [DEPLOYMENTS.md](./DEPLOYMENTS.md). Lucho's chat uses Checkout directly: a payment that breaks policy is still broadcast, and the revert reason comes back with the transaction link.

**Insurance.** The live demo still draws into the simple reserve. The next contract is AgentCover. Registered households pool USDC to insure each other's agents and earn the premiums. A household is the BasicAccount that calls `deposit`, not the owner's key. Lucho's premium depends on a public score: his payments, on-time loans, how fully the household tops up his wallet against the monthly budget, and collateral he posts. A score under 250 is uninsurable. On a default his collateral pays first and the pool covers the rest. A fresh stack is `contracts/script/DeployAgentCover.s.sol`. Replacing only the pool on the existing Credit is `contracts/script/RedeployAgentCover.s.sol`.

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

`LUCHO_PRIVATE_KEY` is set on the Vercel project for production and preview. It is a test Sepolia key. Do not commit it. The default `NEXT_PUBLIC_LUCHO_ADDRESS` is `0xe2e75fF834e4a93A50452e4fa6531fe050aB73Eb`. Do not set an OpenAI or Anthropic key. Optional: `AI_GATEWAY_MODEL`, `AI_GATEWAY_FALLBACK_MODEL` (one extra attempt after the primary model returns a busy 502), `MAX_PAYMENT_USDC` (default 5, hard ceiling 100), `NEXT_PUBLIC_MAX_PAYMENT_USDC` (banner fallback before `/api/limits` answers; the server uses it only when `MAX_PAYMENT_USDC` is unset), `NEXT_PUBLIC_SEPOLIA_RPC_URL` (tried first; public Sepolia RPCs are the fallback), `NEXT_PUBLIC_CHECKOUT_DEPLOY_BLOCK` (payment logs start here; v4 Checkout `0x539126BE40ecb7178A229594957fE31bd112964E` defaults to block 12271524).

Memory and the chat rate limit: `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`, or `KV_REST_API_URL` and `KV_REST_API_TOKEN`, or `BLOB_READ_WRITE_TOKEN`. Optional `FAMILY_MEMORY_PATH` and `RATE_LIMIT_PATH`. Round-up: `NEXT_PUBLIC_ROUNDUP_VAULT_ADDRESS`, `NEXT_PUBLIC_STOCK_TOKENS` (`oAAPL:0x…,oNVDA:0x…,oTSLA:0x…,oSPY:0x…`), and `ROUNDUP_KEEPER_PRIVATE_KEY` for `dca`. The daily cron needs `CRON_SECRET`. Insurance score: `NEXT_PUBLIC_AGENT_COVER_ADDRESS`. WhatsApp: `BRIDGE_SHARED_SECRET` on the app, and the bridge variables in [bridge/whatsapp/.env.example](./bridge/whatsapp/.env.example).

`npm test` in `app/` checks the memory store, tool inputs, and the WhatsApp route's shared secret.

The route allows 8 messages from one IP in 10 minutes. One payment cannot exceed the cap. A payment inside the cap that the contract rejects is still sent, and the chat shows the transaction.

## AI usage

Coding assistants wrote most of the contracts, the app, and these docs. Daniel Olarte (Ze) directed the product, holds the keys, and runs anything that spends. The tool log is [AI_USAGE.md](./AI_USAGE.md).

## What was hard

Notes for the ENS and Bloxchain teams are in [FEEDBACK.md](./FEEDBACK.md).
