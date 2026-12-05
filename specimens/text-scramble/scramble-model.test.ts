import { expect, test } from 'vitest'

import {
  CHARSET,
  frameOf,
  glyphAt,
  hashOf,
  initialScrambleState,
  isChurning,
  LEAD_STEPS,
  phaseOfState,
  phraseOf,
  scrambleReducer,
  settleStepOf,
  totalSteps,
} from './scramble-model.ts'
import type { ScrambleState } from './scramble-model.ts'

/** The state a reader who allows motion starts in: the first phrase, resolved. */
const START: ScrambleState = initialScrambleState(false)

test('the same seed, step and position always give the same number, and another seed gives another', () => {
  // Arrange
  const seed = 1

  // Act
  const first = hashOf(seed, 0, 0)
  const again = hashOf(seed, 0, 0)
  const other = hashOf(2, 0, 0)

  // Assert
  expect(first).toBe(1815825024)
  expect(again).toBe(1815825024)
  expect(other).not.toBe(first)
})

test('the glyphs of a step are fixed by the seed: the same seed gives the same line and a new seed gives another', () => {
  // Arrange
  const positions = [0, 1, 2, 3, 4, 5]

  // Act
  const seedOne = positions.map((index) => glyphAt(1, 0, index)).join('')
  const seedOneAgain = positions.map((index) => glyphAt(1, 0, index)).join('')
  const seedOneNextStep = positions
    .map((index) => glyphAt(1, 1, index))
    .join('')
  const seedTwo = positions.map((index) => glyphAt(2, 0, index)).join('')

  // Assert
  expect(seedOne).toBe('C2%RAU')
  expect(seedOneAgain).toBe('C2%RAU')
  expect(seedOneNextStep).toBe('#9A8BL')
  expect(seedTwo).toBe('D#G>XT')
})

test('a glyph is always one character of the set, and over many steps the churn visits nearly all of them', () => {
  // Arrange
  const steps = Array.from({ length: 200 }, (_value, step) => step)

  // Act
  const glyphs = steps.map((step) => glyphAt(5, step, 3))

  // Assert
  expect(glyphs.every((glyph) => CHARSET.includes(glyph))).toBe(true)
  expect(new Set(glyphs).size).toBeGreaterThanOrEqual(40)
})

test('letters settle from the left: the first after six steps and one more every two steps', () => {
  // Arrange
  const positions = [0, 1, 2, 3]

  // Act
  const steps = positions.map(settleStepOf)

  // Assert
  expect(steps).toEqual([6, 8, 10, 12])
})

test('the line is resolved from the step after its last letter settles, and an empty line is resolved at once', () => {
  // Arrange
  const text = 'Hi'

  // Act
  const total = totalSteps(text)

  // Assert
  expect(total).toBe(9)
  expect(totalSteps('Access granted')).toBe(33)
  expect(totalSteps('')).toBe(0)
})

test('on the first step every letter churns and every space holds its place', () => {
  // Arrange
  const text = 'Hi there'

  // Act
  const cells = frameOf(text, 0, 1)

  // Assert
  expect(cells.map((cell) => cell.char).join('')).toBe('C2 RAUQ>')
  expect(cells.map((cell) => cell.position)).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
  expect(cells.map((cell) => cell.isSettled)).toEqual([
    false,
    false,
    true,
    false,
    false,
    false,
    false,
    false,
  ])
})

test('on step seven only the first letter has settled and the rest still churn', () => {
  // Arrange
  const text = 'Hi there'

  // Act
  const cells = frameOf(text, 7, 1)

  // Assert
  expect(cells.map((cell) => cell.char).join('')).toBe('HA U>UM8')
  expect(cells.filter((cell) => cell.isSettled && cell.char !== ' ')).toEqual([
    { position: 0, char: 'H', isSettled: true },
  ])
})

test('once every letter has settled the frame is the real text', () => {
  // Arrange
  const text = 'Hi there'

  // Act
  const cells = frameOf(text, totalSteps(text), 1)

  // Assert
  expect(cells.map((cell) => cell.char).join('')).toBe('Hi there')
  expect(cells.every((cell) => cell.isSettled)).toBe(true)
})

test('a phrase is found by its id, and an unknown id falls back to the first phrase', () => {
  // Arrange
  const unknownId = 'nothing'

  // Act
  const vault = phraseOf('vault')
  const fallback = phraseOf(unknownId)

  // Assert
  expect(vault.text).toBe('Vault unlocked')
  expect(fallback.text).toBe('Access granted')
})

test('the line starts on the first phrase, already resolved, with no run begun', () => {
  // Arrange
  const reduced = initialScrambleState(true)

  // Act
  const phase = phaseOfState(START)

  // Assert
  expect(START.phraseId).toBe('access')
  expect(START.step).toBe(33)
  expect(START.runs).toBe(0)
  expect(phase).toBe('resolved')
  expect(isChurning(START)).toBe(false)
  expect(reduced.isReducedMotion).toBe(true)
})

