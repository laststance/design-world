import { expect, test } from 'vitest'

import {
  accountReducer,
  avatarNameOf,
  FIRST_MESSAGE,
  initialAccountState,
  PERSON,
} from './account-model.ts'

test('the sample app starts signed in, with nothing chosen', () => {
  // Arrange
  const state = initialAccountState()

  // Act
  const summary = [state.isSignedIn, state.message]

  // Assert
  expect(summary).toEqual([true, FIRST_MESSAGE])
})

test('the avatar is named after the person and says it opens an account menu', () => {
  // Arrange
  const person = PERSON.name

  // Act
  const name = avatarNameOf()

  // Assert
  expect(person).toBe('Riley Example')
  expect(name).toBe('Riley Example, account menu')
})

test('the person is made up: the address is on the example.com domain', () => {
  // Arrange
  const address = PERSON.email

  // Act
  const domain = address.split('@')[1]

  // Assert
  expect(domain).toBe('example.com')
})

test('choosing Settings says it would open and leaves the person signed in', () => {
  // Arrange
  const start = initialAccountState()

  // Act
  const after = accountReducer(start, { type: 'open-place', id: 'settings' })

  // Assert
  expect(after.isSignedIn).toBe(true)
  expect(after.message).toBe('Settings would open here.')
})

test('Sign out replaces the avatar with a Sign in button and says so', () => {
  // Arrange
  const start = initialAccountState()

  // Act
  const after = accountReducer(start, { type: 'sign-out' })

  // Assert
  expect(after.isSignedIn).toBe(false)
  expect(after.message).toBe(
    'Signed out. The avatar is replaced by a Sign in button.',
  )
})

test('Sign in brings the avatar back and names the person', () => {
  // Arrange
  const signedOut = accountReducer(initialAccountState(), { type: 'sign-out' })

  // Act
  const after = accountReducer(signedOut, { type: 'sign-in' })

  // Assert
  expect(after.isSignedIn).toBe(true)
  expect(after.message).toBe('Signed in as Riley Example. The avatar is back.')
})
