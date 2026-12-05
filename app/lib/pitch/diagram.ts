export type DiagramNode = {
  beat: number
  kicker: string
  title: string
  detail: string
  mark?: string
  ens?: string
}

export const diagramNodes: DiagramNode[] = [
  {
    beat: 1,
    kicker: 'Family',
    title: 'CasaOlarte',
    detail: 'Household smart account and the WhatsApp group.',
    mark: 'Bloxchain',
  },
  {
    beat: 2,
    kicker: 'Companion',
    title: 'Lucho',
    detail: 'Remembers needs, reads purchases, and keeps the budget.',
    ens: 'lucho.casaolarte.opentab.eth',
    mark: 'ENS',
  },
  {
    beat: 3,
    kicker: 'Rules',
    title: 'Policy',
    detail: 'Allow-listed stores, a budget, and a payment cap.',
  },
  {
    beat: 4,
    kicker: 'Buy now, pay later',
    title: 'Open Tab',
    detail: 'Credit pays the merchant now. The family repays later.',
  },
  {
    beat: 5,
    kicker: 'Peer insurance',
    title: 'AgentCover',
    detail: 'Households pool USDC and earn the premiums. The score uses history, collateral, and savings. Collateral is slashed first.',
  },
  {
    beat: 6,
    kicker: 'Spare change',
    title: 'Round-up savings',
    detail: 'Change from each payment, set aside.',
  },
  {
    beat: 7,
    kicker: 'Daily buy',
    title: 'Stock portfolio',
    detail: 'A little of the savings buys tokenized stocks each day.',
    mark: 'Uniswap v3',
  },
]
