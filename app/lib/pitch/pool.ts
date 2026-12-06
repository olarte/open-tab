/** Fictional households around one community pool. Names are examples, not real people. */

export const poolRingLabel = 'Families in the same group chat form a pool'

export const poolAvatars = [
  { id: 'rosa', name: 'Familia Rosa', emoji: '\u{1F469}\u{1F3FD}' },
  { id: 'perez', name: 'Familia Pérez', emoji: '\u{1F468}\u{1F3FB}' },
  { id: 'luz', name: 'Familia Luz', emoji: '\u{1F475}\u{1F3FD}' },
  { id: 'dani', name: 'Familia Dani', emoji: '\u{1F3E0}' },
  { id: 'sol', name: 'Familia Sol', emoji: '\u{1F468}\u{1F3FB}\u{200D}\u{1F9B1}' },
  { id: 'mar', name: 'Familia Mar', emoji: '\u{1F467}\u{1F3FD}' },
] as const

export const poolPool = {
  emoji: '🫙🪙',
  title: 'Community pool',
  detail: 'USDC pool, no company in between',
} as const

export const poolClaim = {
  emoji: '🏠✅',
  detail: "A tab goes unpaid? The pool pays the store, after the agent's collateral.",
} as const

export const poolReturn =
  "Premiums the pool doesn't need go back to the families who deposited, so they earn."

export const poolSteps = [
  { n: 1, title: 'Join a pool.', detail: 'Families who know each other.' },
  { n: 2, title: 'Contribute.', detail: 'Pay a premium set by your score, or deposit USDC to insure.' },
  { n: 3, title: 'Get covered.', detail: 'Lucho opens tabs insured by the pool.' },
  { n: 4, title: 'Support each other.', detail: 'If a tab goes unpaid, the pool pays the store.' },
  { n: 5, title: 'Share the upside.', detail: 'Insurers earn the premiums, and paying on time adds +20 and lowers your fee.' },
] as const

export const poolBenefits = [
  { emoji: '👥', text: 'Fair and accessible' },
  { emoji: '💸', text: 'Lower fees than insurers' },
  { emoji: '🤝', text: 'Built on family trust' },
  { emoji: '🌱', text: 'Aligned incentives (on-time payments benefit everyone)' },
] as const
