import { expect, test } from 'vitest'

import { PILL_WORDS, pillReducer } from './working-pill-model.ts'

test('a press on Stop while the work runs starts the stop, which the button says in words', () => {
  // Arrange
  const phase = 'working'

  // Act
  const next = pillReducer(phase, { type: 'press' })

  // Assert
  expect(next).toBe('stopping')
  expect(PILL_WORDS[next].button).toBe('Stopping')
})

test('a press on the dimmed button while the stop is on its way changes nothing, so a second press cannot undo the stop', () => {
  // Arrange
  const phase = 'stopping'

  // Act
  const next = pillReducer(phase, { type: 'press' })

  // Assert
  expect(next).toBe('stopping')
})

test('the end of the stop settles the pill on stopped and the button becomes Resume', () => {
  // Arrange
  const phase = 'stopping'

  // Act
  const next = pillReducer(phase, { type: 'settle' })

  // Assert
  expect(next).toBe('stopped')
  expect(PILL_WORDS[next].button).toBe('Resume')
})

test('a late end of a stop after the work has started again leaves the pill working', () => {
  // Arrange
  const phase = 'working'

  // Act
  const next = pillReducer(phase, { type: 'settle' })

  // Assert
  expect(next).toBe('working')
})

test('a press on Resume starts the work again with the dots and the light back', () => {
  // Arrange
  const phase = 'stopped'

  // Act
  const next = pillReducer(phase, { type: 'press' })

  // Assert
  expect(next).toBe('working')
  expect(PILL_WORDS[next].isMoving).toBe(true)
})

test('a stopped pill holds no dots and no light, and the other two phases hold both', () => {
  // Arrange
  const phases = ['working', 'stopping', 'stopped'] as const

  // Act
  const moving = phases.map((phase) => PILL_WORDS[phase].isMoving)

  // Assert
  expect(moving).toEqual([true, true, false])
})
