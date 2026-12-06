# AI usage

This project was built with AI coding assistants during ETHGlobal Agentic Markets.
A human, Daniel Olarte (Ze), directed the work, recorded the demo, and is accountable
for the submission. Assistants did not run unsupervised against mainnet or real funds.

## Tools

| Tool | Where used |
| --- | --- |
| Claude Sonnet 4.5 (Cursor Cloud Agent) | Thu Dec 3, 2026 5:12 PM - Repository setup, documentation structure, contract scaffolding |
| Grok 4.7 (Cursor Cloud Agent) | Thu Dec 3, 2026 - v3 contract fixes, per-agent policies, ENS scripts, and the agent UI |
| Grok 4.7 (Cursor Cloud Agent) | Thu Dec 3, 2026 - v3 deployment record, demo screens, README, and sponsor notes |
| Grok 4.7 (Cursor Cloud Agent) | Fri Dec 4, 2026 - Lucho as a real Gateway agent with on-chain tools. Default model is the free Gateway model nvidia/nemotron-3.5-lightning-free |
| Grok 4.7 (Cursor Cloud Agent) | Fri Dec 4, 2026 - AgentCover peer pool, Credit wiring, tests, deploy script, and the insurance page card |
| Grok 4.7 (Cursor Cloud Agent) | Fri Dec 4, 2026 - Lucho harness, family memory, purchase history, budgeting and round-up tools, the savings page, and the WhatsApp bridge |
| Grok 4.7 (Cursor Cloud Agent) | Fri Dec 4, 2026 - Round-up vault, TESTNET MOCK stocks, Uniswap pool script, and the portfolio ABI module |
| Grok 4.7 (Cursor Cloud Agent) | Fri Dec 4, 2026 - AgentCover AUM score from wallets, vault savings, and a capped Uniswap TWAP |
| Grok 4.7 (Cursor Cloud Agent) | Fri Dec 4, 2026 - Wire Lucho to payAsAgentWithItem, RoundUpVault, AgentCover scoreBreakdown, and the daily DCA cron |
| Grok 4.7 (Cursor Cloud Agent) | Fri Dec 4, 2026 - Small catalog items, the live payment-cap banner, AgentCover copy, purchase dates, Blob-backed memory and rate limit, and one busy-model retry |
| Grok 4.7 (Cursor Cloud Agent) | Fri Dec 4, 2026 - Checkout payment logs from the v4 deploy block, tool deadlines so chat does not 504, and hiding the legacy reserve when AgentCover is set |
| Grok 4.7 (Cursor Cloud Agent) | Fri Dec 4, 2026 - WhatsApp bridge QR PNG, group listing without forwarding, and the AgentCover insurance sentence |
| Grok 4.7 (Cursor Cloud Agent) | Sat Dec 5, 2026 - AgentCover deposits limited to registered households, and a script that points the existing Credit at a new pool |
| Grok 4.7 (Cursor Cloud Agent) | Sat Dec 5, 2026 - /demo split screen for the recording, and tab purchases routed through drawForAgent |
| Grok 4.7 (Cursor Cloud Agent) | Sat Dec 5, 2026 - Geist type, color, and local components across every page, including the mobile bottom bar and the stacked demo |
| Grok 4.7 (Cursor Cloud Agent) | Sat Dec 5, 2026 - /pitch opening slides that end on the live demo, with keyboard, hash, and a click-built system diagram |
| Grok 4.7 (Cursor Cloud Agent) | Sat Dec 5, 2026 - Fronte home screen and navy wordmark on the pitch, inverted in dark mode |
| Grok 4.7 (Cursor Cloud Agent) | Sat Dec 5, 2026 - Pitch title shortened to “Agentic buy-now-pay-later”, with the Fronte mark left on slide 2 |
| Grok 4.7 (Cursor Cloud Agent) | Sat Dec 5, 2026 - Hedera Smart DCA: price and volatility sizing, SaucerSwap V1 swap, HCS decision log, /hedera page |
| Grok 4.7 (Cursor Cloud Agent) | Sat Dec 5, 2026 - Hedera ledger retry on a fresh Blob etag, model error in the decision, and HBAR/USD from the mirror node as the size |
| Grok 4.7 (Cursor Cloud Agent) | Sat Dec 5, 2026 - Hedera decision waits 25 seconds, retries the fallback model once, and records who decided on the page and on HCS |
| Grok 4.7 (Cursor Cloud Agent) | Sun Dec 6, 2026 - Ten-slide /pitch for the ETHGlobal video, with presenter notes, the live demo, and Hedera decisions |
| Grok 4.7 (Cursor Cloud Agent) | Sun Dec 6, 2026 - Pitch review: flywheel, protocol diagram, agent-only demo, target portfolio, and an x402 coming-online panel |
| Grok 4.7 (Cursor Cloud Agent) | Sun Dec 6, 2026 - x402-paid Hedera inference for the Smart DCA, with a daily cap and the payment on HCS |

