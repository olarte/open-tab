import assert from 'node:assert/strict'
import test from 'node:test'
import { diagramArrowOn, diagramNodes } from '../lib/pitch/diagram'
import { poolArrows, poolCaption, poolCollateral, poolNodes, poolPayout, poolTitle } from '../lib/pitch/pool'
import { actualSplit, targetPortfolio } from '../lib/pitch/portfolio'
import { formatBps, premiumBps, quotePolicy, scoreAfterOneOnTimeRepayment, usdcUnits } from '../lib/pitch/cover'
import { protocolSteps } from '../lib/pitch/protocol'
import { DIAGRAM_BEATS, DIAGRAM_SLIDE, INSURE_SLIDE, advancePitch, inputFromKey, slideFromHash, SLIDE_COUNT, typingBlocksPitchKeys, type PitchState } from '../lib/pitch/nav'
import { scoreFromCounts } from '../lib/agent/score'
import { noteSeconds, notesTotalSeconds, pitchNotes } from '../lib/pitch/script'
import { balancesFromAccount } from '../lib/hedera/units'
import { liveLabel } from '../components/live'

const start: PitchState = { slide: 1 }

test('the live mark counts seconds since the last successful update', () => {
  assert.equal(liveLabel(1_000, 1_000), 'live · updated 0s ago')
  assert.equal(liveLabel(1_000, 6_400), 'live · updated 5s ago')
  assert.equal(liveLabel(8_000, 1_000), 'live · updated 0s ago')
})

test('hash 1 to 10 selects a slide and anything else does not', () => {
  assert.equal(slideFromHash('#1'), 1)
  assert.equal(slideFromHash('#9'), 9)
  assert.equal(slideFromHash('#10'), 10)
  assert.equal(slideFromHash(' #6 '), 6)
  assert.equal(slideFromHash(''), null)
  assert.equal(slideFromHash('#0'), null)
  assert.equal(slideFromHash('#11'), null)
  assert.equal(slideFromHash('#01'), null)
})

test('typing in a field blocks pitch shortcuts', () => {
  assert.equal(typingBlocksPitchKeys({ tagName: 'INPUT' }), true)
  assert.equal(typingBlocksPitchKeys({ tagName: 'textarea' }), true)
  assert.equal(typingBlocksPitchKeys({ tagName: 'SELECT' }), true)
  assert.equal(typingBlocksPitchKeys({ tagName: 'DIV', isContentEditable: true }), true)
  assert.equal(typingBlocksPitchKeys({ tagName: 'BUTTON' }), false)
  assert.equal(typingBlocksPitchKeys({ tagName: 'DIV' }), false)
  assert.equal(typingBlocksPitchKeys(null), false)
})

test('arrow right, space, and arrow left map to next and back', () => {
  assert.equal(inputFromKey('ArrowRight'), 'next')
  assert.equal(inputFromKey(' '), 'next')
  assert.equal(inputFromKey('Spacebar'), 'next')
  assert.equal(inputFromKey('ArrowLeft'), 'back')
  assert.equal(inputFromKey('1'), 1)
  assert.equal(inputFromKey('9'), 9)
  assert.equal(inputFromKey('0'), 10)
  assert.equal(inputFromKey('n'), null)
  assert.equal(inputFromKey('N'), null)
  assert.equal(inputFromKey('ArrowDown'), null)
  assert.equal(inputFromKey('Enter'), null)
})

test('next and back move one whole slide, including the tab and insurance slides', () => {
  let state = start
  for (let slide = 2; slide <= SLIDE_COUNT; slide += 1) {
    state = advancePitch(state, 'next')
    assert.deepEqual(state, { slide })
  }
  assert.deepEqual(advancePitch({ slide: SLIDE_COUNT }, 'next'), { slide: SLIDE_COUNT })
  assert.deepEqual(advancePitch({ slide: DIAGRAM_SLIDE }, 'next'), { slide: INSURE_SLIDE })
  assert.deepEqual(advancePitch({ slide: INSURE_SLIDE }, 'next'), { slide: 8 })
  assert.deepEqual(advancePitch(start, 'back'), start)
  assert.deepEqual(advancePitch({ slide: INSURE_SLIDE }, 'back'), { slide: DIAGRAM_SLIDE })
  assert.deepEqual(advancePitch({ slide: DIAGRAM_SLIDE }, 'back'), { slide: 5 })
  assert.deepEqual(advancePitch({ slide: 8 }, 'back'), { slide: INSURE_SLIDE })
})

