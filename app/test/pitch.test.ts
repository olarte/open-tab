import assert from 'node:assert/strict'
import test from 'node:test'
import { diagramArrowOn, diagramNodes } from '../lib/pitch/diagram'
import { actualSplit, targetPortfolio } from '../lib/pitch/portfolio'
import { formatBps, premiumBps, quotePolicy, scoreAfterOneOnTimeRepayment, usdcUnits } from '../lib/pitch/cover'
import { protocolSteps } from '../lib/pitch/protocol'
import { DIAGRAM_BEATS, DIAGRAM_SLIDE, INSURE_BEATS, advancePitch, inputFromKey, slideFromHash, SLIDE_COUNT, type PitchState } from '../lib/pitch/nav'
import { scoreFromCounts } from '../lib/agent/score'
import { noteSeconds, notesTotalSeconds, pitchNotes } from '../lib/pitch/script'
import { balancesFromAccount } from '../lib/hedera/units'
import { liveLabel } from '../components/live'

const start: PitchState = { slide: 1, beat: 0 }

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

test('next walks the slides, and the tab diagram builds one beat per click', () => {
  let state = start
  for (let slide = 2; slide <= DIAGRAM_SLIDE; slide += 1) {
    state = advancePitch(state, 'next')
    assert.equal(state.slide, slide)
    assert.equal(state.beat, 0)
  }
  for (let beat = 1; beat <= DIAGRAM_BEATS; beat += 1) {
    state = advancePitch(state, 'next')
    assert.equal(state.slide, DIAGRAM_SLIDE)
    assert.equal(state.beat, beat)
  }
  assert.deepEqual(advancePitch(state, 'next'), { slide: DIAGRAM_SLIDE + 1, beat: 0 })
  assert.deepEqual(advancePitch({ slide: SLIDE_COUNT, beat: 0 }, 'next'), { slide: SLIDE_COUNT, beat: 0 })
})

test('back steps the diagram down, and leaving the next slide returns to the finished diagram', () => {
  assert.deepEqual(advancePitch(start, 'back'), start)
  const built = advancePitch({ slide: 7, beat: 0 }, 'back')
  assert.deepEqual(built, { slide: DIAGRAM_SLIDE, beat: DIAGRAM_BEATS })
  const undone = advancePitch(built, 'back')
  assert.deepEqual(undone, { slide: DIAGRAM_SLIDE, beat: DIAGRAM_BEATS - 1 })
  assert.deepEqual(advancePitch({ slide: DIAGRAM_SLIDE, beat: 0 }, 'back'), { slide: 5, beat: 0 })
  assert.deepEqual(advancePitch({ slide: 8, beat: 0 }, 'back'), { slide: 7, beat: INSURE_BEATS })
})

test('the insurance slide builds one concept per click', () => {
  let state: PitchState = { slide: 7, beat: 0 }
  for (let beat = 1; beat <= INSURE_BEATS; beat += 1) {
    state = advancePitch(state, 'next')
    assert.deepEqual(state, { slide: 7, beat })
  }
  assert.deepEqual(advancePitch(state, 'next'), { slide: 8, beat: 0 })
  assert.deepEqual(advancePitch({ slide: 7, beat: 1 }, 'back'), { slide: 7, beat: 0 })
  assert.deepEqual(advancePitch({ slide: 7, beat: 0 }, 'back'), { slide: 6, beat: DIAGRAM_BEATS })
  assert.deepEqual(advancePitch({ slide: 7, beat: 2 }, 7), { slide: 7, beat: 2 })
  assert.deepEqual(advancePitch({ slide: 5, beat: 0 }, 7), { slide: 7, beat: 0 })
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

test('number keys jump, and the same number does not reset the diagram', () => {
  assert.deepEqual(advancePitch({ slide: DIAGRAM_SLIDE, beat: 4 }, 1), { slide: 1, beat: 0 })
  assert.deepEqual(advancePitch(start, 10), { slide: 10, beat: 0 })
  assert.deepEqual(advancePitch({ slide: DIAGRAM_SLIDE, beat: 4 }, DIAGRAM_SLIDE), { slide: DIAGRAM_SLIDE, beat: 4 })
  assert.deepEqual(advancePitch({ slide: 10, beat: 0 }, DIAGRAM_SLIDE), { slide: DIAGRAM_SLIDE, beat: 0 })
})

test('the diagram has one box per click and closes as a loop', () => {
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
