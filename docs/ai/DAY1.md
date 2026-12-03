# Open Tab — Thursday 3 December 2026 (Day 1)

All times are **Mexico City time**. Hacking starts at **11:00am**. The submission deadline is Sunday 6 December at **11:00am**, so Thursday needs a working skeleton, not a polished app.

## Timeline

- **11:00–11:30am**: Official start, repo, and rules for commits
- **11:30am–1:00pm**: Wallets, Sepolia ETH, and test USDC
- **1:00–3:00pm**: Parallel track A - ENS names (critical for ENS prize)
- **1:00–6:00pm**: Parallel track B - contracts and governed account
- **6:00–9:00pm**: Thin app shell
- **9:00–10:00pm**: End-of-day checkpoints

## Goal by 6:00pm

- `OpenTabPolicy`, `OpenTabCredit`, `OpenTabInsurance`, `OpenTabCheckout` compile, have tests, and are deployed to Sepolia (even if the UI is missing).
- Family `BasicAccount` is minted and its address is in the README.
- Roles exist: Owner (already), Broadcaster, `FAMILY_AGENT`.
- Allowlists include Circle USDC, checkout, credit, the two allowed merchants, and **not** the unknown shop.
- A script or test can show: one successful USDC payment to an allowed payee, and one revert to the unknown shop or over the cap. Save both transaction hashes.

## End-of-day checkpoints

Stop and write `DAY1_LOG.md` in the repo (or a short section in the README) with yes/no:

- [ ] Public (or private-for-now) repo exists under the GitHub account Ze chose, with many small commits, not one dump.
- [ ] `SPEC.md`, `DAY1.md`, and an updated `AI_USAGE.md` are in the repo.
- [ ] Owner, recovery, broadcaster, and agent keys are funded; no secrets in git.
- [ ] MockUSDC minted; Circle USDC received or a fallback plan written.
- [ ] `opentab.eth` (or the backup name) is registered on Sepolia ENSv2 and resolves.
- [ ] At least one merchant subname resolves and has an address record.
- [ ] `payment-preference` is set, or a documented reason it was deferred to Friday morning (ERC-7930 encoder still unverified).
- [ ] Open Tab contracts deployed; addresses listed in the README.
- [ ] Family BasicAccount minted from the official factory; explorer link in the README.
- [ ] Allowed payment tx hash and rejected payment tx hash saved (even if triggered from a script, not the UI).
- [ ] App shell runs locally.

If any box is unchecked, that item is first on Friday 4 December, ahead of new features.
