export type DiagramNode = {
  beat: number
  kicker: string
  title: string
  detail: string
}

/** The six steps of a tab, shown together. The last step closes the loop. */
export const diagramNodes: DiagramNode[] = [
  {
    beat: 1,
    kicker: 'Ask',
    title: 'Lucho asks to put it on the tab',
    detail: 'The family agent buys now and pays later.',
  },
  {
    beat: 2,
    kicker: 'Rules',
    title: 'Policy check',
    detail: 'Approved store, inside the budget and the cap.',
  },
  {
    beat: 3,
    kicker: 'Pay',
    title: 'Store paid instantly',
    detail: 'Checkout sends digital dollars to the merchant.',
  },
  {
    beat: 4,
    kicker: 'Cover',
    title: 'Tab insured by households',
    detail: 'AgentCover prices the premium from the score.',
  },
  {
    beat: 5,
    kicker: 'Repay',
    title: 'Family repays, score up',
    detail: 'The tab closes and the track record improves.',
  },
  {
    beat: 6,
    kicker: 'Again',
    title: 'Bigger limit / round-up savings',
    detail: 'Spare change is saved. The loop starts over.',
  },
]

/** Four insurance steps, shown together. The last step closes the loop. */
export const insureNodes: DiagramNode[] = [
  {
    beat: 1,
    kicker: 'Pool',
    title: '🫙 Families pay a small fee',
    detail: 'Into a shared pool.',
  },
  {
    beat: 2,
    kicker: 'Score',
    title: '💯 Score sets the fee',
    detail: '0–1000. 800+ pays 0.25%. Under 250, no cover.',
  },
  {
    beat: 3,
    kicker: 'Repay',
    title: '✅ On time, score +20',
    detail: 'The fee drops.',
  },
  {
    beat: 4,
    kicker: 'Claim',
    title: '🛟 Pool pays the merchant',
    detail: 'If a tab goes unpaid.',
  },
]

/** Every arrow is on once the diagram is showing, including the arrow from the last card back to 1. */
export function diagramArrowOn(toBeat: number, beat: number, closing: boolean): boolean {
  if (closing) return beat >= diagramNodes.length
  return beat >= toBeat
}
