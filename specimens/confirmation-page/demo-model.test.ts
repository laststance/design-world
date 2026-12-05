import { expect, test } from 'vitest'

import {
  answerLinesOf,
  captionOf,
  delayOf,
  demoReducer,
  initialDemoState,
  typedTextOf,
} from './demo-model.ts'

test('the demo starts on the first letter and runs for a reader who allows motion', () => {
  // Arrange
  const isReducedMotion = false

  // Act
  const state = initialDemoState(isReducedMotion)

  // Assert
  expect(state).toEqual({
    sceneIndex: 0,
    step: 0,
    isPlaying: true,
    isReducedMotion: false,
  })
})

test('the demo stands still on its last frame for a reader who asked for less motion', () => {
  // Arrange
  const isReducedMotion = true

  // Act
  const state = initialDemoState(isReducedMotion)

  // Assert
  expect(state).toEqual({
    sceneIndex: 2,
    step: 1,
    isPlaying: false,
    isReducedMotion: true,
  })
})

test('a tick types the next letter of the request', () => {
  // Arrange
  const state = initialDemoState(false)

  // Act
  const next = demoReducer(state, { type: 'tick' })

  // Assert
  expect(typedTextOf(next)).toBe('A')
})

test('after the last letter and its rest the loop moves to the answer, with no line drawn yet', () => {
  // Arrange
  const state = {
    sceneIndex: 0,
    step: 31,
    isPlaying: true,
    isReducedMotion: false,
  }

  // Act
  const next = demoReducer(state, { type: 'tick' })

  // Assert
  expect(next.sceneIndex).toBe(1)
  expect(answerLinesOf(next)).toEqual([])
})

test('the answer draws its lines one by one and keeps them all in the next scene', () => {
  // Arrange
  const second = {
    sceneIndex: 1,
    step: 2,
    isPlaying: true,
    isReducedMotion: false,
  }
  const third = {
    sceneIndex: 2,
    step: 0,
    isPlaying: true,
    isReducedMotion: false,
  }

  // Act
  const lines = answerLinesOf(second)
  const kept = answerLinesOf(third)

  // Assert
  expect(lines).toEqual([
    'Found the upload step in sync.ts',
    'Wrapping the call in a retry, three tries',
  ])
  expect(kept).toHaveLength(3)
})

test('after the last scene the loop starts again from the first letter', () => {
  // Arrange
  const state = {
    sceneIndex: 2,
    step: 1,
    isPlaying: true,
    isReducedMotion: false,
  }

  // Act
  const next = demoReducer(state, { type: 'tick' })

  // Assert
  expect(next).toEqual({
    sceneIndex: 0,
    step: 0,
    isPlaying: true,
    isReducedMotion: false,
  })
})

test('pausing stops the clock, so no step is due until the reader plays again', () => {
  // Arrange
  const running = initialDemoState(false)

  // Act
  const paused = demoReducer(running, { type: 'toggle' })

  // Assert
  expect(delayOf(running)).toBe(65)
  expect(delayOf(paused)).toBeNull()
})

test('each scene rests longer after its last step than between its steps', () => {
  // Arrange
  const typing = {
    sceneIndex: 0,
    step: 31,
    isPlaying: true,
    isReducedMotion: false,
  }
  const answering = {
    sceneIndex: 1,
    step: 3,
    isPlaying: true,
    isReducedMotion: false,
  }

  // Act
  const typingRest = delayOf(typing)
  const answeringRest = delayOf(answering)

  // Assert
  expect(typingRest).toBe(900)
  expect(answeringRest).toBe(1400)
})

test('asking for less motion while the demo runs stops it on the last frame', () => {
  // Arrange
  const running = demoReducer(initialDemoState(false), { type: 'tick' })

  // Act
  const stopped = demoReducer(running, { type: 'reduced-motion', isOn: true })

  // Assert
  expect(stopped).toEqual({
    sceneIndex: 2,
    step: 1,
    isPlaying: false,
    isReducedMotion: true,
  })
})

test('a reader who pressed Play under reduced motion is not stopped again by the same setting', () => {
  // Arrange
  const playing = demoReducer(initialDemoState(true), { type: 'toggle' })

  // Act
  const next = demoReducer(playing, { type: 'reduced-motion', isOn: true })

  // Assert
  expect(next).toBe(playing)
})

test('the caption names the place and the name of the scene on show', () => {
  // Arrange
  const state = {
    sceneIndex: 1,
    step: 0,
    isPlaying: true,
    isReducedMotion: false,
  }

  // Act
  const caption = captionOf(state)

  // Assert
  expect(caption).toBe('Scene 2 of 3: The agent answers')
})
