import { expect, test } from 'vitest'

import {
  answerLineOf,
  everyAnswerLine,
  consentReducer,
  describeSelection,
  EVERYTHING_OPTIONAL,
  initialConsentState,
  isFirstLayerShown,
  NOTHING_OPTIONAL,
  PURPOSES,
} from './consent-model.ts'
import type { ConsentAction, ConsentState } from './consent-model.ts'

/**
 * Runs a list of events through the reducer from the state a banner starts in.
 *
 * @param actions - What happens, in order.
 * @returns The state after the last event.
 */
function runFromBanner(actions: readonly ConsentAction[]): ConsentState {
  return actions.reduce(
    consentReducer,
    initialConsentState('first', null, true),
  )
}

test('a banner that opens with no answer in the tab shows its first layer and has stored nothing', () => {
  // Arrange
  const state = initialConsentState('first', null, true)

  // Act
  const isShown = isFirstLayerShown(state)

  // Assert
  expect(isShown).toBe(true)
  expect(state.answer).toBeNull()
})

test('a banner that opens in a tab that already holds an answer shows no layer, so that it never asks twice', () => {
  // Arrange
  const state = initialConsentState('first', NOTHING_OPTIONAL, true)

  // Act
  const isShown = isFirstLayerShown(state)

  // Assert
  expect(isShown).toBe(false)
  expect(state.answer).toEqual({
    preferences: false,
    analytics: false,
    marketing: false,
  })
})

test('a specimen opened closed shows no layer even before any answer', () => {
  // Arrange
  const state = initialConsentState('first', null, false)

  // Act
  const layer = state.layer

  // Assert
  expect(layer).toBe('none')
})

test('a dialog variant opens on the preference layer and not on a first layer', () => {
  // Arrange
  const state = initialConsentState('preferences', null, true)

  // Act
  const isShown = isFirstLayerShown(state)

  // Assert
  expect(state.layer).toBe('preferences')
  expect(isShown).toBe(false)
})

test('accepting allows all three optional purposes and ends the notice', () => {
  // Arrange
  const actions: ConsentAction[] = [{ type: 'accept' }]

  // Act
  const state = runFromBanner(actions)

  // Assert
  expect(state.layer).toBe('none')
  expect(state.answer).toEqual({
    preferences: true,
    analytics: true,
    marketing: true,
  })
})

test('refusing allows no optional purpose and ends the notice', () => {
  // Arrange
  const actions: ConsentAction[] = [{ type: 'reject' }]

  // Act
  const state = runFromBanner(actions)

  // Assert
  expect(state.layer).toBe('none')
  expect(state.answer).toEqual({
    preferences: false,
    analytics: false,
    marketing: false,
  })
})

test('opening the preference layer from a banner keeps the banner under it, with every switch off', () => {
  // Arrange
  const actions: ConsentAction[] = [{ type: 'openPreferences' }]

  // Act
  const state = runFromBanner(actions)

  // Assert
  expect(state.layer).toBe('preferences')
  expect(isFirstLayerShown(state)).toBe(true)
  expect(state.draft).toEqual({
    preferences: false,
    analytics: false,
    marketing: false,
  })
})

test('switches change the draft only: no answer is stored until Save', () => {
  // Arrange
  const actions: ConsentAction[] = [
    { type: 'openPreferences' },
    { type: 'setPurpose', id: 'analytics', isOn: true },
  ]

  // Act
  const state = runFromBanner(actions)

  // Assert
  expect(state.draft).toEqual({
    preferences: false,
    analytics: true,
    marketing: false,
  })
  expect(state.answer).toBeNull()
})

test('Save stores the switches as they stand and ends both layers', () => {
  // Arrange
  const actions: ConsentAction[] = [
    { type: 'openPreferences' },
    { type: 'setPurpose', id: 'marketing', isOn: true },
    { type: 'save' },
  ]

  // Act
  const state = runFromBanner(actions)

  // Assert
  expect(state.layer).toBe('none')
  expect(state.answer).toEqual({
    preferences: false,
    analytics: false,
    marketing: true,
  })
})

test('closing the preference layer without saving gives the banner back and changes no answer', () => {
  // Arrange
  const actions: ConsentAction[] = [
    { type: 'openPreferences' },
    { type: 'setPurpose', id: 'analytics', isOn: true },
    { type: 'closePreferences' },
  ]

  // Act
  const state = runFromBanner(actions)

  // Assert
  expect(state.layer).toBe('first')
  expect(state.answer).toBeNull()
})

test('closing a preference dialog that is the notice itself leaves no layer and stores no answer', () => {
  // Arrange
  const state = [{ type: 'closePreferences' } as const].reduce(
    consentReducer,
    initialConsentState('preferences', null, true),
  )

  // Act
  const layer = state.layer

  // Assert
  expect(layer).toBe('none')
  expect(state.answer).toBeNull()
})

test('Cookie settings brings the first layer back after an answer, with the answer given still kept', () => {
  // Arrange
  const actions: ConsentAction[] = [{ type: 'accept' }, { type: 'reopen' }]

  // Act
  const state = runFromBanner(actions)

  // Assert
  expect(state.layer).toBe('first')
  expect(state.answer).toEqual({
    preferences: true,
    analytics: true,
    marketing: true,
  })
})

test('a reopened preference layer opens on the switches of the answer given before', () => {
  // Arrange
  const actions: ConsentAction[] = [
    { type: 'openPreferences' },
    { type: 'setPurpose', id: 'preferences', isOn: true },
    { type: 'save' },
    { type: 'reopen' },
    { type: 'openPreferences' },
  ]

  // Act
  const state = runFromBanner(actions)

  // Assert
  expect(state.draft).toEqual({
    preferences: true,
    analytics: false,
    marketing: false,
  })
})

test('the words of an answer name what it allows', () => {
  // Arrange
  const some = { preferences: true, analytics: false, marketing: true }
  const one = { preferences: false, analytics: true, marketing: false }

  // Act
  const words = [
    describeSelection(null),
    describeSelection(EVERYTHING_OPTIONAL),
    describeSelection(NOTHING_OPTIONAL),
    describeSelection(one),
    describeSelection(some),
  ]

  // Assert
  expect(words).toEqual([
    'none yet',
    'all cookies',
    'necessary only',
    'necessary plus analytics',
    'necessary plus preferences and marketing',
  ])
})

test('the shop lists four purposes, the necessary one first and the first one with no optional switch', () => {
  // Arrange
  const ids = PURPOSES.map((purpose) => purpose.id)

  // Act
  const names = PURPOSES.map((purpose) => purpose.name)

  // Assert
  expect(ids).toEqual(['necessary', 'preferences', 'analytics', 'marketing'])
  expect(names[0]).toBe('Necessary cookies')
})

test('the answer line keeps the room of every answer it can say: none yet, all cookies, necessary only and each mix of purposes, each once', () => {
  // Arrange
  const noAnswer = answerLineOf(null)

  // Act
  const lines = everyAnswerLine()

  // Assert
  expect(noAnswer).toEqual({
    answer: 'none yet',
    rest: '. Only necessary storage runs.',
  })
  expect(lines.map((line) => line.answer)).toEqual([
    'none yet',
    'necessary only',
    'necessary plus marketing',
    'necessary plus analytics',
    'necessary plus analytics and marketing',
    'necessary plus preferences',
    'necessary plus preferences and marketing',
    'necessary plus preferences and analytics',
    'all cookies',
  ])
  expect(lines.at(-1)?.rest).toBe(
    '. Kept in this tab, as a real shop keeps it for months.',
  )
})
