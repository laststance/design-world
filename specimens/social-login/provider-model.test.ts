import { expect, test } from 'vitest'

import {
  INITIAL_PROVIDER_STATE,
  providerLine,
  providerReducer,
} from './provider-model.ts'

test('a press on a provider button starts the hand-off for that provider', () => {
  // Arrange
  const state = INITIAL_PROVIDER_STATE

  // Act
  const next = providerReducer(state, { type: 'press', provider: 'sso' })

  // Assert
  expect(next).toEqual({ phase: 'loading', provider: 'sso', willRefuse: false })
})

test('a second press while the hand-off is on its way changes nothing, so that no second window opens', () => {
  // Arrange
  const loading = providerReducer(INITIAL_PROVIDER_STATE, {
    type: 'press',
    provider: 'chertwhorl',
  })

  // Act
  const next = providerReducer(loading, { type: 'press', provider: 'sso' })

  // Assert
  expect(next).toBe(loading)
})

test('a hand-off that was set to agree ends as handed off', () => {
  // Arrange
  const loading = providerReducer(INITIAL_PROVIDER_STATE, {
    type: 'press',
    provider: 'chertwhorl',
  })

  // Act
  const next = providerReducer(loading, { type: 'finish' })

  // Assert
  expect(next.phase).toBe('handedOff')
})

test('a hand-off that was set to be refused ends as refused, and the button can be pressed again', () => {
  // Arrange
  const set = providerReducer(INITIAL_PROVIDER_STATE, {
    type: 'outcome',
    willRefuse: true,
  })
  const loading = providerReducer(set, {
    type: 'press',
    provider: 'chertwhorl',
  })

  // Act
  const refused = providerReducer(loading, { type: 'finish' })
  const again = providerReducer(refused, {
    type: 'press',
    provider: 'chertwhorl',
  })

  // Assert
  expect(refused.phase).toBe('refused')
  expect(again.phase).toBe('loading')
})

test('an answer that comes with no hand-off on its way is ignored', () => {
  // Arrange
  const state = INITIAL_PROVIDER_STATE

  // Act
  const next = providerReducer(state, { type: 'finish' })

  // Assert
  expect(next).toBe(state)
})

test('the live line names the provider while it is waited for and says nothing at rest', () => {
  // Arrange
  const loading = providerReducer(INITIAL_PROVIDER_STATE, {
    type: 'press',
    provider: 'chertwhorl',
  })

  // Act
  const atRest = providerLine(INITIAL_PROVIDER_STATE)
  const waiting = providerLine(loading)

  // Assert
  expect(atRest).toBe('')
  expect(waiting).toBe('Waiting for Chertwhorl…')
})

test('a refusal says in words that the provider did not confirm who you are and that nothing was created', () => {
  // Arrange
  const refused = {
    phase: 'refused',
    provider: 'sso',
    willRefuse: true,
  } as const

  // Act
  const line = providerLine(refused)

  // Assert
  expect(line).toBe(
    'Single sign-on did not confirm who you are. Nothing was created.',
  )
})
