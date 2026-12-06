// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import PasswordRules from './PasswordRules.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(() => {
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
})

/**
 * Draws the specimen and waits until it is on the page.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<PasswordRules />)
  })
}

/**
 * Finds the password box.
 *
 * @returns The box.
 * @throws When the specimen has none.
 */
function passwordBox(): HTMLInputElement {
  const box = container.querySelector('input')
  // The specimen always has its box
  if (box === null) {
    throw new Error('The specimen has no password box.')
  }
  return box
}

/**
 * Types a value into the box the way a browser does, so that React sees the change.
 *
 * @param value - What the box holds after the change.
 */
async function typeIntoBox(value: string): Promise<void> {
  const box = passwordBox()
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set
  await act(async () => {
    setValue?.call(box, value)
    box.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

/**
 * Reads the status each row of the live list is in.
 *
 * @returns The rows' statuses in order.
 */
function rowStatuses(): (string | null)[] {
  return Array.from(
    container.querySelectorAll('[data-rules] [data-status]'),
  ).map((row) => row.getAttribute('data-status'))
}

/**
 * Reads what the live region says aloud.
 *
 * @returns The status line's text.
 */
function spoken(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

test('starts with the box masked, every rule waiting and nothing said aloud', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const box = passwordBox()

  // Assert
  expect(box.type).toBe('password')
  expect(rowStatuses()).toEqual(['pending', 'pending', 'pending'])
  expect(spoken()).toBe('')
})

test('switches a rule on as soon as the typed value meets it, without calling the others wrong', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await typeIntoBox('alder')

  // Assert
  expect(rowStatuses()).toEqual(['pending', 'pending', 'met'])
  expect(passwordBox().getAttribute('aria-invalid')).not.toBe('true')
})

test('ties the rules to the box as its description, so that a screen reader reads them when the box takes focus', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const describedBy = passwordBox().getAttribute('aria-describedby') ?? ''
  const description = describedBy
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent ?? '')
    .join(' ')

  // Assert
  expect(description).toContain('Between 8 and 20 characters.')
  expect(description).toContain('Not met yet.')
})

test('says all rules are met once, when the last one switches on', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await typeIntoBox('alder2026')

  // Assert
  expect(rowStatuses()).toEqual(['met', 'met', 'met'])
  expect(spoken()).toBe('All 3 rules are met.')
})

test('shows the eye as a pressed button that reveals the characters, and a second press hides them again', async () => {
  // Arrange
  await drawSpecimen()
  const eye = container.querySelector<HTMLButtonElement>('button[aria-pressed]')
  // The specimen always has its eye
  if (eye === null) {
    throw new Error('The specimen has no reveal button.')
  }

  // Act
  await act(async () => {
    eye.click()
  })
  const typeWhileShown = passwordBox().type
  const pressedWhileShown = eye.getAttribute('aria-pressed')
  await act(async () => {
    eye.click()
  })

  // Assert
  expect(typeWhileShown).toBe('text')
  expect(pressedWhileShown).toBe('true')
  expect(passwordBox().type).toBe('password')
  expect(eye.getAttribute('aria-pressed')).toBe('false')
})

test('sending a short password changes the waiting rules to failed and says it was not saved', async () => {
  // Arrange
  await drawSpecimen()
  await typeIntoBox('alder')
  const form = container.querySelector('form')

  // Act
  await act(async () => {
    form?.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    )
  })

  // Assert
  expect(rowStatuses()).toEqual(['failed', 'failed', 'met'])
  expect(spoken()).toBe(
    'Not saved. 1 of 3 rules are met. Not met: length, letters and digits.',
  )
  expect(passwordBox().getAttribute('aria-invalid')).toBe('true')
})
