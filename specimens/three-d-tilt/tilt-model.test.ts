import { expect, test } from 'vitest'

import {
  FLAT,
  canStep,
  cardTransform,
  describeAngle,
  glareOf,
  initialTiltState,
  isAtMax,
  isFlat,
  isTiltKey,
  limitTilt,
  phaseOf,
  stepTilt,
  tiltFromPoint,
  tiltReducer,
} from './tilt-model.ts'
import type { TiltAction, TiltState } from './tilt-model.ts'

/**
 * Runs a list of actions through the reducer from the first state.
 *
 * @param actions - What happens, in order.
 * @returns The state after the last action.
 */
function run(actions: readonly TiltAction[]): TiltState {
  return actions.reduce(tiltReducer, initialTiltState())
}

test('a pointer in the middle of the card gives no tilt', () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  const tilt = tiltFromPoint(160, 112, 320, 224)

  // Assert
  expect(tilt).toEqual({ rotateX: 0, rotateY: 0 })
})

test('a pointer at the right edge sends the right edge away by 12 degrees, and one at the top sends the top edge away', () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  const right = tiltFromPoint(320, 112, 320, 224)
  const top = tiltFromPoint(160, 0, 320, 224)

  // Assert
  expect(right).toEqual({ rotateX: 0, rotateY: 12 })
  expect(top).toEqual({ rotateX: 12, rotateY: 0 })
})

test('a pointer at the lower left corner gives the limit on both axes, the other way', () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  const tilt = tiltFromPoint(0, 224, 320, 224)

  // Assert
  expect(tilt).toEqual({ rotateX: -12, rotateY: -12 })
})

test('a pointer three quarters of the way across gives half the limit', () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  const tilt = tiltFromPoint(240, 112, 320, 224)

  // Assert
  expect(tilt).toEqual({ rotateX: 0, rotateY: 6 })
})

test('a pointer outside the stage is held at the limit, and a stage with no size gives a flat card', () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  const outside = tiltFromPoint(900, -500, 320, 224)
  const empty = tiltFromPoint(10, 10, 0, 0)

  // Assert
  expect(outside).toEqual({ rotateX: 12, rotateY: 12 })
  expect(empty).toEqual({ rotateX: 0, rotateY: 0 })
})

test('limiting a tilt keeps each angle between minus and plus 12 degrees, in tenths, with no negative zero', () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  const limited = limitTilt({ rotateX: 30, rotateY: -3.04 })
  const nearZero = limitTilt({ rotateX: -0.04, rotateY: 0 })

  // Assert
  expect(limited).toEqual({ rotateX: 12, rotateY: -3 })
  expect(Object.is(nearZero.rotateX, 0)).toBe(true)
})

test('each arrow key turns the card 4 degrees toward its side, and Escape lays it flat', () => {
  // Arrange
  const start = { rotateX: 0, rotateY: 0 }

  // Act
  const right = stepTilt(start, 'ArrowRight')
  const left = stepTilt(start, 'ArrowLeft')
  const up = stepTilt(start, 'ArrowUp')
  const down = stepTilt(start, 'ArrowDown')
  const flat = stepTilt({ rotateX: 8, rotateY: -8 }, 'Escape')

  // Assert
  expect(right).toEqual({ rotateX: 0, rotateY: 4 })
  expect(left).toEqual({ rotateX: 0, rotateY: -4 })
  expect(up).toEqual({ rotateX: 4, rotateY: 0 })
  expect(down).toEqual({ rotateX: -4, rotateY: 0 })
  expect(flat).toEqual({ rotateX: 0, rotateY: 0 })
})

test('a key at the limit changes nothing, and a button for it has nothing to do', () => {
  // Arrange
  const atLimit = { rotateX: 0, rotateY: 12 }

  // Act
  const stepped = stepTilt(atLimit, 'ArrowRight')

  // Assert
  expect(stepped).toEqual(atLimit)
  expect(canStep(atLimit, 'ArrowRight')).toBe(false)
  expect(canStep(atLimit, 'ArrowLeft')).toBe(true)
  expect(canStep(FLAT, 'Escape')).toBe(false)
})

test('only the arrow keys and Escape are keys that turn the card', () => {
  // Arrange
  const names = ['ArrowUp', 'ArrowLeft', 'Escape', 'Tab', 'a', 'Enter']

  // Act
  const answers = names.map(isTiltKey)

  // Assert
  expect(answers).toEqual([true, true, true, false, false, false])
})

test('the card is at the limit when either angle reaches 12 degrees, either way', () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  const answers = [
    isAtMax({ rotateX: 0, rotateY: 12 }),
    isAtMax({ rotateX: -12, rotateY: 3 }),
    isAtMax({ rotateX: 11.9, rotateY: -11.9 }),
  ]

  // Assert
  expect(answers).toEqual([true, true, false])
  expect(isFlat({ rotateX: 0, rotateY: 0 })).toBe(true)
  expect(isFlat({ rotateX: 0, rotateY: 0.1 })).toBe(false)
})

