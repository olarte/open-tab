/** Fictional households. The same families buy cover and insure each other. */
export const poolFamilies = [
  {
    id: 'rosa',
    name: 'Familia Rosa',
    emoji: '🛡️',
    role: 'Buys cover',
    detail: 'Her score sets the fee.',
    place: { left: '18%', top: '30%' },
  },
  {
    id: 'perez',
    name: 'Familia Pérez',
    emoji: '💵',
    role: 'Deposits USDC',
    detail: 'Earns the premiums back.',
    place: { left: '82%', top: '30%' },
  },
  {
    id: 'dani',
    name: 'Familia Dani',
    emoji: '🏠',
    role: 'Both',
    detail: 'Covers and insures.',
    place: { left: '18%', top: '74%' },
  },
] as const

export const poolStore = {
  id: 'store',
  name: 'The store',
  emoji: '🏪',
  role: 'Payout',
  detail: 'Only if unpaid, after collateral.',
  place: { left: '82%', top: '74%' },
} as const

export const poolFlows = [
  { from: 'rosa', to: 'pool', label: 'Premium' },
  { from: 'dani', to: 'pool', label: 'Premium' },
  { from: 'pool', to: 'perez', label: 'Earnings' },
  { from: 'pool', to: 'store', label: 'If unpaid' },
] as const

export const poolFair = [
  { emoji: '💯', text: 'Score sets the fee' },
  { emoji: '✅', text: 'On time +20, fee drops' },
  { emoji: '📈', text: 'Share grows when they pay' },
] as const

export const poolCaption = 'No insurer in the middle: families cover families, and the premiums stay in the community.'
