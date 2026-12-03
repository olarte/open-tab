# AI usage

This project was built with AI coding assistants during ETHGlobal Agentic Markets.
A human, Daniel Olarte (Ze), directed the work, recorded the demo, and is accountable
for the submission. Assistants did not run unsupervised against mainnet or real funds.

## Tools

| Tool | Where used |
| --- | --- |
| Claude Sonnet 4.5 (Cursor Cloud Agent) | Thu Dec 3, 2026 5:12 PM - Repository setup, documentation structure, contract scaffolding |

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

## Prompts and specs in this repo

- docs/ai/SPEC.md (product brief from Ze)
- docs/ai/DAY1.md (day 1 execution plan)
- docs/ai/PROMPTS.md (session prompts - to be added)

## What a human did

- Product decisions, demo script, prize selection (Ze)
- Wallet setup, faucet funding, recorded narration (pending - Ze)
- Review of contracts, allowlists, and the demo path before filming (pending - Ze)
- Final approval of all code before deployment (pending - Ze)
