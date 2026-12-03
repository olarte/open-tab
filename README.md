# Open Tab

**ETHGlobal Agentic Markets hackathon prototype**

A family agent that can restock the house and open a tab at a usual restaurant, paying merchants in stablecoins, with on-chain spend rules, a short credit line, and tiny insurance on each loan.

**⚠️ Testnet prototype only.** This is not an offer of credit or insurance. Test funds only on Ethereum Sepolia.

**Work started:** Thursday, December 3, 2026

## Project Status

✅ **Day 1 Complete** - Contracts and app built, ready for deployment

### What Works
- ✅ All 4 smart contracts implemented and tested (13/13 tests passing)
- ✅ Foundry test suite with comprehensive coverage
- ✅ Next.js web application with family and merchant interfaces
- ✅ Mobile-responsive UI with Tailwind CSS
- ✅ Deployment scripts ready for Sepolia

### Waiting For
- ⏳ Funded Sepolia wallets (owner, recovery, broadcaster, agent)
- ⏳ Contract deployment to Sepolia
- ⏳ Bloxchain BasicAccount mint
- ⏳ ENS parent name registration
- ⏳ Merchant subname registration and records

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

## Contracts (Tested Locally, Ready for Deployment)

- **OpenTabPolicy** - Family spending rules and caps (~180 LOC)
- **OpenTabCredit** - Short-term lending pool (~170 LOC)
- **OpenTabInsurance** - Flash insurance reserve (~110 LOC)
- **OpenTabCheckout** - Merchant payments and fee splits (~260 LOC)

**Tests:** 13/13 passing ✅

```bash
cd contracts
forge test
# Suite result: ok. 13 passed; 0 failed; 0 skipped
```

## Prize Categories

1. **ENS** - Best Integration of AI Agents with ENSv2
2. **Bloxchain** - Best Governed Agentic App
3. **Uniswap** - Build with Uniswap (optional, if swap is implemented)

## Setup

### Contracts

```bash
cd contracts
forge install
forge build
forge test
```

### Web App

```bash
cd app
npm install
npm run dev
# Open http://localhost:3000
```

### Environment Variables

Create `contracts/.env`:
```bash
SEPOLIA_RPC_URL=https://sepolia.infura.io/v3/YOUR_KEY
OPEN_TAB_DEPLOYER_PRIVATE_KEY=0x...
OPEN_TAB_DEPLOYER_ADDRESS=0x96eE81eE8e9d5760c903F0D0448365943d5509ad
ETHERSCAN_API_KEY=YOUR_KEY
```

## Deployment

Ze's bot deploys from its own machine. The commands and environment variables are in [RUNBOOK.md](./RUNBOOK.md). v3 is not on Sepolia until that run finishes. Record the addresses in [DEPLOYMENTS.md](./DEPLOYMENTS.md).

## License

MIT

---

**Team:** Daniel "Ze" Olarte (solo)  
**Event:** ETHGlobal Agentic Markets (Dec 3-6, 2026)
