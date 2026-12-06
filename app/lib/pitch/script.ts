import type { SlideNumber } from './nav'

export type PitchNote = {
  slide: SlideNumber
  title: string
  time: string
  script: string
}

/** Voiceover for the ETHGlobal video. The ranges add up to 3:50. */
export const pitchNotes: PitchNote[] = [
  {
    slide: 1,
    title: 'Title',
    time: '0:00-0:10',
    script: 'This is Open Tab: agentic buy-now-pay-later for migrant families.',
  },
  {
    slide: 2,
    title: 'Fiado, the problem',
    time: '0:10-0:30',
    script: 'In Latin America, the corner store lets families it trusts buy now and pay later. We call it fiado. The money usually arrives from a son or daughter working abroad, and the tab carries the family until it does.',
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
    script: "On the other side are the stores. Corner shops and online merchants join the Open Tab network and accept Lucho directly. They don't need a card terminal, they skip card fees, and they get paid instantly in digital dollars, even when the family is paying later. That's what lets a family's agent replace the card as the way they pay.",
  },
  {
    slide: 6,
    title: 'How a tab works',
    time: '1:25-1:40',
    script: 'When money runs short, Lucho puts it on the tab. The store is paid right away, the tab is insured, and when the family pays back, his score goes up. The change from every purchase goes into savings.',
  },
  {
    slide: 7,
    title: 'Families insure each other',
    time: '1:40-2:00',
    script: "Who covers the risk? Other families. Households pool digital dollars to insure each other's agents. Every tab pays a premium priced by the agent's track record, and that premium is yield for the families in the pool. If an agent defaults, its own collateral is taken first. It's the trust of the corner store, turned into a network.",
  },
  {
    slide: 8,
    title: 'Live demo',
    time: '2:00-3:00',
    script: "Let's see it. I'll ask Lucho on WhatsApp to buy the La Cocina meal and put it on the tab. On the left, every step is a real transaction: the policy check passes, the insurance is quoted, the premium goes into the household pool, the tab opens, the store gets paid, and the round-up goes to savings. On the right, the store sees the order, paid.",
  },
  {
    slide: 9,
    title: 'Lucho invests on Hedera',
    time: '3:00-3:35',
    script: 'Savings shouldn\'t just sit there. On Hedera, Lucho runs a smart DCA. He reads the HBAR price, its 30-day average and how far it is from its high, then decides whether to buy and how much. A fixed guard caps every buy, and every decision, with its reasoning, is posted to a public Hedera topic. Here is his last decision, made by the model and executed on SaucerSwap.',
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
