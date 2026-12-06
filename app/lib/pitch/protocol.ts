/** Labels taken from AgentCover, Credit, and Checkout. Display only. */
export const protocolHouseholds = [
  { name: 'CasaOlarte', note: 'On stage' },
  { name: 'Reyes', note: 'Example' },
  { name: 'Navarro', note: 'Example' },
  { name: 'Duarte', note: 'Example' },
  { name: 'Salas', note: 'Example' },
]

export const protocolSteps = [
  { n: 1, title: 'Deposit', detail: 'Registered households deposit USDC and receive shares.' },
  { n: 2, title: 'Quote', detail: 'The agent asks for a tab. quote prices the cover.' },
  { n: 3, title: 'Open', detail: 'Premium enters the pool, drawForAgent opens the tab, the merchant is paid.' },
  { n: 4, title: 'Settle', detail: 'repay releases cover and the score rises, or settleDefault slashes collateral first.' },
]
