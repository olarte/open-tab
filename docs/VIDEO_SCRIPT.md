# Open Tab video script

ETHGlobal Agentic Markets. Present from `/pitch`. The voiceover is 3 minutes 50 seconds.

Open `/pitch` full screen. Arrow right, space, or a click advances. Arrow left goes back. Keys 1–9 jump to those slides. Key 0 jumps to slide 10. The hash (`#1`–`#10`) keeps the slide. Press N, or add `?notes=1`, to show the line for the current slide. Notes stay off until then.

## Checklist

- Laptop full screen on `/pitch`. Slide 8 is the agent's timeline and counters, full width. Shrink the window yourself if a phone is mirrored beside it.
- Before slide 8, press Reset view so the timeline is clear. The counters keep running.
- WhatsApp line for the demo: “Lucho, buy the La Cocina meal and put it on the tab.” The catalog name is still La Cocina.
- Optional, on slide 9: “Lucho, invest our savings on Hedera.” The topic list polls every 5 seconds. A new decision fades in at the top.

## 1. Title — 0:00–0:10

This is Open Tab: agentic buy-now-pay-later for migrant families.

## 2. Fiado, the problem — 0:10–0:30

In Latin America, the corner store lets families it trusts buy now and pay later. We call it a tab. The money usually arrives from a son or daughter working abroad, and the tab carries the family until it does.

## 3. Fronte — 0:30–0:50

I'm Daniel, cofounder of Fronte. We're building the financial operating system for migrant families: money in from the US, money out to Colombia and Venezuela, cards for online shopping, and bill payments that keep the household running. Open Tab is the next layer: the family gets an agent, and stores get a way to accept it.

## 4. Meet Lucho — 0:50–1:05

Meet Lucho, the family's agent. He lives in the family WhatsApp group and has his own name on ENS. He remembers what the house needs, but he can only buy from stores the family approved, inside a budget they set, through the household's smart account. He saves the change.

## 5. The merchant network — 1:05–1:25

On the other side are the stores. Charlie's and the Neighborhood Store join the Open Tab network and accept Lucho directly. They don't need a card terminal, they skip card fees, and they get paid instantly in digital dollars, even when the family is paying later. That's what lets a family's agent replace the card as the way they pay.

## 6. How a tab works — 1:25–1:40

Click once per box.

When money runs short, Lucho puts it on the tab. The store is paid right away, the tab is insured, and when the family pays back, his score goes up. The change from every purchase goes into savings.

## 7. Families insure each other and earn from it — 1:40–2:00

The slide is already complete. Do not click through it.

Families who open a tab pay a small premium into one community pool. Their score sets the fee, and paying on time brings it down. Anyone on Fronte can invest in that pool and earn the premiums. The pool pays the store only if a tab goes unpaid, and only after the agent's own collateral.

Off the slide, if asked about the fee: 25 bps at 800 and above, 50 at 600, 100 at 400, 200 at 250, and 0 below 250. Max cover is the credit limit times the score, divided by 1000. Premium is the tab times that rate, divided by 10000, with a 1-unit floor when the rate is not zero. If the tab does not fit, the charged premium is zero. A passing premium is added to the pool. One on-time repayment adds 20, that part stops at 200, and the score stops at 1000.

Off the slide, if asked: CasaOlarte is the household on stage. Reyes, Navarro, Duarte, and Salas are other examples. Registered smart accounts deposit USDC, receive shares, and can withdraw what is not locked. setHousehold lets an account in. setAgentAccounts links the household and the vault. The pool holds assets and shares. Premiums are added to assets, so the share value rises. Open cover cannot be withdrawn. The score uses payments, on-time repayment, funding, collateral, and AUM. The premium is 0.25%–2%. A score of 800 or more is 0.25%. Below 250 is uninsurable. Max cover is the credit limit times the score, divided by 1000. Lucho, lucho.casaolarte.opentab.eth, posts his own collateral with depositCollateral, and that is slashed before the pool. quote prices the cover. drawForAgent opens one tab inside the credit limit. payAsAgentWithItem checks the policy and pays the merchant, charlies.opentab.eth, instantly. quoteChange and depositChange send the round-up to RoundUpVault. Credit.repay, then releaseCoverage, raises the score. settleDefault slashes the agent's collateral first. The pool pays only the rest.

## 8. Live demo — 2:00–3:00

Let's see it. WhatsApp linking is blocked, so I'll ask Lucho in this family chat. I'll ask him to buy the La Cocina meal and put it on the tab.

Pause while it runs.

Every step is a real transaction: the policy check passes, the insurance is quoted, the premium goes into the household pool, the tab opens, the store gets paid, and the round-up goes to savings.

## 9. Lucho invests on Hedera — 3:00–3:35

Savings shouldn't just sit there. The target mix is USDC, SPY, NVDA, AAPL, TSLA, and HBAR. On testnet he holds HBAR and USDC. He even pays for his own thinking: every decision costs a fraction of a cent, paid from his wallet over x402, and it shows up on Hedera next to his trades.

## 10. Close — 3:35–3:50

Families already trust each other with credit. We gave that trust to their agent, and let the families earn from it. This is Open Tab.
