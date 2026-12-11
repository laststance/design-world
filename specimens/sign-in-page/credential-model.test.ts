import { expect, test } from 'vitest'

import {
  INITIAL_CREDENTIALS,
  applyKey,
  credentialReducer,
  isAcceptable,
  statusSentencesOf,
  wrongFields,
} from './credential-model.ts'

test('a branch code is acceptable only with exactly its three digits', () => {
  // Arrange
  const values = ['104', '10', '1044', '10a']

  // Act
  const answers = values.map((value) => isAcceptable('branch', value))

  // Assert
  expect(answers).toEqual([true, false, false, false])
})

test('a password is acceptable with 8 to 32 letters, digits and the listed symbols, and not with a space', () => {
  // Arrange
  const values = ['Birch-Lantern-42', 'short1', 'has a space1', 'x'.repeat(33)]

  // Act
  const answers = values.map((value) => isAcceptable('password', value))

  // Assert
  expect(answers).toEqual([true, false, false, false])
})

test('every empty box is named wrong, in the order the blocks stand', () => {
  // Arrange
  const values = INITIAL_CREDENTIALS.values

  // Act
  const wrong = wrongFields(values)

  // Assert
  expect(wrong).toEqual(['branch', 'account', 'password'])
})

test('a digit key adds a digit while the box has room and stops at its length', () => {
  // Arrange
  const full = '5120381'

  // Act
  const added = applyKey('51', '2', 7)
  const stopped = applyKey(full, '9', 7)

  // Assert
  expect(added).toBe('512')
  expect(stopped).toBe('5120381')
})

test('the delete key takes the last character and leaves an empty box empty', () => {
  // Arrange
  const text = '512'

  // Act
  const shorter = applyKey(text, 'delete', 7)
  const empty = applyKey('', 'delete', 7)

  // Assert
  expect(shorter).toBe('51')
  expect(empty).toBe('')
})

test('pressing Show reveals the password and pressing Hide hides it again', () => {
  // Arrange
  const state = INITIAL_CREDENTIALS

  // Act
  const shown = credentialReducer(state, { type: 'reveal' })
  const hidden = credentialReducer(shown, { type: 'reveal' })

  // Assert
  expect(shown.isRevealed).toBe(true)
  expect(hidden.isRevealed).toBe(false)
})

test('the keypad button of a box opens its keypad, and the same button closes it', () => {
  // Arrange
  const state = INITIAL_CREDENTIALS

  // Act
  const opened = credentialReducer(state, { type: 'keypad', field: 'account' })
  const closed = credentialReducer(opened, {
    type: 'keypad',
    field: 'account',
  })

  // Assert
  expect(opened.keypadFor).toBe('account')
  expect(closed.keypadFor).toBeNull()
})

test('a keypad key types into the box the keypad is open for and into no other', () => {
  // Arrange
  const opened = credentialReducer(INITIAL_CREDENTIALS, {
    type: 'keypad',
    field: 'account',
  })

  // Act
  const typed = credentialReducer(opened, { type: 'key', key: '7' })

  // Assert
  expect(typed.values).toEqual({ branch: '', account: '7', password: '' })
  expect(typed.message).toBe('Account number: 1 of 7 characters.')
})

test('a sign-in with empty boxes says it did not go through and starts showing errors', () => {
  // Arrange
  const state = INITIAL_CREDENTIALS

  // Act
  const tried = credentialReducer(state, { type: 'submit' })

  // Assert
  expect(tried.wasTried).toBe(true)
  expect(tried.message).toBe('Not signed in. Fix the blocks marked Error.')
})

test('a sign-in with the sample details goes through', () => {
  // Arrange
  const filled = credentialReducer(INITIAL_CREDENTIALS, { type: 'fill' })

  // Act
  const tried = credentialReducer(filled, { type: 'submit' })

  // Assert
  expect(tried.message).toBe('Signed in. A real page opens your accounts here.')
})

test('the status line keeps the room of every sentence it can say, a full keypad box and each route among them', () => {
  // Arrange
  const routes = ['Forgot your password', 'Get a reset code by post']

  // Act
  const sentences = statusSentencesOf(routes)

  // Assert
  expect(sentences).toEqual([
    'Nothing has been sent.',
    'Signed in. A real page opens your accounts here.',
    'Not signed in. Fix the blocks marked Error.',
    'The boxes hold sample details.',
    'Account number: 7 of 7 characters.',
    'Login password: 32 of 32 characters.',
    'A real page opens "Forgot your password" here.',
    'A real page opens "Get a reset code by post" here.',
  ])
})
