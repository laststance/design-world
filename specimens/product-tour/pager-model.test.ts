import { expect, test } from 'vitest'

import {
  initialPagerState,
  PAGER_CAPTIONS,
  pagerCount,
  pagerReducer,
  stepAt,
} from './pager-model.ts'

test('counts the steps as n of 3 in words', () => {
  // Arrange
  const stepIndex = 1

  // Act
  const count = pagerCount(stepIndex)

  // Assert
  expect(count).toBe('2 of 3')
})

test('moves to the next step, slides forward and says which step it is', () => {
  // Arrange
  const state = initialPagerState(true)

  // Act
  const next = pagerReducer(state, { type: 'next' })

  // Assert
  expect(next.stepIndex).toBe(1)
  expect(next.direction).toBe('forward')
  expect(next.message).toBe('Step 2 of 3: Name a slot and choose who comes.')
})

test('wraps from the last step to the first when Next is pressed there', () => {
  // Arrange
  const onLast = { ...initialPagerState(true), stepIndex: 2 }

  // Act
  const next = pagerReducer(onLast, { type: 'next' })

  // Assert
  expect(next.stepIndex).toBe(0)
  expect(next.direction).toBe('forward')
})

test('wraps from the first step to the last when Previous is pressed there, sliding back', () => {
  // Arrange
  const state = initialPagerState(true)

  // Act
  const previous = pagerReducer(state, { type: 'previous' })

  // Assert
  expect(previous.stepIndex).toBe(2)
  expect(previous.direction).toBe('back')
})

test('closes with the step it was left on named, and opens again on the first step', () => {
  // Arrange
  const onSecond = pagerReducer(initialPagerState(true), { type: 'next' })

  // Act
  const closed = pagerReducer(onSecond, { type: 'close' })
  const reopened = pagerReducer(closed, { type: 'open' })

  // Assert
  expect(closed.isOpen).toBe(false)
  expect(closed.message).toBe('The tour was closed at 2 of 3.')
  expect(reopened.isOpen).toBe(true)
  expect(reopened.stepIndex).toBe(0)
})

test('finds the first step for a place that holds none', () => {
  // Arrange
  const stalePlace = 9

  // Act
  const step = stepAt(stalePlace)

  // Assert
  expect(step.id).toBe('hours')
})

test('lists every caption of the tour in the order of its steps, whose room the card keeps (#908)', () => {
  // Arrange
  const steps = [0, 1, 2]

  // Act
  const captions = steps.map((stepIndex) => stepAt(stepIndex).caption)

  // Assert
  expect(PAGER_CAPTIONS).toEqual(captions)
  expect(PAGER_CAPTIONS).toEqual([
    'Drag across the hours you are free',
    'Name a slot and choose who comes',
    'Share the plan with one press',
  ])
})
