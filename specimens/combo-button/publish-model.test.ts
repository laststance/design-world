import { expect, test } from 'vitest'

import {
  initialPublishState,
  isPublishBlocked,
  isMethodId,
  methodOf,
  publishReducer,
} from './publish-model.ts'

test('starts with the first way chosen, nothing running and the post a draft', () => {
  // Arrange
  const state = initialPublishState()

  // Act
  const title = methodOf(state.methodId).title

  // Assert
  expect(title).toBe('Publish now')
  expect(state.phase).toBe('idle')
  expect(state.status).toBe('Draft')
})

test('relabels the main button when another way is chosen and publishes nothing', () => {
  // Arrange
  const state = initialPublishState()

  // Act
  const next = publishReducer(state, { type: 'choose', methodId: 'tomorrow' })

  // Assert
  expect(methodOf(next.methodId).title).toBe('Publish tomorrow')
  expect(next.phase).toBe('idle')
  expect(next.status).toBe('Draft')
  expect(next.message).toBe(
    'The main button now says "Publish tomorrow". Nothing was published yet.',
  )
})

test('runs the chosen way on the main button and ends with its own status and result', () => {
  // Arrange
  const chosen = publishReducer(initialPublishState(), {
    type: 'choose',
    methodId: 'draft',
  })

  // Act
  const working = publishReducer(chosen, { type: 'run' })
  const done = publishReducer(working, { type: 'finish' })

  // Assert
  expect(working.phase).toBe('working')
  expect(working.message).toBe('Saving the post.')
  expect(done.phase).toBe('idle')
  expect(done.status).toBe('Draft')
  expect(done.message).toBe('The post is saved as a draft.')
})

test('turns both halves off while the work runs, so that neither a second press nor a new choice is taken', () => {
  // Arrange
  const working = publishReducer(initialPublishState(), { type: 'run' })

  // Act
  const again = publishReducer(working, { type: 'run' })
  const chosen = publishReducer(working, { type: 'choose', methodId: 'draft' })

  // Assert
  expect(isPublishBlocked(working)).toBe(true)
  expect(again).toBe(working)
  expect(chosen).toBe(working)
})

test('turns both halves off while the preview check fails, and on again when it passes', () => {
  // Arrange
  const failing = publishReducer(initialPublishState(), {
    type: 'fail-check',
    isFailing: true,
  })

  // Act
  const pressed = publishReducer(failing, { type: 'run' })
  const passing = publishReducer(failing, {
    type: 'fail-check',
    isFailing: false,
  })

  // Assert
  expect(isPublishBlocked(failing)).toBe(true)
  expect(pressed).toBe(failing)
  expect(isPublishBlocked(passing)).toBe(false)
})

test('knows the ids of the three ways and no other word', () => {
  // Arrange
  const words = ['now', 'tomorrow', 'draft', 'later']

  // Act
  const known = words.filter((word) => isMethodId(word))

  // Assert
  expect(known).toEqual(['now', 'tomorrow', 'draft'])
})
