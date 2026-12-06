import { expect, test } from 'vitest'

import {
  initialWelcomeState,
  stepLabel,
  triggerLabelOf,
  welcomeReducer,
} from './welcome-model.ts'

test('starts on the first step, open or closed as the variant asks', () => {
  // Arrange
  const opened = initialWelcomeState(true)
  const closed = initialWelcomeState(false)

  // Act
  const openStep = opened.stepIndex

  // Assert
  expect(opened.isOpen).toBe(true)
  expect(closed.isOpen).toBe(false)
  expect(openStep).toBe(0)
})

test('names the step in words the live line can say', () => {
  // Arrange
  const stepIndex = 2

  // Act
  const label = stepLabel(stepIndex)

  // Assert
  expect(label).toBe('Step 3 of 3')
})

test('moves on with Next, asks for focus on the new heading and tells the status line which step it is', () => {
  // Arrange
  const state = initialWelcomeState(true)

  // Act
  const next = welcomeReducer(state, { type: 'next' })

  // Assert
  expect(next.stepIndex).toBe(1)
  expect(next.focusRequest).toBe(1)
  expect(next.message).toBe('Step 2 of 3: Add what has run out.')
})

test('stays on the last step when Next is pressed there, since Get started is the press that ends the welcome', () => {
  // Arrange
  let state = initialWelcomeState(true)
  state = welcomeReducer(state, { type: 'next' })
  state = welcomeReducer(state, { type: 'next' })

  // Act
  const next = welcomeReducer(state, { type: 'next' })

  // Assert
  expect(next).toBe(state)
  expect(next.stepIndex).toBe(2)
})

test('stays on the first step when Back is pressed there', () => {
  // Arrange
  const state = initialWelcomeState(true)

  // Act
  const back = welcomeReducer(state, { type: 'back' })

  // Assert
  expect(back).toBe(state)
})

test('keeps the step when the welcome is closed part-way, and the trigger then offers Resume welcome', () => {
  // Arrange
  const onSecondStep = welcomeReducer(initialWelcomeState(true), {
    type: 'next',
  })

  // Act
  const closed = welcomeReducer(onSecondStep, { type: 'close' })
  const reopened = welcomeReducer(closed, { type: 'open' })

  // Assert
  expect(closed.isOpen).toBe(false)
  expect(triggerLabelOf(closed)).toBe('Resume welcome')
  expect(reopened.isOpen).toBe(true)
  expect(reopened.stepIndex).toBe(1)
})

test('offers Open welcome again after a welcome that was closed on its first step', () => {
  // Arrange
  const state = initialWelcomeState(true)

  // Act
  const closed = welcomeReducer(state, { type: 'close' })

  // Assert
  expect(triggerLabelOf(closed)).toBe('Open welcome')
})

test('finishes from the last step, puts the step back to the first and starts a fresh run on the next open', () => {
  // Arrange
  let state = initialWelcomeState(true)
  state = welcomeReducer(state, { type: 'next' })
  state = welcomeReducer(state, { type: 'next' })

  // Act
  const finished = welcomeReducer(state, { type: 'finish' })
  const reopened = welcomeReducer(finished, { type: 'open' })

  // Assert
  expect(finished.isOpen).toBe(false)
  expect(finished.message).toBe(
    'The welcome is finished. Open welcome shows it again.',
  )
  expect(triggerLabelOf(finished)).toBe('Open welcome')
  expect(reopened.stepIndex).toBe(0)
  expect(reopened.result).toBe('new')
})
