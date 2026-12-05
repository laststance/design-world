import { expect, test } from 'vitest'

import {
  initialPasswordState,
  metCount,
  metRules,
  passwordReducer,
  ruleStatus,
  ruleStatuses,
} from './password-rules.ts'
import type { PasswordState } from './password-rules.ts'

/**
 * Types a value into the state the way the box does.
 *
 * @param state - The state before.
 * @param value - What the box holds after the change.
 * @returns The state after.
 */
function typed(state: PasswordState, value: string): PasswordState {
  return passwordReducer(state, { type: 'changed', value })
}

test('meets all three rules with a value of nine letters and digits, and none with an empty box', () => {
  // Arrange
  const good = 'alder2026'
  const empty = ''

  // Act
  const goodResults = metRules(good)
  const emptyResults = metRules(empty)

  // Assert
  expect(goodResults).toEqual({ length: true, mix: true, characters: true })
  expect(emptyResults).toEqual({
    length: false,
    mix: false,
    characters: false,
  })
})

test('puts the length edges at 8 and 20 characters', () => {
  // Arrange
  const values = [
    'a1a1a1a',
    'a1a1a1a1',
    'a1a1a1a1a1a1a1a1a1a1',
    'a1a1a1a1a1a1a1a1a1a1a',
  ]

  // Act
  const results = values.map((value) => metRules(value).length)

  // Assert
  expect(results).toEqual([false, true, true, false])
})

test('asks for a letter and a digit together, so letters alone and digits alone both miss the second rule', () => {
  // Arrange
  const values = ['abcdefgh', '12345678', 'abcd1234']

  // Act
  const results = values.map((value) => metRules(value).mix)

  // Assert
  expect(results).toEqual([false, false, true])
})

test('accepts the listed symbols and refuses a space, a quote and an accented letter', () => {
  // Arrange
  const values = ['alder-2026!', 'alder 2026', 'alder"2026', 'aldér2026']

  // Act
  const results = values.map((value) => metRules(value).characters)

  // Assert
  expect(results).toEqual([true, false, false, false])
})

test('counts the rules a result meets', () => {
  // Arrange
  const results = { length: true, mix: false, characters: true }

  // Act
  const count = metCount(results)

  // Assert
  expect(count).toBe(2)
})

test('shows a rule that is not met as pending until the reader has left the box, then as failed, and a met rule as met either way', () => {
  // Arrange
  const cases = [
    { isMet: false, showFailures: false },
    { isMet: false, showFailures: true },
    { isMet: true, showFailures: false },
    { isMet: true, showFailures: true },
  ]

  // Act
  const statuses = cases.map(({ isMet, showFailures }) =>
    ruleStatus(isMet, showFailures),
  )

  // Assert
  expect(statuses).toEqual(['pending', 'failed', 'met', 'met'])
})

test('gives the status of every rule at once', () => {
  // Arrange
  const results = { length: true, mix: false, characters: true }

  // Act
  const statuses = ruleStatuses(results, true)

  // Assert
  expect(statuses).toEqual({ length: 'met', mix: 'failed', characters: 'met' })
})

test('says nothing aloud while the reader types inside one band, and says all rules are met once they all are', () => {
  // Arrange
  const start = initialPasswordState()

  // Act
  const afterFirstKeys = typed(typed(start, 'a'), 'al')
  const afterAllMet = typed(afterFirstKeys, 'alder2026')

  // Assert
  expect(afterFirstKeys.announcement).toBe('')
  expect(afterAllMet.announcement).toBe('All 3 rules are met.')
})

test('says which rule stopped being met when a met password is changed into a short one', () => {
  // Arrange
  const met = typed(initialPasswordState(), 'alder2026')

  // Act
  const broken = typed(met, 'alder2')

  // Assert
  expect(broken.announcement).toBe('2 of 3 rules are met. Not met: length.')
})

test('does not call an empty box wrong when the reader only passes through it', () => {
  // Arrange
  const start = initialPasswordState()

  // Act
  const left = passwordReducer(start, { type: 'left' })

  // Assert
  expect(left.showFailures).toBe(false)
  expect(left.announcement).toBe('')
})

test('shows the failures and names them when the reader leaves a box that holds a value that misses a rule', () => {
  // Arrange
  const typedShort = typed(initialPasswordState(), 'alder')

  // Act
  const left = passwordReducer(typedShort, { type: 'left' })

  // Assert
  expect(left.showFailures).toBe(true)
  expect(left.announcement).toBe(
    '1 of 3 rules are met. Not met: length, letters and digits.',
  )
})

test('refuses a send that misses a rule, shows the failures and says it was not saved', () => {
  // Arrange
  const typedShort = typed(initialPasswordState(), 'alder')

  // Act
  const sent = passwordReducer(typedShort, { type: 'submit' })

  // Assert
  expect(sent.isDone).toBe(false)
  expect(sent.showFailures).toBe(true)
  expect(sent.announcement).toBe(
    'Not saved. 1 of 3 rules are met. Not met: length, letters and digits.',
  )
})

test('accepts a send that meets every rule, and a change of the value takes the acceptance back', () => {
  // Arrange
  const met = typed(initialPasswordState(), 'alder2026')

  // Act
  const sent = passwordReducer(met, { type: 'submit' })
  const edited = typed(sent, 'alder20266')

  // Assert
  expect(sent.isDone).toBe(true)
  expect(sent.announcement).toBe('Password saved. Nothing leaves this page.')
  expect(edited.isDone).toBe(false)
})

test('shows and hides the characters with the eye and changes nothing else', () => {
  // Arrange
  const start = typed(initialPasswordState(), 'alder')

  // Act
  const shown = passwordReducer(start, { type: 'toggle-reveal' })
  const hidden = passwordReducer(shown, { type: 'toggle-reveal' })

  // Assert
  expect(shown).toEqual({ ...start, isRevealed: true })
  expect(hidden).toEqual(start)
})
