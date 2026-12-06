import { expect, test } from 'vitest'

import {
  initialOutlinedState,
  outlinedReducer,
  toastWords,
} from './outlined-model.ts'

test('the open state starts with a success toast on screen and messages held', () => {
  // Arrange
  const state = initialOutlinedState('open')

  // Act
  const snapshot = { shown: state.shown, isHeld: state.isHeld }

  // Assert
  expect(snapshot).toEqual({
    shown: { kind: 'success', serial: 1 },
    isHeld: true,
  })
})

test('a save shows the toast of the outcome that was chosen, each with its own words', () => {
  // Arrange
  const closed = initialOutlinedState('closed')

  // Act
  const shown = (['success', 'error', 'warning'] as const).map((kind) => {
    const chosen = outlinedReducer(closed, { type: 'choose', kind })
    return toastWords(
      outlinedReducer(chosen, { type: 'save' }).shown?.kind ?? 'success',
    )
  })

  // Assert
  expect(shown).toEqual([
    'Name was updated',
    'Name could not be saved. Try again.',
    'Name saved, but it is very long.',
  ])
})

test('a second save gives the toast a new serial, so that its time starts again', () => {
  // Arrange
  const first = outlinedReducer(initialOutlinedState('closed'), {
    type: 'save',
  })

  // Act
  const second = outlinedReducer(first, { type: 'save' })

  // Assert
  expect(first.shown?.serial).toBe(1)
  expect(second.shown?.serial).toBe(2)
})

test('closing takes the toast away and keeps the reader choice of outcome', () => {
  // Arrange
  const shown = outlinedReducer(
    outlinedReducer(initialOutlinedState('closed'), {
      type: 'choose',
      kind: 'warning',
    }),
    { type: 'save' },
  )

  // Act
  const closed = outlinedReducer(shown, { type: 'close' })

  // Assert
  expect(closed.shown).toBeNull()
  expect(closed.choice).toBe('warning')
})

test('the hold box turns the timer off and on', () => {
  // Arrange
  const state = initialOutlinedState('closed')

  // Act
  const held = outlinedReducer(state, { type: 'hold', isHeld: true })
  const freed = outlinedReducer(held, { type: 'hold', isHeld: false })

  // Assert
  expect([held.isHeld, freed.isHeld]).toEqual([true, false])
})
