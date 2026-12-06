import { expect, test } from 'vitest'

import { MODE_WORDS, otherMode } from './one-card-model.ts'

test('the footer button of the sign-in card switches to sign-up, and the sign-up card switches back', () => {
  // Arrange
  const modes = ['sign-in', 'sign-up'] as const

  // Act
  const others = modes.map((mode) => otherMode(mode))

  // Assert
  expect(others).toEqual(['sign-up', 'sign-in'])
})

test('each mode names the other one on its footer button, so that the button always says where it goes', () => {
  // Arrange
  const signIn = MODE_WORDS['sign-in']
  const signUp = MODE_WORDS['sign-up']

  // Act
  const buttons = [signIn.switchTo, signUp.switchTo]

  // Assert
  expect(buttons).toEqual(['Sign up', 'Sign in'])
})