## Files with substantial AI-written code

| Path | What the assistant did | What a human checked |
| --- | --- | --- |
| docs/ai/SPEC.md | Copied product specification | Ze approved spec before coding started |
| docs/ai/DAY1.md | Copied day 1 plan | Ze approved plan before coding started |
| contracts/src/*.sol | Complete contract implementation (Policy, Credit, Insurance, Checkout) | Pending Ze review |
| contracts/test/OpenTab.t.sol | Comprehensive test suite (13 tests, all passing) | Pending Ze review |
| contracts/script/Deploy.s.sol | Sepolia deployment script (Ze's bot will execute) | Pending Ze review |
| app/app/**/*.tsx | Next.js application (family & merchant interfaces, chat) | Pending Ze review |
| app/lib/config.ts | Web3 configuration with env var support | Pending Ze review |
| app/lib/providers.tsx | Wagmi Web3 provider setup | Pending Ze review |
| app/lib/catalog.ts | Mock merchant catalog with 3 diaper shops + restaurant | Pending Ze review |
| app/lib/agent.ts | Billy agent logic for automated purchasing decisions | Pending Ze review |
| app/app/family/chat/page.tsx | Interactive chat interface with demo scenarios | Pending Ze review |
| contracts/src/OpenTabInsurance.sol | Admin role separate from Credit's payout permission; partial payout amount returned | Pending Ze review |
| contracts/src/OpenTabCredit.sol | Pool accounting for partial payouts; configurable loan term | Pending Ze review |
| contracts/src/OpenTabCheckout.sol | Fee-rounding fix, registrar-only merchants, per-agent enforcement | Pending Ze review |
| contracts/src/OpenTabPolicy.sol | Household owner creates and revokes agents with their own limits | Pending Ze review |
| contracts/script/DeployV3.s.sol | v3 deploy and wiring, reads PRIVATE_KEY from the environment | Pending Ze review |
| contracts/script/ConfigureAgents.s.sol | Creates Billy, the diaper agent, and the dinner agent from env | Pending Ze review |
| contracts/test/OpenTab.t.sol | One test for each v3 fix, plus household agent enforcement | Pending Ze review |
| app/lib/bloxchain.ts | Labels a failed Bloxchain inner call as rejected | Pending Ze review |
| app/app/family/activity/page.tsx | Shows those executions in the family app | Pending Ze review |
| app/app/family/agents/page.tsx | Create-agent flow and each agent's spend and status | Pending Ze review |
| app/lib/ens.ts | Live ENS resolution for households, agents, and payment preferences | Pending Ze review |
| app/lib/erc7930.ts | ENSIP-31 / ERC-7930 encoding, checked against the published examples | Pending Ze review |
| scripts/ens/register.ts | Sepolia ENS registration for Ze's bot. Does not run unless --broadcast | Pending Ze review |
| DEPLOYMENTS.md | v3 addresses, ENS names, demo transactions, and prize evidence copied from the deployment record | Pending Ze review |
| app/app/page.tsx | Landing line and the four-stop demo path | Pending Ze review |
| app/app/family/page.tsx | Household view reading agents, spend, loans, reserve, and activity from v3 | Pending Ze review |
| app/app/family/chat/page.tsx | Diaper restock and blocked attempt, with the real Sepolia transactions | Pending Ze review |
| app/app/merchant/page.tsx | One-tap shop setup that reads the ENS payment preference | Pending Ze review |
| app/app/family/insurance/page.tsx | Reserve, premiums, and the covered default | Pending Ze review |
| README.md | Judge-facing rewrite | Pending Ze review |
| FEEDBACK.md | ENS and Bloxchain notes | Pending Ze review |
| app/lib/lucho/chain.ts | Lucho's on-chain reads and Checkout payments | Pending Ze review |
| app/lib/lucho/agent.ts | ToolLoopAgent, system prompt, and tool definitions | Pending Ze review |
| app/app/api/chat/route.ts | Chat route, per-IP limit, Gateway streaming | Pending Ze review |
| app/app/family/chat/page.tsx | Lucho chat UI, including rejected transactions | Pending Ze review |
| contracts/src/AgentCover.sol | Peer pool, funding score, premium tiers, collateral-then-pool default | Pending Ze review |
| contracts/src/IAgentCover.sol | Quote, cover, release, and default interface used by Credit | Pending Ze review |
| contracts/src/OpenTabCredit.sol | Optional drawForAgent path. Legacy draw stays when AgentCover is unset | Pending Ze review |
| contracts/src/OpenTabCheckout.sol | An agent payment uses drawForAgent and reports the payment | Pending Ze review |
| contracts/test/AgentCover.t.sol | Scoring, shares, cover, default, access control, and the Credit path | Pending Ze review |
| contracts/script/DeployAgentCover.s.sol | Fresh stack plus AgentCover. Reads PRIVATE_KEY from the environment and does not broadcast by itself | Pending Ze review |
| app/app/family/insurance/page.tsx | Agent pool card. Hidden behind a zero address until the script is broadcast | Pending Ze review |
| app/lib/agent/** | Harness, persona, tool registry, guardrails, memory store, purchase-log decoder, budget math, and the round-up client | Pending Ze review |
| app/lib/lucho/agent.ts | Re-exports runLucho. The old single-file agent moved into the harness | Pending Ze review |
| app/app/api/chat/route.ts | Web chat now calls runLucho and returns the reply plus tool cards | Pending Ze review |
| app/app/family/chat/page.tsx | Same chat screen, posting the thread to that route | Pending Ze review |
| app/app/api/agent/whatsapp/route.ts | Shared-secret entry for the bridge. Listen mode unless the message names Lucho or is an allowlisted DM | Pending Ze review |
| app/app/family/savings/page.tsx | Round-up and portfolio. Empty until NEXT_PUBLIC_ROUNDUP_VAULT_ADDRESS is set | Pending Ze review |
| app/test/** | Memory store, tool input validation, purchase-log shapes, and WhatsApp auth | Pending Ze review |
| bridge/whatsapp/** | Baileys linked-device bridge. QR in the terminal and in qr.png. `npm run list-groups` prints group ids and does not forward | Pending Ze review |
| app/lib/agent/categories.ts | Payment categories as bytes32 words for payAsAgentWithItem | Pending Ze review |
| app/lib/agent/keeper.ts | Keeper signer for RoundUpVault.dca. Does not log the key | Pending Ze review |
| app/lib/agent/score.ts | AgentCover score arithmetic used when scoreBreakdown is missing | Pending Ze review |
| app/app/api/cron/dca/route.ts | Daily DCA for CasaOlarte, gated by CRON_SECRET | Pending Ze review |
| contracts/src/MockTokenizedStock.sol | TESTNET MOCK ERC20. Supply minted to the deployer | Pending Ze review |
| contracts/src/RoundUpVault.sol | Round-up accounting, portfolio weights, QuoterV2 slippage guard, SwapRouter02 DCA | Pending Ze review |
| contracts/src/OpenTabCheckout.sol | Agent payments can round up. Payment log gains an indexed category and a description | Pending Ze review |
| contracts/test/RoundUp.t.sol | Vault, checkout, and a skippable Sepolia Uniswap fork test | Pending Ze review |
| contracts/script/DeployAgentCover.s.sol | Also deploys RoundUpVault and the four mock stocks | Pending Ze review |
| contracts/script/DeployStockPools.s.sol | Creates the four USDC pools and adds about 6 USDC of liquidity | Pending Ze review |
| app/lib/portfolio.ts | ABIs for the vault, the mock stock, payAsAgentWithItem, and the AUM score views | Pending Ze review |
| contracts/src/AumOracle.sol | 30-minute Uniswap TWAP, spot fallback, and a per-token USDC cap | Pending Ze review |
| contracts/src/AgentCover.sol | AUM score component, aumOf, and scoreBreakdown. AUM is not slashable | Pending Ze review |
| contracts/src/AgentCover.sol | Household registry. Only a registered household account can deposit. Withdrawal stays with existing shares | Pending Ze review |
| contracts/script/RedeployAgentCover.s.sol | Deploys a new AgentCover and calls setAgentCover on the existing Credit. Does not print the key | Pending Ze review |
| app/app/demo/screen.tsx | Full-screen recording page: live Sepolia timeline and the store catalog | Pending Ze review |
| app/lib/agent/tab-intent.ts | “Put it on the tab” selects open_tab so Checkout calls drawForAgent | Pending Ze review |
| contracts/test/AgentCoverAum.t.sol | Cash sources, TWAP versus spot, cap, and score movement | Pending Ze review |
| app/lib/catalog.ts | Added small demo items (meal, pantry staples, diaper sample, wipes) and kept the larger ones | Pending Ze review |
| app/app/cap-banner.tsx | Banner reads GET /api/limits, then NEXT_PUBLIC_MAX_PAYMENT_USDC, then $5 | Pending Ze review |
| app/lib/persist.ts | JSON store: Upstash, then Vercel Blob, then a file. Blob updates use the head() etag and retry a conflict | Pending Ze review |
| app/lib/rate-limit.ts | Chat and WhatsApp sliding window on that store, with the in-memory window as a fallback | Pending Ze review |
| app/lib/agent/retry.ts | One busy-model retry, then AI_GATEWAY_FALLBACK_MODEL. Skips the retry after a transaction was sent | Pending Ze review |
| app/lib/agent/history/scan.ts | Newest-first Checkout log windows of at most 10,000 blocks, from the deploy block | Pending Ze review |
| app/lib/agent/deadline.ts | 12 second tool deadline and a 36 second turn deadline so the chat route answers before 60 seconds | Pending Ze review |
| app/app/globals.css | Geist gray, background, and accent tokens, the type scale, and light and dark from the system setting | Pending Ze review |
| app/components/ui.tsx | Local Button, Badge, Card, Input, Tabs, Note, Status dot, Spinner, Skeleton, and Entity rows | Pending Ze review |
| app/components/shell.tsx | Desktop top nav and a phone bottom bar. Chat and the demo stay full screen | Pending Ze review |
| docs/screenshots/ | Chat, demo, insurance, and shop at a phone width and a desktop width | Pending Ze review |
| app/lib/pitch/nav.ts | Slide and diagram steps for arrows, space, click, and keys 1 to 9 plus 0. The hash keeps the slide | Pending Ze review |
| app/lib/pitch/script.ts | Voiceover text and timings for the ten slides | Pending Ze review |
| app/app/pitch/deck.tsx | Full-screen pitch. Slide 8 is the agent timeline only. N shows notes | Pending Ze review |
| app/app/pitch/diagram.tsx | Six-node tab flywheel that appears one node per click | Pending Ze review |
| docs/screenshots/pitch-*.png | Desktop frames of the ten slides, the diagram fully built, Hedera with live decisions, and presenter notes open | Pending Ze review |
| app/lib/hedera/inference.ts | x402 price, daily cap, fee-reserve check, and the paid-or-baseline decision | Pending Ze review |
| app/lib/hedera/inference-route.ts | x402 resource server: 402, settle, then the Gateway model | Pending Ze review |
| app/app/api/hedera/inference/route.ts | POST /api/hedera/inference | Pending Ze review |
| app/public/pitch/ | Fronte home screen and the navy wordmark used on the opening slides | Pending Ze review |
| app/lib/hedera/ | Testnet config, mirror HBAR/USD sizing, spending guard, SaucerSwap V1 quote and swap, HCS log | Pending Ze review |
| app/app/api/hedera/ | Cron-protected DCA run and a public status read | Pending Ze review |
| app/app/hedera/ | Signals, decision, caps, HashScan swaps, and the mirror-node HCS log | Pending Ze review |
| app/test/hedera-dca.test.ts | Baseline sizing, the spending guard, the V1 selector, and the HCS message | Pending Ze review |

## Prompts and specs in this repo

- docs/ai/SPEC.md (product brief from Ze)
- docs/ai/DAY1.md (day 1 execution plan)
- docs/ai/PROMPTS.md (session prompts - to be added)

## What a human did

- Product decisions, demo script, prize selection (Ze)
- Wallet setup, faucet funding, recorded narration (pending - Ze)
- Review of contracts, allowlists, and the demo path before filming (pending - Ze)
- Final approval of all code before deployment (pending - Ze)
