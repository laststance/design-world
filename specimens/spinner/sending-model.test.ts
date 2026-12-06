import { expect, test } from 'vitest'

import { initialSendState, sendReducer } from './sending-model.ts'

test('a specimen started open (?state=open) is already sending, so that an address can ask for the dimmed button with its line', () => {
  // Arrange
  const initial = 'open'

  // Act
  const state = initialSendState(initial)

  // Assert
  expect(state).toEqual({ phase: 'sending', willFail: false })
})

test('a specimen started closed, which is how the variant arrives, waits for a press, so that a reader can watch the send begin', () => {
  // Arrange
  const initial = 'closed'

  // Act
  const state = initialSendState(initial)

  // Assert
  expect(state).toEqual({ phase: 'ready', willFail: false })
})

test('a press on the button of a waiting form starts the send', () => {
  // Arrange
  const state = { phase: 'ready', willFail: false } as const

  // Act
  const next = sendReducer(state, { type: 'send' })

  // Assert
  expect(next).toEqual({ phase: 'sending', willFail: false })
})

test('a press while the send runs changes nothing, so that no second order is sent', () => {
  // Arrange
  const state = { phase: 'sending', willFail: false } as const

  // Act
  const next = sendReducer(state, { type: 'send' })

  // Assert
  expect(next).toBe(state)
})

test('a press after the order was taken changes nothing, so that no duplicate order is sent', () => {
  // Arrange
  const state = { phase: 'sent', willFail: false } as const

  // Act
  const next = sendReducer(state, { type: 'send' })

  // Assert
  expect(next).toBe(state)
})

test('a send that was set to be taken ends as sent', () => {
  // Arrange
  const state = { phase: 'sending', willFail: false } as const

  // Act
  const next = sendReducer(state, { type: 'finish' })

  // Assert
  expect(next).toEqual({ phase: 'sent', willFail: false })
})

test('a send that was set to fail ends as failed, and the button can be pressed again', () => {
  // Arrange
  const state = { phase: 'sending', willFail: true } as const

  // Act
  const failed = sendReducer(state, { type: 'finish' })
  const retried = sendReducer(failed, { type: 'send' })

  // Assert
  expect(failed).toEqual({ phase: 'failed', willFail: true })
  expect(retried).toEqual({ phase: 'sending', willFail: true })
})

test('an answer that arrives when no send is running is ignored', () => {
  // Arrange
  const state = { phase: 'ready', willFail: true } as const

  // Act
  const next = sendReducer(state, { type: 'finish' })

  // Assert
  expect(next).toBe(state)
})

test('starting over from a taken order puts the form back to waiting', () => {
  // Arrange
  const state = { phase: 'sent', willFail: false } as const

  // Act
  const next = sendReducer(state, { type: 'again' })

  // Assert
  expect(next).toEqual({ phase: 'ready', willFail: false })
})

test('choosing how the next send ends is kept without moving the form', () => {
  // Arrange
  const state = { phase: 'ready', willFail: false } as const

  // Act
  const next = sendReducer(state, { type: 'outcome', willFail: true })

  // Assert
  expect(next).toEqual({ phase: 'ready', willFail: true })
})
