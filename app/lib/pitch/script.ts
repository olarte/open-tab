import type { SlideNumber } from './nav'

export type PitchNote = {
  slide: SlideNumber
  title: string
  time: string
  script: string
  /** Detail taken off the slide. Shown with the notes, not read as the voiceover. */
  aside?: string
}

/** Voiceover for the ETHGlobal video. The ranges add up to 3:50. */
export const pitchNotes: PitchNote[] = [
  {
    slide: 1,
    title: 'Title',
    time: '0:00-0:10',
    script: 'This is Open Tab: agentic buy-now-pay-later for migrant families.',
    aside: 'The slide is only the name, Agentic Buy-Now-Pay-Later, and ETHGlobal Agentic Markets. Say the migrant-families line here.',
  },
  {
    slide: 2,
    title: 'Fiado, the problem',
    time: '0:10-0:30',
    script: 'In Latin America, the corner store lets families it trusts buy now and pay later. We call it a tab. The money usually arrives from a son or daughter working abroad, and the tab carries the family until it does.',
  },
  {
    slide: 3,
    title: 'Fronte',
    time: '0:30-0:50',
    script: "I'm Daniel, cofounder of Fronte. We're building the financial operating system for migrant families: money in from the US, money out to Colombia and Venezuela, cards for online shopping, and bill payments that keep the household running. Open Tab is the next layer: the family gets an agent, and stores get a way to accept it.",
  },
  {
    slide: 4,
    title: 'Meet Lucho',
    time: '0:50-1:05',
    script: "Meet Lucho, the family's agent. He lives in the family WhatsApp group and has his own name on ENS. He remembers what the house needs, but he can only buy from stores the family approved, inside a budget they set, through the household's smart account.",
  },
  {
    slide: 5,
    title: 'The merchant network',
    time: '1:05-1:25',
    script: "On the other side are the stores. Charlie's and the Neighborhood Store join the Open Tab network and accept Lucho directly. They don't need a card terminal, they skip card fees, and they get paid instantly in digital dollars, even when the family is paying later. That's what lets a family's agent replace the card as the way they pay.",
  },
  {
    slide: 6,
    title: 'How a tab works',
    time: '1:25-1:40',
    script: 'When money runs short, Lucho puts it on the tab. The store is paid right away, the tab is insured, and when the family pays back, his score goes up. The change from every purchase goes into savings.',
  },
  {
    slide: 7,
    title: 'Families insure each other and earn from it',
    time: '1:40-2:00',
    script: 'Families in the same group chat form one pool. No company sits in the middle. A score sets the premium, or a family deposits USDC and insures. If a tab goes unpaid, the pool pays the store after the agent\'s collateral. Unused premiums go back to the families who deposited, so they earn. On time adds 20 and the fee drops.',
    aside: "One title. Six fictional families sit on a dashed ring: Rosa, Pérez, Luz, Dani, Sol, and Mar. They buy cover and deposit USDC into one community pool. There is no company in between. If a tab goes unpaid, the pool pays the store after the agent's collateral. Premiums the pool does not need go back to the families who deposited. Five steps: join, contribute, get covered, support each other, share the upside. Paying on time adds 20 and lowers the fee. Key benefits: fair and accessible, lower fees than insurers, built on family trust, aligned incentives. There is no calculator on the slide. This is a testnet prototype, not an insurance policy. Fee, if asked: 25 bps at 800 and above, 50 at 600, 100 at 400, 200 at 250, and 0 below 250. Max cover is the credit limit times the score, divided by 1000. Premium is the tab times that rate, divided by 10000, with a 1-unit floor when the rate is not zero. If the tab does not fit, the charged premium is zero. A passing premium is added to the pool, which is what the families earn. The contract also requires a registered agent and a pool that can back the tab. One on-time repayment adds 20 to the repayment part of the score. That part stops at 200, and the total stops at 1000. Mechanics, if asked: CasaOlarte is the household on stage. Reyes, Navarro, Duarte, and Salas are other examples. Registered smart accounts deposit USDC, receive shares, and can withdraw what is not locked. setHousehold lets an account in. setAgentAccounts links the household and the vault. The pool holds assets and shares. Premiums are added to assets, so the share value rises. Open cover cannot be withdrawn. The score uses payments, on-time repayment, funding, collateral, and AUM. The premium is 0.25%–2%. A score of 800 or more is 0.25%. Below 250 is uninsurable. Max cover is the credit limit times the score, divided by 1000. Lucho, lucho.casaolarte.opentab.eth, posts his own collateral with depositCollateral, and that is slashed before the pool. quote prices the cover. drawForAgent opens one tab inside the credit limit. payAsAgentWithItem checks the policy and pays the merchant, charlies.opentab.eth, instantly. quoteChange and depositChange send the round-up to RoundUpVault. Credit.repay, then releaseCoverage, raises the score. settleDefault slashes the agent's collateral first. The pool pays only the rest.",
  },
  {
    slide: 8,
    title: 'Live demo',
    time: '2:00-3:00',
    script: "Let's see it. WhatsApp linking is blocked, so I'll ask Lucho in this family chat. I'll ask him to buy the La Cocina meal and put it on the tab. Every step is a real transaction: the policy check passes, the insurance is quoted, the premium goes into the household pool, the tab opens, the store gets paid, and the round-up goes to savings.",
  },
  {
    slide: 9,
    title: 'Lucho invests on Hedera',
    time: '3:00-3:35',
    script: "Savings shouldn't just sit there. The target mix is USDC, SPY, NVDA, AAPL, TSLA, and HBAR. On testnet he holds HBAR and USDC. He even pays for his own thinking: every decision costs a fraction of a cent, paid from his wallet over x402, and it shows up on Hedera next to his trades.",
  },
  {
    slide: 10,
    title: 'Close',
    time: '3:35-3:50',
    script: 'Families already trust each other with credit. We gave that trust to their agent, and let the families earn from it. This is Open Tab.',
  },
]

/** Seconds covered by a "m:ss-m:ss" range. */
export function noteSeconds(time: string): number {
  const match = /^(\d+):(\d{2})-(\d+):(\d{2})$/.exec(time)
  if (!match) return 0
  const start = Number(match[1]) * 60 + Number(match[2])
  const end = Number(match[3]) * 60 + Number(match[4])
  return Math.max(0, end - start)
}

export function notesTotalSeconds(notes: PitchNote[] = pitchNotes): number {
  return notes.reduce((sum, note) => sum + noteSeconds(note.time), 0)
}