test('the policy quote uses the AgentCover rate, cover, and premium rules', () => {
  const quote = quotePolicy({ score: 640, amount: usdcUnits(80), creditLimit: usdcUnits(200) })
  assert.equal(quote.insurable, true)
  assert.equal(quote.rateBps, 50)
  assert.equal(formatBps(quote.rateBps), '0.50%')
  assert.equal(quote.premium, 400000n)
  assert.equal(quote.maxCover, 128_000000n)
  assert.equal(quote.covered, usdcUnits(80))
  assert.equal(quote.toPool, quote.premium)

  assert.equal(premiumBps(249), 0)
  assert.equal(premiumBps(250), 200)
  assert.equal(premiumBps(399), 200)
  assert.equal(premiumBps(400), 100)
  assert.equal(premiumBps(599), 100)
  assert.equal(premiumBps(600), 50)
  assert.equal(premiumBps(799), 50)
  assert.equal(premiumBps(800), 25)
  assert.equal(premiumBps(1000), 25)

  const blocked = quotePolicy({ score: 200, amount: usdcUnits(80), creditLimit: usdcUnits(200) })
  assert.equal(blocked.insurable, false)
  assert.equal(blocked.rateBps, 0)
  assert.equal(blocked.premium, 0n)
  assert.equal(blocked.covered, 0n)
  assert.equal(blocked.toPool, 0n)

  const over = quotePolicy({ score: 640, amount: usdcUnits(200), creditLimit: usdcUnits(200) })
  assert.equal(over.insurable, false)
  assert.equal(over.maxCover, 128_000000n)
  assert.equal(over.premium, 0n)
  assert.equal(over.toPool, 0n)

  const dust = quotePolicy({ score: 800, amount: 1n, creditLimit: usdcUnits(1) })
  assert.equal(dust.insurable, true)
  assert.equal(dust.premium, 1n)

  assert.deepEqual(scoreAfterOneOnTimeRepayment(640), { score: 660, added: 20 })
  assert.deepEqual(scoreAfterOneOnTimeRepayment(990), { score: 1000, added: 10 })
  assert.deepEqual(scoreAfterOneOnTimeRepayment(1000), { score: 1000, added: 0 })

  const counts = {
    initial: 500n,
    paymentCount: 0n,
    paymentVolume: 0n,
    repaidLate: 0n,
    defaults: 0n,
    monthsSeen: 0n,
    monthsFundedOnTime: 0n,
    collateral: 0n,
    assets: 0n,
    creditLimit: 40_000000n,
  }
  const before = scoreFromCounts({ ...counts, repaidOnTime: 0n })
  const after = scoreFromCounts({ ...counts, repaidOnTime: 1n })
  assert.equal(after.total - before.total, 20n)
  const capped = scoreFromCounts({ ...counts, repaidOnTime: 10n })
  const still = scoreFromCounts({ ...counts, repaidOnTime: 11n })
  assert.equal(capped.loans, 200n)
  assert.equal(still.total, capped.total)
})

test('number keys jump, and the current slide stays put', () => {
  assert.deepEqual(advancePitch({ slide: DIAGRAM_SLIDE }, 1), { slide: 1 })
  assert.deepEqual(advancePitch(start, 10), { slide: 10 })
  const diagram: PitchState = { slide: DIAGRAM_SLIDE }
  assert.equal(advancePitch(diagram, DIAGRAM_SLIDE), diagram)
  assert.deepEqual(advancePitch({ slide: 10 }, DIAGRAM_SLIDE), { slide: DIAGRAM_SLIDE })
})

