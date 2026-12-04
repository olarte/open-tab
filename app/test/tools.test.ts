import assert from 'node:assert/strict'
import { test } from 'node:test'
import { budgetAdvice } from '../lib/agent/budget-math'
import { checkPaymentUnits, mentionsLucho, resolveMode } from '../lib/agent/guardrails'
import { allToolNames, toolDomains } from '../lib/agent/registry'
import { parseToolInput, toolSchemas } from '../lib/agent/schemas'
import { allocationError, proposeAllocation } from '../lib/agent/vault-abi'
import { scoreFromCounts } from '../lib/agent/score'

test('every registered tool has a schema', () => {
  assert.deepEqual([...allToolNames].sort(), Object.keys(toolSchemas).sort())
  for (const name of toolDomains.memory) {
    assert.equal((toolDomains.spending as readonly string[]).includes(name), false)
  }
})

test('tool inputs reject empty needs, bad urgency, and unpaid amounts', () => {
  assert.equal(parseToolInput('remember_need', { item: 'diapers', category: 'diapers' }).ok, true)
  assert.equal(parseToolInput('remember_need', { item: '', category: 'diapers' }).ok, false)
  assert.equal(parseToolInput('remember_need', { item: 'diapers', category: 'diapers', urgency: 'asap' }).ok, false)
  assert.equal(parseToolInput('pay_merchant', { merchant: 'La Cocina', amount: 1 }).ok, true)
  assert.equal(parseToolInput('pay_merchant', { merchant: 'La Cocina', amount: 0 }).ok, false)
  assert.equal(parseToolInput('pay_merchant', { merchant: '', amount: 1 }).ok, false)
  assert.equal(parseToolInput('last_purchase', {}).ok, false)
  assert.equal(parseToolInput('last_purchase', { category: 'diapers' }).ok, true)
  assert.equal(parseToolInput('propose_portfolio', { risk: 'balanced' }).ok, true)
  assert.equal(parseToolInput('propose_portfolio', { risk: 'yolo' }).ok, false)
  assert.equal(parseToolInput('set_portfolio', {}).ok, false)
  assert.equal(parseToolInput('not_a_tool', {}).ok, false)
})

test('the payment cap stops six dollars and allows one', () => {
  const over = checkPaymentUnits(6_000000n)
  assert.equal(over.ok, false)
  if (!over.ok) assert.match(over.summary, /caps one payment/)
  assert.equal(checkPaymentUnits(1_000000n).ok, true)
  assert.equal(checkPaymentUnits(0n).ok, false)
})

test('a family group message stays quiet unless it names Lucho', () => {
  assert.equal(mentionsLucho('Oye Lucho, paga $1'), true)
  assert.equal(mentionsLucho('luchoso'), false)
  assert.equal(resolveMode({ channel: 'whatsapp', isGroup: true, text: 'se acabaron los pañales' }), 'listen')
  assert.equal(resolveMode({ channel: 'whatsapp', isGroup: true, text: 'Lucho, abre un tab' }), 'reply')
  assert.equal(resolveMode({ channel: 'web', text: 'hola' }), 'reply')
  assert.equal(resolveMode({ channel: 'whatsapp', isGroup: true, text: 'Lucho', requested: 'listen' }), 'listen')
})

test('portfolio weights are a complete hypothetical mix', () => {
  for (const risk of ['conservative', 'balanced', 'growth'] as const) {
    const rows = proposeAllocation(risk)
    assert.equal(rows.reduce((sum, row) => sum + row.weightBps, 0), 10_000)
    assert.equal(allocationError(rows), null)
  }
  assert.match(allocationError([{ symbol: 'oSPY', weightBps: 1000 }]) ?? '', /100%/)
  const symbols = proposeAllocation('balanced').map((row) => row.symbol).sort()
  assert.deepEqual(symbols, ['oAAPL', 'oNVDA', 'oSPY', 'oTSLA'])
})

test('the score formula matches the AgentCover breakdown', () => {
  const plain = scoreFromCounts({
    initial: 500n,
    paymentCount: 0n,
    paymentVolume: 0n,
    repaidOnTime: 0n,
    repaidLate: 0n,
    defaults: 0n,
    monthsSeen: 0n,
    monthsFundedOnTime: 0n,
    collateral: 0n,
    assets: 0n,
    creditLimit: 40_000000n,
  })
  assert.equal(plain.total, 500n)
  const covered = scoreFromCounts({ ...plain, initial: 500n, assets: 40_000000n, creditLimit: 40_000000n, paymentCount: 0n, paymentVolume: 0n, repaidOnTime: 0n, repaidLate: 0n, defaults: 0n, monthsSeen: 0n, monthsFundedOnTime: 0n, collateral: 0n })
  assert.equal(covered.aum, 58n)
  assert.equal(covered.total, 558n)
})

test('budget advice names an overrun', () => {
  const text = budgetAdvice({
    monthSpendUsd: 220,
    monthlyBudgetUsd: 200,
    categories: [{ category: 'dinner', usd: 80 }],
    openNeeds: ['diapers'],
    due: ['diapers (last purchase 16 days ago, usual every 14)'],
    savingsGoal: { name: 'emergency', targetUsdc: 50 },
  })
  assert.match(text, /over the policy budget/)
  assert.match(text, /diapers/)
  assert.match(text, /emergency/)
})
