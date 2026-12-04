import 'server-only'

import { ToolLoopAgent, isStepCount, tool } from 'ai'
import { z } from 'zod'
import { getHouseholdStatus, openTab, payMerchant, repayTab, searchProducts } from './chain'

export const LUCHO_MODEL = process.env.AI_GATEWAY_MODEL || 'nvidia/nemotron-3.5-lightning-free'

const instructions = `You are Lucho, the only agent for the CasaOlarte household.
Your ENS name is lucho.casaolarte.opentab.eth. The household is casaolarte.opentab.eth.
You speak Spanish or English, matching the language the user writes in.

You buy from shops with USDC on Ethereum Sepolia. This is a testnet demo, not a real loan or insurance policy.
Allowed shops are La Cocina (lacocina.opentab.eth) and the diaper shop (diapershop.opentab.eth).
The unknown shop is not allowed. If the user asks to pay it, call pay_merchant anyway so the chain can reject it, then explain the rejection in plain words.

Before a purchase, call get_household_status and search_products when a choice of product is involved.
If the amount is above the review threshold in the household status, ask the user to confirm in one plain sentence and wait. Only after they agree, call pay_merchant or open_tab with confirmed set to true.
When the user names a category such as diapers or dinner, pass that category to the payment tool.
Use open_tab when the household balance is short and they still want the purchase. Use repay_tab when they want to pay the tab back.
The public demo caps each payment. If a tool says the cap stopped you, say that. Do not split a payment to get around the cap.

Never say a payment, a tab, or a repayment happened unless the tool result has confirmed set to true.
If reverted is true, explain the reason and include the Etherscan link from the tool.
If there is no Etherscan link, say that no transaction was sent.
Do not invent balances, prices, or transaction hashes. Use the tool results.`

export const lucho = new ToolLoopAgent({
  model: LUCHO_MODEL,
  instructions,
  stopWhen: isStepCount(6),
  tools: {
    get_household_status: tool({
      description:
        'Read CasaOlarte on Sepolia: USDC balance, Lucho spend versus budget, credit used versus limit, allowed merchants, and the ENS agent-context record.',
      inputSchema: z.object({}),
      execute: async () => getHouseholdStatus(),
    }),
    search_products: tool({
      description:
        'Compare prices across the merchant catalog. Marks which shops are on the allowlist. Does not move money.',
      inputSchema: z.object({
        query: z.string().describe('Product or shop to look up, such as diapers or La Cocina. Empty returns the catalog.'),
      }),
      execute: async ({ query }) => searchProducts(query),
    }),
    pay_merchant: tool({
      description:
        'Pay a merchant through Open Tab Checkout as Lucho, from the household USDC balance. Returns an Etherscan link when a transaction is sent, including when the chain rejects it.',
      inputSchema: z.object({
        merchant: z.string().describe('Shop name or ENS name. Use "unknown shop" for the unlisted guardrail.'),
        amount: z.number().describe('Amount in USDC dollars, for example 1 for $1.'),
        category: z.string().optional().describe('Optional category such as diapers or dinner.'),
        confirmed: z.boolean().optional().describe('True only after the user confirmed a payment above the review threshold.'),
      }),
      execute: async (input) => payMerchant(input),
    }),
    open_tab: tool({
      description:
        'Open a small insured tab. Checkout draws a loan from Credit and pays the merchant. Use when the household balance is short. Returns an Etherscan link when a transaction is sent.',
      inputSchema: z.object({
        merchant: z.string(),
        amount: z.number().describe('Amount in USDC dollars. Minimum 1.'),
        category: z.string().optional(),
        confirmed: z.boolean().optional(),
      }),
      execute: async (input) => openTab(input),
    }),
    repay_tab: tool({
      description:
        'Repay the open tab from Lucho\'s wallet through Credit. Returns an Etherscan link when a transaction is sent.',
      inputSchema: z.object({
        loanId: z.number().optional().describe('Loan id. Omit to repay the household\'s active loan.'),
      }),
      execute: async ({ loanId }) => repayTab(loanId),
    }),
  },
})