test('the phase is Scrambling before the first letter settles, Settling after it, Resolved at the end, and Reduced motion for a system that asks for it', () => {
  // Arrange
  const states = [
    { ...START, step: 0 },
    { ...START, step: LEAD_STEPS - 1 },
    { ...START, step: LEAD_STEPS },
    { ...START, step: 32 },
    { ...START, step: 33 },
    { ...START, step: 0, isReducedMotion: true },
  ]

  // Act
  const phases = states.map(phaseOfState)

  // Assert
  expect(phases).toEqual([
    'scrambling',
    'scrambling',
    'settling',
    'settling',
    'resolved',
    'reduced-motion',
  ])
})

test('the clock runs while the line is scrambling or settling and stops once it is resolved', () => {
  // Arrange
  const states = [
    { ...START, step: 0 },
    { ...START, step: 10 },
    START,
    { ...START, step: 0, isReducedMotion: true },
  ]

  // Act
  const running = states.map(isChurning)

  // Assert
  expect(running).toEqual([true, true, false, false])
})

test('a tick moves the churn on one step, and a tick after the run ended changes nothing', () => {
  // Arrange
  const midRun: ScrambleState = { ...START, step: 3 }

  // Act
  const after = scrambleReducer(midRun, { type: 'tick' })
  const stale = scrambleReducer(START, { type: 'tick' })

  // Assert
  expect(after.step).toBe(4)
  expect(stale).toBe(START)
})

test('hovering or focusing Decode starts a run from a resolved line, with a new seed', () => {
  // Arrange
  const action = { type: 'start' } as const

  // Act
  const after = scrambleReducer(START, action)

  // Assert
  expect(after.step).toBe(0)
  expect(after.runs).toBe(1)
  expect(after.seed).toBe(40503)
  expect(after.message).toBe('Decoding.')
})

test('hovering or focusing Decode does not interrupt a run that is on its way', () => {
  // Arrange
  const midRun: ScrambleState = { ...START, step: 5, runs: 1 }

  // Act
  const after = scrambleReducer(midRun, { type: 'start' })

  // Assert
  expect(after).toBe(midRun)
})

test('pressing Decode while the line churns starts over from the first step with other glyphs', () => {
  // Arrange
  const midRun: ScrambleState = { ...START, step: 20, runs: 1, seed: 40503 }

  // Act
  const after = scrambleReducer(midRun, { type: 'replay' })

  // Assert
  expect(after.step).toBe(0)
  expect(after.runs).toBe(2)
  expect(after.seed).toBe(81006)
  expect(after.message).toBe('Decoding again.')
})

test('choosing another phrase changes the text and starts a run on it', () => {
  // Arrange
  const action = { type: 'choose', phraseId: 'vault' } as const

  // Act
  const after = scrambleReducer(START, action)

  // Assert
  expect(after.phraseId).toBe('vault')
  expect(after.step).toBe(0)
  expect(after.message).toBe('Now showing: Vault unlocked.')
})

test('choosing the phrase already on the line changes nothing', () => {
  // Arrange
  const action = { type: 'choose', phraseId: 'access' } as const

  // Act
  const after = scrambleReducer(START, action)

  // Assert
  expect(after).toBe(START)
})

test('for a system that asks for less motion, the page says why Decode is off, and a new phrase is resolved at once', () => {
  // Arrange
  const reduced = initialScrambleState(true)

  // Act
  const chosen = scrambleReducer(reduced, {
    type: 'choose',
    phraseId: 'signal',
  })
  const started = scrambleReducer(reduced, { type: 'start' })
  const pressed = scrambleReducer(reduced, { type: 'replay' })

  // Assert
  expect(reduced.message).toBe(
    'The system asks for less motion, so Decode is off and a chosen phrase is swapped in at once.',
  )
  expect(chosen.phraseId).toBe('signal')
  expect(chosen.step).toBe(35)
  expect(phaseOfState(chosen)).toBe('reduced-motion')
  expect(started).toBe(reduced)
  expect(pressed.step).toBe(33)
  expect(phaseOfState(pressed)).toBe('reduced-motion')
})

test('a system that starts asking for less motion mid-run resolves the line on the spot, and turning it off keeps the text', () => {
  // Arrange
  const midRun: ScrambleState = { ...START, step: 4, runs: 1 }

  // Act
  const reduced = scrambleReducer(midRun, {
    type: 'reduced-motion',
    isOn: true,
  })
  const restored = scrambleReducer(reduced, {
    type: 'reduced-motion',
    isOn: false,
  })
  const repeated = scrambleReducer(START, {
    type: 'reduced-motion',
    isOn: false,
  })

  // Assert
  expect(reduced.isReducedMotion).toBe(true)
  expect(reduced.step).toBe(33)
  expect(reduced.message).toBe(
    'The system asks for less motion, so Decode is off and a chosen phrase is swapped in at once.',
  )
  expect(restored.isReducedMotion).toBe(false)
  expect(restored.message).toBe('Press Decode to watch the letters settle.')
  expect(phaseOfState(restored)).toBe('resolved')
  expect(repeated).toBe(START)
})
