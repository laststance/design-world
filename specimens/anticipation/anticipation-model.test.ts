import { expect, test } from 'vitest'

import {
  PLAIN_KEYFRAMES,
  WITH_WIND_UP_KEYFRAMES,
  initialWindUpState,
  placeOf,
  windUpReducer,
} from './anticipation-model.ts'

test('pressing Go while the icons rest starts a run and counts it', () => {
  // Arrange
  const state = initialWindUpState()

  // Act
  const next = windUpReducer(state, { type: 'go', isMotionReduced: false })

  // Assert
  expect(next.phase).toBe('playing')
  expect(next.goCount).toBe(1)
  expect(next.message).toBe(
    'Go: played once. The icon with a wind-up leaned back first, then both travelled and settled.',
  )
})

test('pressing Go again while a run is going starts the run over and says it played twice', () => {
  // Arrange
  const playing = windUpReducer(initialWindUpState(), {
    type: 'go',
    isMotionReduced: false,
  })

  // Act
  const next = windUpReducer(playing, { type: 'go', isMotionReduced: false })

  // Assert
  expect(next.phase).toBe('playing')
  expect(next.goCount).toBe(2)
  expect(next.message).toBe(
    'Go: played 2 times. The icon with a wind-up leaned back first, then both travelled and settled.',
  )
})

test('pressing Go at the end plays the move again instead of staying at the end', () => {
  // Arrange
  const atTheEnd = windUpReducer(
    windUpReducer(initialWindUpState(), { type: 'go', isMotionReduced: false }),
    { type: 'arrived' },
  )

  // Act
  const next = windUpReducer(atTheEnd, { type: 'go', isMotionReduced: false })

  // Assert
  expect(atTheEnd.phase).toBe('end')
  expect(next.phase).toBe('playing')
  expect(next.goCount).toBe(2)
})

test('a run that ends by itself leaves the icons at the end', () => {
  // Arrange
  const playing = windUpReducer(initialWindUpState(), {
    type: 'go',
    isMotionReduced: false,
  })

  // Act
  const next = windUpReducer(playing, { type: 'arrived' })

  // Assert
  expect(next.phase).toBe('end')
  expect(next.message).toBe(playing.message)
})

test('the end of a run that At rest had cancelled does not move the icons from the start', () => {
  // Arrange
  const atRest = windUpReducer(
    windUpReducer(initialWindUpState(), { type: 'go', isMotionReduced: false }),
    { type: 'rest' },
  )

  // Act
  const next = windUpReducer(atRest, { type: 'arrived' })

  // Assert
  expect(next.phase).toBe('rest')
})

test('with less motion asked for Go puts the icons at the end at once and says why', () => {
  // Arrange
  const state = initialWindUpState()

  // Act
  const next = windUpReducer(state, { type: 'go', isMotionReduced: true })

  // Assert
  expect(next.phase).toBe('end')
  expect(next.message).toBe(
    'Go: moved to the end once. Reduced motion is on, so both icons went to the end at once, with no wind-up and no travel.',
  )
})

test('At rest says how many times it was pressed, so that its sentence is new after every press', () => {
  // Arrange
  const first = windUpReducer(initialWindUpState(), { type: 'rest' })

  // Act
  const second = windUpReducer(first, { type: 'rest' })

  // Assert
  expect(first.message).toBe(
    'At rest: both icons are back at the start. Pressed once.',
  )
  expect(second.message).toBe(
    'At rest: both icons are back at the start. Pressed 2 times.',
  )
})

test('the icons rest at the start only while the phase is At rest', () => {
  // Arrange
  const phases = ['rest', 'playing', 'end'] as const

  // Act
  const places = phases.map((phase) => placeOf(phase))

  // Assert
  expect(places).toEqual(['start', 'end', 'end'])
})

test('the icon with a wind-up leans back 14 px at 20 % of its move and the icon without one never goes back', () => {
  // Arrange
  const withWindUp = WITH_WIND_UP_KEYFRAMES.map((frame) => [
    frame.offset,
    frame.translate,
  ])
  const plain = PLAIN_KEYFRAMES.map((frame) => [frame.offset, frame.translate])

  // Act
  const plainGoesBack = plain.some(([, translate]) =>
    String(translate).startsWith('-'),
  )

  // Assert
  expect(withWindUp).toEqual([
    [0, '0px'],
    [0.2, '-14px'],
    [0.82, 'calc(100cqw - 70px)'],
    [1, 'calc(100cqw - 76px)'],
  ])
  expect(plain).toEqual([
    [0, '0px'],
    [0.82, 'calc(100cqw - 70px)'],
    [1, 'calc(100cqw - 76px)'],
  ])
  expect(plainGoesBack).toBe(false)
})
