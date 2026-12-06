export type DiagramNode = {
  beat: number
  kicker: string
  title: string
  detail: string
  mark?: string
  ens?: string
}

/** One box per click on the “how a tab works” slide. */
export const diagramNodes: DiagramNode[] = [
  {
    beat: 1,
    kicker: 'Ask',
    title: 'Lucho puts it on the tab',
    detail: 'The family agent asks to buy now and pay later.',
    ens: 'lucho.casaolarte.opentab.eth',
  },
  {
    beat: 2,
    kicker: 'Rules',
    title: 'Policy check',
    detail: 'The store is approved, and the amount fits the budget and the cap.',
  },
  {
    beat: 3,
    kicker: 'Cover',
    title: 'The tab is insured',
    detail: 'AgentCover. Households pool USDC. The premium follows the score.',
    mark: 'AgentCover',
  },
  {
    beat: 4,
    kicker: 'Credit',
    title: 'The store is paid now',
    detail: 'Credit opens the tab. The merchant is paid instantly.',
  },
  {
    beat: 5,
    kicker: 'Repay',
    title: 'The family pays back',
    detail: 'The tab closes, and the score goes up.',
  },
  {
    beat: 6,
    kicker: 'Change',
    title: 'Round-up savings',
    detail: 'The spare change from the purchase is saved.',
  },
]
