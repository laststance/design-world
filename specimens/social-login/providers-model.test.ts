import { expect, test } from 'vitest'

import {
  INITIAL_EMAIL_FORM,
  emailError,
  emailFormReducer,
  isFormValid,
  passwordError,
} from './providers-model.ts'

test('an email address needs something, an at sign, a domain with a dot and no space', () => {
  // Arrange
  const addresses = [
    'mira@example.com',
    'mira',
    'mira@example',
    'mi ra@example.com',
  ]

  // Act
  const errors = addresses.map((address) => emailError(address))

  // Assert
  expect(errors).toEqual([
    undefined,
    'Enter your email address, like name@example.com.',
    'Enter your email address, like name@example.com.',
    'Enter your email address, like name@example.com.',
  ])
})

test('a password of eight characters is enough and one of seven is not', () => {
  // Arrange
  const passwords = ['abcdefgh', 'abcdefg']

  // Act
  const errors = passwords.map((password) => passwordError(password))

  // Assert
  expect(errors).toEqual([
    undefined,
    'Enter your password, at least 8 characters.',
  ])
})

test('the form is valid only with both boxes acceptable', () => {
  // Arrange
  const empty = INITIAL_EMAIL_FORM
  const filled = {
    email: 'mira@example.com',
    password: 'abcdefgh',
    wasTried: false,
  }

  // Act
  const answers = [isFormValid(empty), isFormValid(filled)]

  // Assert
  expect(answers).toEqual([false, true])
})

test('pressing Log in starts the errors, and clearing puts the form back to empty', () => {
  // Arrange
  const typed = emailFormReducer(INITIAL_EMAIL_FORM, {
    type: 'email',
    value: 'mira@example.com',
  })

  // Act
  const tried = emailFormReducer(typed, { type: 'try' })
  const cleared = emailFormReducer(tried, { type: 'clear' })

  // Assert
  expect(tried.wasTried).toBe(true)
  expect(cleared).toEqual({ email: '', password: '', wasTried: false })
})
