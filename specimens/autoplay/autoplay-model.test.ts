import { expect, test } from 'vitest'

import {
  clipReducer,
  initialClipState,
  loadState,
  playPromiseOf,
  posterOf,
} from './autoplay-model.ts'

test('a muted request is granted, so the loop starts by itself with the sound off', () => {
  // Arrange
  const state = loadState('muted', false)

  // Act
  const promise = playPromiseOf(state)

  // Assert
  expect(state.phase).toBe('playing')
  expect(state.isSoundOn).toBe(false)
  expect(promise).toBe('resolved')
})

test('a request with sound is refused, and the play promise is rejected with NotAllowedError', () => {
  // Arrange
  const state = loadState('with-sound', false)

  // Act
  const promise = playPromiseOf(state)

  // Assert
  expect(state.phase).toBe('blocked')
  expect(state.message).toBe(
    'The browser refused: sound needs a click, tap or key press first. The play() promise was rejected.',
  )
  expect(promise).toBe('rejected (NotAllowedError)')
})

test('a reader who asked for less motion gets a held clip that never asked the browser to play', () => {
  // Arrange
  const state = loadState('muted', true)

  // Act
  const promise = playPromiseOf(state)

  // Assert
  expect(state.phase).toBe('held')
  expect(promise).toBe('not called')
})

test('Pause stops the loop and says why a way to stop it is needed', () => {
  // Arrange
  const state = clipReducer(initialClipState(false), { type: 'pause' })

  // Act
  const message = state.message

  // Assert
  expect(state.phase).toBe('paused')
  expect(message).toBe(
    'Paused. Anything that moves for more than five seconds needs a way to stop it.',
  )
})

test('Play after a blocked request is the press the browser waited for, so the sound is allowed', () => {
  // Arrange
  const blocked = loadState('with-sound', false)

  // Act
  const state = clipReducer(blocked, { type: 'play' })

  // Assert
  expect(state.phase).toBe('playing')
  expect(state.isSoundOn).toBe(true)
})

test('Play on a muted clip starts it and leaves the sound off', () => {
  // Arrange
  const paused = clipReducer(initialClipState(false), { type: 'pause' })

  // Act
  const state = clipReducer(paused, { type: 'play' })

  // Assert
  expect(state.phase).toBe('playing')
  expect(state.isSoundOn).toBe(false)
  expect(state.message).toBe('Playing, with the sound off.')
})

test('the Sound switch turns sound on and off, and a press on it starts a blocked clip', () => {
  // Arrange
  const blocked = loadState('with-sound', false)

  // Act
  const on = clipReducer(blocked, { type: 'sound' })
  const off = clipReducer(on, { type: 'sound' })

  // Assert
  expect(on.isSoundOn).toBe(true)
  expect(on.phase).toBe('playing')
  expect(off.isSoundOn).toBe(false)
  expect(off.phase).toBe('playing')
})

test('the Sound switch does not start a clip that is held for reduced motion', () => {
  // Arrange
  const held = loadState('muted', true)

  // Act
  const state = clipReducer(held, { type: 'sound' })

  // Assert
  expect(state.isSoundOn).toBe(true)
  expect(state.phase).toBe('held')
})

test('choosing another request starts the page over', () => {
  // Arrange
  const state = clipReducer(initialClipState(false), {
    type: 'load',
    attempt: 'with-sound',
    isReduced: false,
  })

  // Act
  const phase = state.phase

  // Assert
  expect(phase).toBe('blocked')
})

// protects=a clip whose sound the browser refused keeps its poster frame and shows the reader no error message, as the
// entry's check 5 says (#993, the reviews' v1-mi-501); fails_when=the refused clip draws words over itself, or a paused
// or held clip stops saying why it waits; no_claim=the readout under the controls, which names what play() returned
test('a clip whose sound was refused draws no words over itself, while a paused and a held clip say why they wait', () => {
  // Arrange
  const phases = ['blocked', 'paused', 'held', 'playing'] as const

  // Act
  const posters = phases.map((phase) => posterOf(phase))

  // Assert
  expect(posters).toEqual(['', 'Paused.', 'Waiting: reduced motion is on.', ''])
})
