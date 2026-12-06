import { expect, test } from 'vitest'

import {
  durationOf,
  initialReplayState,
  replayReducer,
} from './replay-model.ts'

test('a specimen starts at rest, never played, at its own speed', () => {
  // Arrange
  // Act
  const state = initialReplayState()

  // Assert
  expect(state).toEqual({ phase: 'rest', run: 0, speed: 'normal' })
})

test('playing from rest moves the things and counts the first run', () => {
  // Arrange
  const state = initialReplayState()

  // Act
  const next = replayReducer(state, { type: 'play' })

  // Assert
  expect(next).toEqual({ phase: 'moved', run: 1, speed: 'normal' })
})

test('playing again while the things are moved starts a new run, which is what one press of Replay needs', () => {
  // Arrange
  const state = { phase: 'moved', run: 1, speed: 'normal' } as const

  // Act
  const next = replayReducer(state, { type: 'play' })

  // Assert
  expect(next).toEqual({ phase: 'moved', run: 2, speed: 'normal' })
})

test('putting the things at rest keeps the run, so nothing plays', () => {
  // Arrange
  const state = { phase: 'moved', run: 3, speed: 'slow' } as const

  // Act
  const next = replayReducer(state, { type: 'rest' })

  // Assert
  expect(next).toEqual({ phase: 'rest', run: 3, speed: 'slow' })
})

test('a new speed at rest only sets the speed', () => {
  // Arrange
  const state = initialReplayState()

  // Act
  const next = replayReducer(state, { type: 'speed', speed: 'slow' })

  // Assert
  expect(next).toEqual({ phase: 'rest', run: 0, speed: 'slow' })
})

test('a new speed while the things are moved plays the motion again at that speed', () => {
  // Arrange
  const state = { phase: 'moved', run: 2, speed: 'normal' } as const

  // Act
  const next = replayReducer(state, { type: 'speed', speed: 'slow' })

  // Assert
  expect(next).toEqual({ phase: 'moved', run: 3, speed: 'slow' })
})

test('choosing the speed already on changes nothing and plays nothing', () => {
  // Arrange
  const state = { phase: 'moved', run: 2, speed: 'slow' } as const

  // Act
  const next = replayReducer(state, { type: 'speed', speed: 'slow' })

  // Assert
  expect(next).toBe(state)
})

test('four times slower makes a second of motion four seconds, and normal leaves it', () => {
  // Arrange
  // Act
  const normal = durationOf(1000, 'normal')
  const slow = durationOf(1000, 'slow')
  const slowBounce = durationOf(600, 'slow')

  // Assert
  expect(normal).toBe(1000)
  expect(slow).toBe(4000)
  expect(slowBounce).toBe(2400)
})
