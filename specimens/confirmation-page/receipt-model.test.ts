import { expect, test } from 'vitest'

import {
  RECEIPT_WORDS,
  initialReceiptState,
  receiptReducer,
} from './receipt-model.ts'

test('a specimen that starts open is waiting for its receipt, which is what the still shows', () => {
  // Arrange
  const initial = 'open'

  // Act
  const state = initialReceiptState(initial)

  // Assert
  expect(state).toEqual({ phase: 'pending' })
})

test('a specimen that starts closed has its receipt ready, so a reader can see the end without waiting', () => {
  // Arrange
  const initial = 'closed'

  // Act
  const state = initialReceiptState(initial)

  // Assert
  expect(state).toEqual({ phase: 'ready' })
})

test('the end of the wait turns a pending receipt into a ready one', () => {
  // Arrange
  const state = { phase: 'pending' } as const

  // Act
  const next = receiptReducer(state, { type: 'finish' })

  // Assert
  expect(next).toEqual({ phase: 'ready' })
})

test('a press on the button while the receipt is pending opens nothing, so the page never claims a receipt that does not exist', () => {
  // Arrange
  const state = { phase: 'pending' } as const

  // Act
  const next = receiptReducer(state, { type: 'open' })

  // Assert
  expect(next).toBe(state)
})

test('opening a ready receipt moves to the opened phase', () => {
  // Arrange
  const state = { phase: 'ready' } as const

  // Act
  const next = receiptReducer(state, { type: 'open' })

  // Assert
  expect(next).toEqual({ phase: 'opened' })
})

test('a second end of the wait after the receipt is opened changes nothing', () => {
  // Arrange
  const state = { phase: 'opened' } as const

  // Act
  const next = receiptReducer(state, { type: 'finish' })

  // Assert
  expect(next).toBe(state)
})

test('restarting a ready receipt runs the wait again', () => {
  // Arrange
  const state = { phase: 'ready' } as const

  // Act
  const next = receiptReducer(state, { type: 'restart' })

  // Assert
  expect(next).toEqual({ phase: 'pending' })
})

test('restarting while the wait runs changes nothing, so a wait is never cut short', () => {
  // Arrange
  const state = { phase: 'pending' } as const

  // Act
  const next = receiptReducer(state, { type: 'restart' })

  // Assert
  expect(next).toBe(state)
})

test('the pending phase names its wait in words on the button and in the status line', () => {
  // Arrange
  const phase = 'pending'

  // Act
  const words = RECEIPT_WORDS[phase]

  // Assert
  expect(words.button).toBe('Preparing your receipt…')
  expect(words.status).toBe('Preparing your receipt. This takes a few seconds.')
  expect(words.lead).toBe(
    'Your order is paid and confirmed. One step is still running.',
  )
})
