# Technical Decisions

This file tracks key technical decisions made during development where the spec was ambiguous or required interpretation.

## December 3, 2026

### Repository Setup

**Decision:** Work directly on `main` branch  
**Rationale:** Fresh hackathon repo, solo developer, no need for feature branches  
**Source:** DAY1.md instructions

**Decision:** Build locally with Sepolia deployment scripts ready  
**Rationale:** Private key not yet available in environment; following spec guidance to "build and test everything locally with scripts ready to run on Sepolia"  
**Impact:** All contracts will be tested with Foundry locally, deployment scripts prepared for when keys are available

**Decision:** Use Foundry for contract development  
**Rationale:** Specified in SPEC.md section 8 (Stack), standard for modern Solidity development  

### Contract Architecture

**Decision:** Four separate contracts (Policy, Credit, Insurance, Checkout)  
**Rationale:** Following SPEC.md section 4 exactly - keeps contracts small and focused  

**Decision:** Policy caps enforced in OpenTab contracts, not Bloxchain  
**Rationale:** SPEC.md 4.1 explicitly states "Bloxchain gates are on/off role switches. They are not dollar caps."  

### Bloxchain Integration

**Decision:** Use Signed Approval path for over-threshold payments  
**Rationale:** Time lock minimum is 1 day, too slow for 72-hour hackathon demo. One Signature path would work but keeping unbounded CONTROLLER_OPERATION off that path as recommended in spec.  

### Testing Strategy

**Decision:** Comprehensive Foundry tests before any Sepolia deployment  
**Rationale:** Test funds are limited, want to ensure contracts work correctly before deploying  

---

## Pending Decisions (Require Ze's Input)

- [ ] Which GitHub account owns the repo: @danielolarte or @olarte?
- [ ] ENS parent name: opentab.eth or backup if unavailable?
- [ ] Include Uniswap integration or drop that prize category?

---

**Last Updated:** Dec 3, 2026
