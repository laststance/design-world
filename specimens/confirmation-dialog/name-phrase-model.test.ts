import { expect, test } from 'vitest'

import {
  gateLineOf,
  initialNamePhraseState,
  isGateMet,
  namePhraseReducer,
} from './name-phrase-model.ts'
import type { NamePhraseState } from './name-phrase-model.ts'

/**
 * Makes a state with both fields typed exactly, for a test that starts at the press.
 *
 * @returns The state with the gate met.
 */
function gateMetState(): NamePhraseState {
  return {
    ...initialNamePhraseState(true),
    typedName: 'ledger-notes',
    typedPhrase: 'delete my project',
  }
}

test('keeps Delete off while both fields are empty and says what turns it on', () => {
  // Arrange
  const state = initialNamePhraseState(true)

  // Act
  const isOn = isGateMet(state)
  const line = gateLineOf(state)

  // Assert
  expect(isOn).toBe(false)
  expect(line).toBe(
    'Delete stays off until the name and the phrase are both typed exactly.',
  )
})

test('keeps Delete off when only the name is typed and says that the phrase is still wrong', () => {
  // Arrange
  const state = {
    ...initialNamePhraseState(true),
    typedName: 'ledger-notes',
  }

  // Act
  const isOn = isGateMet(state)
  const line = gateLineOf(state)

  // Assert
  expect(isOn).toBe(false)
  expect(line).toBe('The phrase does not match yet. Delete stays off.')
})

test('turns Delete on only when both words match exactly, and a capital letter off is no match', () => {
  // Arrange
  const exact = gateMetState()
  const capital = { ...exact, typedName: 'Ledger-notes' }

  // Act
  const exactIsOn = isGateMet(exact)
  const capitalIsOn = isGateMet(capital)

  // Assert
  expect(exactIsOn).toBe(true)
  expect(capitalIsOn).toBe(false)
  expect(gateLineOf(exact)).toBe('Both match. Delete is on.')
})

test('does nothing when Delete is pressed before the gate is met', () => {
  // Arrange
  const state = { ...initialNamePhraseState(true), typedName: 'ledger-notes' }

  // Act
  const next = namePhraseReducer(state, { type: 'confirm' })

  // Assert
  expect(next).toBe(state)
})

test('starts the work on Delete with the gate met and keeps what was typed in the fields while it runs', () => {
  // Arrange
  const state = gateMetState()

  // Act
  const working = namePhraseReducer(state, { type: 'confirm' })

  // Assert
  expect(working.phase).toBe('working')
  expect(working.typedName).toBe('ledger-notes')
  expect(working.typedPhrase).toBe('delete my project')
})

test('turns away typing, Cancel and a second Delete while the work runs', () => {
  // Arrange
  const working = namePhraseReducer(gateMetState(), { type: 'confirm' })

  // Act
  const typed = namePhraseReducer(working, { type: 'name', text: 'x' })
  const cancelled = namePhraseReducer(working, { type: 'cancel' })
  const again = namePhraseReducer(working, { type: 'confirm' })

  // Assert
  expect(typed).toBe(working)
  expect(cancelled).toBe(working)
  expect(again).toBe(working)
})

test('closes the dialog and says the project was deleted when the pretend server answers well', () => {
  // Arrange
  const working = namePhraseReducer(gateMetState(), { type: 'confirm' })

  // Act
  const done = namePhraseReducer(working, { type: 'answer' })

  // Assert
  expect(done.isOpen).toBe(false)
  expect(done.phase).toBe('deleted')
  expect(done.message).toBe('ledger-notes was deleted.')
})

test('keeps the dialog open with everything typed when the pretend server fails, so that Delete can be pressed again', () => {
  // Arrange
  const armed = namePhraseReducer(gateMetState(), {
    type: 'fail-next',
    shouldFail: true,
  })
  const working = namePhraseReducer(armed, { type: 'confirm' })

  // Act
  const failed = namePhraseReducer(working, { type: 'answer' })
  const again = namePhraseReducer(failed, { type: 'confirm' })

  // Assert
  expect(failed.isOpen).toBe(true)
  expect(failed.phase).toBe('failed')
  expect(failed.typedName).toBe('ledger-notes')
  expect(failed.typedPhrase).toBe('delete my project')
  expect(again.phase).toBe('working')
})

test('empties both fields on Cancel and on every new opening, so that nothing typed earlier waits to be pressed', () => {
  // Arrange
  const state = gateMetState()

  // Act
  const cancelled = namePhraseReducer(state, { type: 'cancel' })
  const reopened = namePhraseReducer(state, { type: 'open' })

  // Assert
  expect(cancelled.typedName).toBe('')
  expect(cancelled.message).toBe('Cancelled. ledger-notes is untouched.')
  expect(reopened.typedName).toBe('')
  expect(reopened.typedPhrase).toBe('')
})
