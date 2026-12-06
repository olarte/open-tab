import { z } from 'zod'

const risk = z.enum(['conservative', 'balanced', 'growth'])

export const toolSchemas = {
  get_household_status: z.object({}),
  search_products: z.object({
    query: z.string().max(120).describe('Product or shop. Empty returns the catalog.'),
  }),
  pay_merchant: z.object({
    merchant: z.string().min(1).max(120).describe('Shop name or ENS name. Use "unknown shop" for the unlisted guardrail.'),
    amount: z.number().positive().max(100).describe('Amount in USDC dollars, for example 1 for $1.'),
    category: z.string().max(40).optional().describe('One of diapers, groceries, utilities, school, health, other. A meal is other.'),
    item: z.string().max(96).optional().describe('Short item description stored on the payment. 96 characters at most.'),
    confirmed: z.boolean().optional().describe('True only after the user confirmed a payment above the review threshold.'),
  }),
  open_tab: z.object({
    merchant: z.string().min(1).max(120),
    amount: z.number().positive().max(100).describe('Amount in USDC dollars. Minimum 1.'),
    category: z.string().max(40).optional(),
    item: z.string().max(96).optional(),
    confirmed: z.boolean().optional(),
  }),
  repay_tab: z.object({
    loanId: z.number().int().positive().optional().describe('Loan id. Omit to repay the household active loan.'),
  }),
  insurance_status: z.object({}),
  get_insurance_quote: z.object({
    amount: z.number().positive().max(100).optional().describe('Tab size in USDC dollars. Defaults to 1.'),
  }),
  get_risk_score: z.object({}),
  remember_need: z.object({
    item: z.string().min(1).max(120),
    category: z.string().min(1).max(40),
    who: z.string().max(80).optional(),
    urgency: z.enum(['low', 'normal', 'high']).optional(),
    source: z.string().max(280).optional(),
  }),
  list_needs: z.object({
    includeResolved: z.boolean().optional(),
  }),
  resolve_need: z.object({
    id: z.string().min(1).max(80).describe('Need id or the item name.'),
  }),
  remember_fact: z.object({
    key: z.string().min(1).max(80).describe('Short label, such as diaper size.'),
    value: z.string().min(1).max(200),
  }),
  recall: z.object({
    query: z.string().max(80).optional().describe('Optional word to match. Empty returns the snapshot.'),
  }),
  get_purchase_history: z.object({
    category: z.string().max(40).optional(),
    limit: z.number().int().min(1).max(20).optional(),
  }),
  last_purchase: z.object({
    category: z.string().max(40).optional(),
    item: z.string().max(120).optional(),
  }).refine((value) => Boolean(value.category?.trim() || value.item?.trim()), {
    message: 'Provide a category or an item.',
  }),
  spending_summary: z.object({}),
  budget_advice: z.object({}),
  set_savings_goal: z.object({
    name: z.string().min(1).max(80),
    targetUsdc: z.number().positive().max(1_000_000),
    note: z.string().max(200).optional(),
  }),
  savings_status: z.object({}),
  get_portfolio: z.object({}),
  propose_portfolio: z.object({
    risk,
  }),
  set_portfolio: z.object({
    risk: risk.optional(),
    weights: z.array(z.object({
      symbol: z.string().min(1).max(16),
      weightBps: z.number().int().min(0).max(10_000),
    })).max(8).optional(),
  }).refine((value) => Boolean(value.risk || (value.weights && value.weights.length > 0)), {
    message: 'Provide a risk level or portfolio weights.',
  }),
  roundup_status: z.object({}),
  run_dca: z.object({}),
  hedera_smart_dca: z.object({
    confirmed: z.boolean().optional().describe('True only after the user says yes, when Hedera approval mode is on.'),
  }),
}

export type ToolName = keyof typeof toolSchemas

export function parseToolInput(
  name: string,
  input: unknown,
): { ok: true; data: unknown } | { ok: false; error: string } {
  const schema = toolSchemas[name as ToolName]
  if (!schema) return { ok: false, error: `Unknown tool ${name}.` }
  const parsed = schema.safeParse(input)
  if (!parsed.success) {
    const message = parsed.error.issues.map((issue) => issue.message).join('; ') || 'Invalid input.'
    return { ok: false, error: message }
  }
  return { ok: true, data: parsed.data }
}
