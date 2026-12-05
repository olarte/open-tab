import assert from 'node:assert/strict'
import test from 'node:test'
import { diagramNodes } from '../lib/pitch/diagram'
import { DIAGRAM_BEATS, advancePitch, inputFromKey, slideFromHash, type PitchState } from '../lib/pitch/nav'

const start: PitchState = { slide: 1, beat: 0 }

test('hash 1 to 4 selects a slide and anything else does not', () => {
  assert.equal(slideFromHash('#1'), 1)
  assert.equal(slideFromHash('#4'), 4)
  assert.equal(slideFromHash(' #3 '), 3)
  assert.equal(slideFromHash(''), null)
  assert.equal(slideFromHash('#5'), null)
  assert.equal(slideFromHash('#04'), null)
})

test('arrow right, space, and arrow left map to next and back', () => {
  assert.equal(inputFromKey('ArrowRight'), 'next')
  assert.equal(inputFromKey(' '), 'next')
  assert.equal(inputFromKey('Spacebar'), 'next')
  assert.equal(inputFromKey('ArrowLeft'), 'back')
  assert.equal(inputFromKey('1'), 1)
  assert.equal(inputFromKey('4'), 4)
  assert.equal(inputFromKey('ArrowDown'), null)
  assert.equal(inputFromKey('Enter'), null)
})

test('next walks the slides, and slide 3 builds one beat per click', () => {
  const slide2 = advancePitch(start, 'next')
  assert.deepEqual(slide2, { slide: 2, beat: 0 })
  let slide3 = advancePitch(slide2, 'next')
  assert.deepEqual(slide3, { slide: 3, beat: 0 })
  for (let beat = 1; beat <= DIAGRAM_BEATS; beat += 1) {
    slide3 = advancePitch(slide3, 'next')
    assert.equal(slide3.slide, 3)
    assert.equal(slide3.beat, beat)
  }
  assert.deepEqual(advancePitch(slide3, 'next'), { slide: 4, beat: 0 })
  assert.deepEqual(advancePitch({ slide: 4, beat: 0 }, 'next'), { slide: 4, beat: 0 })
})

test('back steps the diagram down, and leaving the demo returns to the finished diagram', () => {
  assert.deepEqual(advancePitch(start, 'back'), start)
  const built = advancePitch({ slide: 4, beat: 0 }, 'back')
  assert.deepEqual(built, { slide: 3, beat: DIAGRAM_BEATS })
  const undone = advancePitch(built, 'back')
  assert.deepEqual(undone, { slide: 3, beat: DIAGRAM_BEATS - 1 })
  assert.deepEqual(advancePitch({ slide: 3, beat: 0 }, 'back'), { slide: 2, beat: 0 })
})

test('number keys jump, and the same number does not reset the diagram', () => {
  assert.deepEqual(advancePitch({ slide: 3, beat: 4 }, 1), { slide: 1, beat: 0 })
  assert.deepEqual(advancePitch(start, 4), { slide: 4, beat: 0 })
  assert.deepEqual(advancePitch({ slide: 3, beat: 4 }, 3), { slide: 3, beat: 4 })
  assert.deepEqual(advancePitch({ slide: 4, beat: 0 }, 3), { slide: 3, beat: 0 })
})

test('the diagram has one box per click', () => {
  assert.equal(diagramNodes.length, DIAGRAM_BEATS)
  assert.deepEqual(diagramNodes.map((node) => node.beat), [1, 2, 3, 4, 5, 6, 7])
})
