/** Tools grouped by what they are allowed to touch. Listen mode only gets memory. */
export const toolDomains = {
  spending: ['get_household_status', 'search_products', 'pay_merchant'],
  credit: ['open_tab', 'repay_tab'],
  insurance: ['insurance_status', 'get_insurance_quote', 'get_risk_score'],
  memory: ['remember_need', 'list_needs', 'resolve_need', 'remember_fact', 'recall'],
  history: ['get_purchase_history', 'last_purchase'],
  budgeting: ['spending_summary', 'budget_advice', 'set_savings_goal', 'savings_status'],
  portfolio: ['get_portfolio', 'propose_portfolio', 'set_portfolio', 'roundup_status', 'run_dca'],
  hedera: ['hedera_smart_dca'],
} as const

export const allToolNames = Object.values(toolDomains).flat()

export const chainWriteTools = [
  'pay_merchant',
  'open_tab',
  'repay_tab',
  'set_portfolio',
  'run_dca',
  'hedera_smart_dca',
] as const