test('the diagram has six cards and closes as a loop', () => {
  assert.equal(diagramNodes.length, DIAGRAM_BEATS)
  assert.deepEqual(diagramNodes.map((node) => node.beat), [1, 2, 3, 4, 5, 6])
  assert.match(diagramNodes[0].title, /Lucho asks/)
  assert.match(diagramNodes[5].title, /round-up savings/)
  assert.equal(diagramArrowOn(2, 1, false), false)
  assert.equal(diagramArrowOn(2, 2, false), true)
  assert.equal(diagramArrowOn(6, 6, false), true)
  assert.equal(diagramArrowOn(1, 5, true), false)
  assert.equal(diagramArrowOn(1, 6, true), true)
})

test('the pool is a Fronte investment, not a circle of friends', () => {
  assert.equal(poolTitle, 'Families insure each other and earn from it')
  assert.equal(poolNodes.families.title, 'Families with a tab')
  assert.match(poolNodes.families.detail, /premium/)
  assert.equal(poolNodes.pool.detail, 'USDC, onchain.')
  assert.match(poolNodes.investors.title, /Fronte/)
  assert.match(poolNodes.investors.detail, /Deposit USDC/)
  assert.equal(poolArrows.premium, 'premium')
  assert.equal(poolArrows.earnings, 'earnings')
  assert.match(poolPayout, /unpaid/)
  assert.match(poolCollateral, /collateral/)
  assert.match(poolCaption, /not an insurance company/)
  const script = pitchNotes[6].script
  assert.match(script, /Fronte/)
  assert.match(script, /premium/)
  assert.match(script, /collateral/)
  assert.equal(script.toLowerCase().includes('group chat'), false)
  assert.equal(script.toLowerCase().includes('know each other'), false)
  assert.equal(script.toLowerCase().includes('family trust'), false)
  assert.equal(script.toLowerCase().includes('friend'), false)
  assert.equal(script.toLowerCase().includes('compañ'), false)
  assert.equal(pitchNotes[6].title, poolTitle)
})

test('the target mix is 100 percent and live assets split by the HBAR price', () => {
  assert.equal(targetPortfolio.reduce((sum, slice) => sum + slice.pct, 0), 100)
  const split = actualSplit(5, 5, 0.1)
  assert.ok(split)
  assert.equal(split.hbarPct + split.usdcPct, 100)
  assert.equal(Math.round(split.hbarPct), 9)
  assert.equal(actualSplit(1, 1, 0), null)
})

test('the protocol steps name deposit, quote, open, and settle', () => {
  assert.deepEqual(protocolSteps.map((step) => step.n), [1, 2, 3, 4])
  assert.match(protocolSteps.map((step) => step.detail).join(' '), /drawForAgent/)
  assert.match(protocolSteps.map((step) => step.detail).join(' '), /settleDefault/)
})

test('the voiceover is ten slides and stays under four minutes', () => {
  assert.equal(pitchNotes.length, SLIDE_COUNT)
  assert.deepEqual(pitchNotes.map((note) => note.slide), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  assert.equal(noteSeconds('1:25-1:40'), 15)
  assert.equal(noteSeconds('2:00-3:00'), 60)
  assert.equal(notesTotalSeconds(), 230)
  assert.ok(notesTotalSeconds() < 4 * 60)
  assert.match(pitchNotes[0].script, /agentic buy-now-pay-later/)
  assert.match(pitchNotes[3].script, /saves the change/)
  assert.equal(pitchNotes[0].script.toLowerCase().includes('fronte'), false)
  assert.match(pitchNotes[8].script, /pays for his own thinking/)
  assert.match(pitchNotes[8].script, /x402/)
})

test('a mirror account body becomes HBAR and USDC', () => {
  const parsed = balancesFromAccount({
    balance: { balance: 512222487, tokens: [{ token_id: '0.0.5449', balance: 4920445 }] },
  }, '0.0.5449', 6)
  assert.deepEqual(parsed, { hbar: '5.1222', usdc: '4.9204' })
  assert.equal(balancesFromAccount(null, '0.0.5449', 6), null)
})
