// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import CredentialBlocks from './CredentialBlocks.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(async () => {
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  await act(async () => {
    root.render(<CredentialBlocks />)
  })
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
})

/**
 * Finds a button of the page by the words it shows or by its accessible label.
 *
 * @param name - The words.
 * @returns The button.
 * @throws When the page has no such button.
 */
function buttonNamed(name: string): HTMLButtonElement {
  const button = Array.from(
    container.querySelectorAll('form button, button'),
  ).find(
    (candidate) =>
      candidate.textContent.trim() === name ||
      candidate.getAttribute('aria-label') === name,
  )
  // A name the page does not have is a mistake of the test
  if (!(button instanceof HTMLButtonElement)) {
    throw new Error(`The page has no button named ${name}.`)
  }
  return button
}

/**
 * Presses a button the way a mouse does: one click.
 *
 * @param button - The button.
 */
async function press(button: HTMLButtonElement): Promise<void> {
  await act(async () => {
    button.click()
  })
}

/**
 * Finds the box of a block by its field name.
 *
 * @param name - The box's `name`.
 * @returns The input.
 * @throws When the page has no such box.
 */
function boxNamed(name: string): HTMLInputElement {
  const box = container.querySelector(`input[name="${name}"]`)
  // A box the page does not have is a mistake of the test
  if (!(box instanceof HTMLInputElement)) {
    throw new Error(`The page has no box named ${name}.`)
  }
  return box
}

test('the password is hidden at first, and Show reveals it while Hide covers it again', async () => {
  // Arrange
  const before = boxNamed('password').type

  // Act
  await press(buttonNamed('Show password'))
  const revealed = boxNamed('password').type
  await press(buttonNamed('Hide password'))
  const covered = boxNamed('password').type

  // Assert
  expect([before, revealed, covered]).toEqual(['password', 'text', 'password'])
})

test('pressing Sign in with the boxes empty shows an error under each block and puts the focus on the first box', async () => {
  // Arrange
  const signIn = buttonNamed('Sign in')

  // Act
  await press(signIn)

  // Assert
  expect(container.textContent).toContain(
    'Error: Enter the three digits of your branch code.',
  )
  expect(container.textContent).toContain(
    'Error: Enter the seven digits of your account number.',
  )
  expect(document.activeElement).toBe(boxNamed('branch'))
})

test('a key of the keypad types a digit into the box the keypad was opened for, and the line counts the characters', async () => {
  // Arrange
  const keypadButton = buttonNamed('On-page keypad')

  // Act
  await press(keypadButton)
  await press(buttonNamed('Digit 7'))

  // Assert
  expect(boxNamed('account').value).toBe('7')
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Account number: 1 of 7 characters.',
  )
})

test('with the sample details filled in, Sign in goes through and the line says so', async () => {
  // Arrange
  await press(buttonNamed('Fill sample details'))

  // Act
  await press(buttonNamed('Sign in'))

  // Assert
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Signed in. A real page opens your accounts here.',
  )
})
