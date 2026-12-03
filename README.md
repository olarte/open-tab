# Open Tab

**ETHGlobal Agentic Markets hackathon prototype**

A family agent that can restock the house and open a tab at a usual restaurant, paying merchants in stablecoins, with on-chain spend rules, a short credit line, and tiny insurance on each loan.

**⚠️ Testnet prototype only.** This is not an offer of credit or insurance. Test funds only on Ethereum Sepolia.

**Work started:** Thursday, December 3, 2026

## Project Status

🚧 **In Progress** - Day 1 development underway

## Repository Structure

```
open-tab/
├── contracts/          # Foundry Solidity contracts
├── app/               # Next.js web application
├── docs/
│   ├── ai/            # AI assistance documentation
│   ├── ONCHAIN.md     # Sepolia transaction log
│   └── DECISIONS.md   # Technical decisions log
└── AI_USAGE.md        # AI usage disclosure
```

## Key Technologies

- **Chain:** Ethereum Sepolia (testnet)
- **Contracts:** Solidity + Foundry
- **Governed Account:** Bloxchain BasicAccount
- **Names:** ENS v2 on Sepolia
- **Frontend:** Next.js + TypeScript + viem + wagmi
- **Agent:** Tool-calling server (model TBD)

## Contracts (Pending Deployment)

- `OpenTabPolicy` - Family spending rules and caps
- `OpenTabCredit` - Short-term lending pool
- `OpenTabInsurance` - Flash insurance reserve
- `OpenTabCheckout` - Merchant payments and fee splits

## Prize Categories

1. **ENS** - Best Integration of AI Agents with ENSv2
2. **Bloxchain** - Best Governed Agentic App
3. **Uniswap** - Build with Uniswap (optional, if swap is implemented)

## Setup

Detailed setup instructions will be added as components are built.

## License

MIT

---

**Team:** Daniel "Ze" Olarte (solo)  
**Event:** ETHGlobal Agentic Markets (Dec 3-6, 2026)
