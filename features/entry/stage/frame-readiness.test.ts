import { expect, test } from 'vitest'

import { specimenMessage } from '../../../lib/specimen-messages.ts'

import {
  frameOfVariant,
  frameReducer,
  newFrameToken,
  waitsForPlay,
} from './frame-readiness.ts'
import type { FrameState } from './frame-readiness.ts'

/** A frame of Push that the stage created and waits for. */
const LOADING_PUSH: FrameState = {
  phase: 'loading',
  variantId: 'drawer--push',
  token: 'a1',
}

/** A variant that moves by itself (an animated loader), as the stage shows it. */
const MOVING_VARIANT_FIXTURE = { id: 'loader--orbit', movesByItself: true }

/** A variant that keeps still until the reader acts (every variant so far). */
const STILL_VARIANT_FIXTURE = { id: 'drawer--overlay', movesByItself: false }

test('starts loading a new frame with its own token, whatever came before', () => {
  // Arrange
  const before: FrameState = {
    phase: 'ready',
    variantId: 'drawer--overlay',
    token: 'z9',
  }

  // Act
  const after = frameReducer(before, {
    type: 'load',
    variantId: 'drawer--push',
    token: 'a1',
  })

  // Assert
  expect(after).toEqual({
    phase: 'loading',
    variantId: 'drawer--push',
    token: 'a1',
  })
})

test('replaces the still with the frame when its ready message carries the same variant and token', () => {
  // Arrange
  const message = specimenMessage('ready', 'drawer--push', 'a1')

  // Act
  const after = frameReducer(LOADING_PUSH, { type: 'message', message })

  // Assert
  expect(after).toEqual({
    phase: 'ready',
    variantId: 'drawer--push',
    token: 'a1',
  })
})

test('ignores a ready message with another token, from a frame the stage no longer shows', () => {
  // Arrange
  const message = specimenMessage('ready', 'drawer--push', 'old-token')

  // Act
  const after = frameReducer(LOADING_PUSH, { type: 'message', message })

  // Assert
  expect(after).toEqual(LOADING_PUSH)
})

test('ignores a ready message for another variant with the same token', () => {
  // Arrange
  const message = specimenMessage('ready', 'drawer--overlay', 'a1')

  // Act
  const after = frameReducer(LOADING_PUSH, { type: 'message', message })

  // Assert
  expect(after).toEqual(LOADING_PUSH)
})

test('keeps the still and says it could not load when no ready message came in time', () => {
  // Arrange
  const timeout = { type: 'timeout', token: 'a1' } as const

  // Act
  const after = frameReducer(LOADING_PUSH, timeout)

  // Assert
  expect(after).toEqual({
    phase: 'failed',
    variantId: 'drawer--push',
    token: 'a1',
  })
})

test('ignores the time-out of an earlier frame and the time-out of a frame that became ready', () => {
  // Arrange
  const ready: FrameState = { ...LOADING_PUSH, phase: 'ready' }

  // Act
  const results = [
    frameReducer(LOADING_PUSH, { type: 'timeout', token: 'old-token' }),
    frameReducer(ready, { type: 'timeout', token: 'a1' }),
  ]

  // Assert
  expect(results).toEqual([LOADING_PUSH, ready])
})

test('still shows a frame whose ready message arrives after the time-out', () => {
  // Arrange
  const failed: FrameState = { ...LOADING_PUSH, phase: 'failed' }
  const message = specimenMessage('ready', 'drawer--push', 'a1')

  // Act
  const after = frameReducer(failed, { type: 'message', message })

  // Assert
  expect(after).toEqual({
    phase: 'ready',
    variantId: 'drawer--push',
    token: 'a1',
  })
})

test('ignores messages while there is no frame, and removes the frame on stop', () => {
  // Arrange
  const message = specimenMessage('ready', 'drawer--push', 'a1')

  // Act
  const results = [
    frameReducer({ phase: 'idle' }, { type: 'message', message }),
    frameReducer(LOADING_PUSH, { type: 'stop' }),
  ]

  // Assert
  expect(results).toEqual([{ phase: 'idle' }, { phase: 'idle' }])
})

test('waits for Play before running a variant that moves by itself for a reader who asked for reduced motion', () => {
  // Arrange
  const variant = MOVING_VARIANT_FIXTURE

  // Act
  const isWaiting = waitsForPlay({
    prefersReducedMotion: true,
    movesByItself: variant.movesByItself,
    playPressed: false,
  })

  // Assert
  expect(isWaiting).toBe(true)
})

test('runs a variant that moves by itself once the reader pressed Play, or for a reader who welcomes motion', () => {
  // Arrange
  const variant = MOVING_VARIANT_FIXTURE

  // Act
  const results = [
    waitsForPlay({
      prefersReducedMotion: true,
      movesByItself: variant.movesByItself,
      playPressed: true,
    }),
    waitsForPlay({
      prefersReducedMotion: false,
      movesByItself: variant.movesByItself,
      playPressed: false,
    }),
  ]

  // Assert
  expect(results).toEqual([false, false])
})

test('never waits for Play for a variant that keeps still, even with reduced motion', () => {
  // Arrange
  const variant = STILL_VARIANT_FIXTURE

  // Act
  const isWaiting = waitsForPlay({
    prefersReducedMotion: true,
    movesByItself: variant.movesByItself,
    playPressed: false,
  })

  // Assert
  expect(isWaiting).toBe(false)
})

test('makes a frame token of 32 hex digits from 16 random bytes', () => {
  // Arrange
  const fillRandom = (
    bytes: Uint8Array<ArrayBuffer>,
  ): Uint8Array<ArrayBuffer> => bytes.map((_, index) => index * 17)

  // Act
  const token = newFrameToken(fillRandom)

  // Assert
  expect(token).toBe('00112233445566778899aabbccddeeff')
})

test("shows the frame on the stage only while it runs the stage's variant, the new still showing after a switch", () => {
  // Arrange
  const overlayReady: FrameState = {
    phase: 'ready',
    variantId: 'drawer--overlay',
    token: 'a1',
  }

  // Act
  const shown = [
    frameOfVariant(overlayReady, 'drawer--overlay'),
    frameOfVariant(overlayReady, 'drawer--push'),
    frameOfVariant({ phase: 'idle' }, 'drawer--push'),
  ]

  // Assert
  expect(shown).toEqual([overlayReady, { phase: 'idle' }, { phase: 'idle' }])
})