test('the card transform holds the two turns in degrees, and the glare sits where the face turns to', () => {
  // Arrange
  const tilt = { rotateX: 4, rotateY: -8 }

  // Act
  const transform = cardTransform(tilt)
  const corner = glareOf({ rotateX: 12, rotateY: 12 })
  const middle = glareOf(FLAT)

  // Assert
  expect(transform).toBe('rotateX(4deg) rotateY(-8deg)')
  expect(corner).toEqual({ x: 100, y: 0 })
  expect(middle).toEqual({ x: 50, y: 50 })
})

test('an angle is read out with one decimal, a degree sign and a true minus', () => {
  // Arrange
  const angles = [0, 4, -8, 4.25, -12]

  // Act
  const words = angles.map(describeAngle)

  // Assert
  expect(words).toEqual(['0.0°', '4.0°', '−8.0°', '4.3°', '−12.0°'])
})

test('a pointer over the card starts tracking and says so once, and moving on keeps the same sentence', () => {
  // Arrange
  const point = {
    type: 'point',
    x: 260,
    y: 56,
    width: 320,
    height: 224,
    source: 'pointer',
  } as const

  // Act
  const first = run([point])
  const second = tiltReducer(first, { ...point, x: 280 })

  // Assert
  expect(first.isTracking).toBe(true)
  expect(first.tilt).toEqual({ rotateX: 6, rotateY: 7.5 })
  expect(first.message).toBe(
    'Pointing turns the card toward the pointer, up to 12°.',
  )
  expect(second.message).toBe(first.message)
  expect(second.tilt.rotateY).toBe(9)
})

test('a finger dragging on the card says it follows the finger', () => {
  // Arrange
  const point = {
    type: 'point',
    x: 160,
    y: 112,
    width: 320,
    height: 224,
    source: 'touch',
  } as const

  // Act
  const state = run([point])

  // Assert
  expect(state.source).toBe('touch')
  expect(state.message).toBe(
    'Dragging a finger turns the card toward the finger, up to 12°.',
  )
})

test('letting go lays a tracked card flat, and a release with nothing tracked leaves a key tilt alone', () => {
  // Arrange
  const tracked = run([
    {
      type: 'point',
      x: 320,
      y: 0,
      width: 320,
      height: 224,
      source: 'pointer',
    },
  ])
  const keyed = run([{ type: 'key', key: 'ArrowRight' }])

  // Act
  const released = tiltReducer(tracked, { type: 'release' })
  const keyedAfterRelease = tiltReducer(keyed, { type: 'release' })

  // Assert
  expect(released.tilt).toEqual({ rotateX: 0, rotateY: 0 })
  expect(released.isTracking).toBe(false)
  expect(released.message).toBe('Let go: the card went back to flat.')
  expect(keyedAfterRelease).toBe(keyed)
})

test('a key turns the card a step, writes the angles in the sentence, and Escape says it is flat', () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  const turned = run([
    { type: 'key', key: 'ArrowRight' },
    { type: 'key', key: 'ArrowUp' },
  ])
  const flat = tiltReducer(turned, { type: 'key', key: 'Escape' })

  // Assert
  expect(turned.tilt).toEqual({ rotateX: 4, rotateY: 4 })
  expect(turned.message).toBe('Turned to rotateX 4.0°, rotateY 4.0°.')
  expect(flat.tilt).toEqual({ rotateX: 0, rotateY: 0 })
  expect(flat.message).toBe('The card is flat.')
  expect(flat.source).toBe('none')
})

test('the state is Rest when flat, Tilting while tracked, Keyboard tilt after a key, Max tilt at the limit and Reduced motion whenever less motion is asked for', () => {
  // Arrange
  const rest = initialTiltState()
  const tracked = run([
    {
      type: 'point',
      x: 100,
      y: 100,
      width: 320,
      height: 224,
      source: 'pointer',
    },
  ])
  const keyed = run([{ type: 'key', key: 'ArrowLeft' }])
  const maxed = run([
    { type: 'key', key: 'ArrowRight' },
    { type: 'key', key: 'ArrowRight' },
    { type: 'key', key: 'ArrowRight' },
  ])

  // Act
  const names = [
    phaseOf(rest, false),
    phaseOf(tracked, false),
    phaseOf(keyed, false),
    phaseOf(maxed, false),
    phaseOf(maxed, true),
  ]

  // Assert
  expect(names).toEqual(['rest', 'tilting', 'keyboard', 'max', 'reduced'])
})

test('Reset lays the card flat and says so', () => {
  // Arrange
  const turned = run([{ type: 'key', key: 'ArrowDown' }])

  // Act
  const reset = tiltReducer(turned, { type: 'reset' })

  // Assert
  expect(reset.tilt).toEqual({ rotateX: 0, rotateY: 0 })
  expect(reset.message).toBe('The card is flat.')
})
