// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import FrostedNewsletter from './FrostedNewsletter.tsx'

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
 * Draws the specimen in a state and waits until it is on the page.
 *
 * @param initialState - The state the specimen starts in.
 */
async function drawSpecimen(initialState: 'open' | 'closed'): Promise<void> {
  await act(async () => {
    root.render(<FrostedNewsletter initialState={initialState} />)
  })
}

/**
 * Finds the open dialog.
 *
 * @returns The dialog, or `null` while none is open.
 */
function openDialog(): HTMLElement | null {
  return document.querySelector('[role="dialog"]')
}

/**
 * Finds the email field of the dialog.
 *
 * @returns The field.
 * @throws When the dialog has none.
 */
function emailField(): HTMLInputElement {
  const field = document.querySelector<HTMLInputElement>('#newsletter-email')
  // A dialog with no field is a mistake of the test
  if (field === null) {
    throw new Error('The dialog has no email field.')
  }
  return field
}

/**
 * Types into the field the way a keyboard does: the browser's own setter, then an input event that React hears.
 *
 * @param field - The field.
 * @param text - What the field holds afterwards.
 */
async function typeInto(field: HTMLInputElement, text: string): Promise<void> {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set
  await act(async () => {
    setter?.call(field, text)
    field.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

/**
 * Finds the Subscribe button.
 *
 * @returns The button.
 * @throws When the dialog has none.
 */
function subscribeButton(): HTMLButtonElement {
  const button = Array.from(document.querySelectorAll('button')).find(
    (candidate) => candidate.textContent.trim() === 'Subscribe',
  )
  // A dialog with no button is a mistake of the test
  if (button === undefined) {
    throw new Error('The dialog has no Subscribe button.')
  }
  return button
}

/**
 * Reads the line under the form.
 *
 * @returns Its text.
 */
function hint(): string {
  return document.querySelector('#newsletter-hint')?.textContent ?? ''
}

test('the open state shows a dialog whose Subscribe button is dim and says why', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  const button = subscribeButton()

  // Assert
  expect(openDialog()).not.toBeNull()
  expect(button.getAttribute('aria-disabled')).toBe('true')
  expect(hint()).toBe('The button lights once the field holds a whole address.')
})

test('an address that is not whole yet is not called wrong while the reader types it', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  await typeInto(emailField(), 'reader@')

  // Assert
  expect(emailField().getAttribute('aria-invalid')).toBe('false')
  expect(hint()).toBe('Keep going: an address has a name, an @ and a domain.')
})

test('a press on the dim button marks the address wrong and sends nothing', async () => {
  // Arrange
  await drawSpecimen('open')
  await typeInto(emailField(), 'reader@mail')

  // Act
  await act(async () => {
    subscribeButton().click()
  })

  // Assert
  expect(emailField().getAttribute('aria-invalid')).toBe('true')
  expect(hint()).toBe(
    'That is not a whole address yet. It needs a name, an @ and a domain.',
  )
  expect(document.querySelector('[role="dialog"] h2')?.textContent).toBe(
    'One short note a week',
  )
})

test('a whole address lights the button, and sending it says the reader is on the list', async () => {
  // Arrange
  await drawSpecimen('open')
  await typeInto(emailField(), 'reader@mail.test')
  const wasLit = subscribeButton().getAttribute('aria-disabled')

  // Act
  await act(async () => {
    subscribeButton().click()
  })

  // Assert
  expect(wasLit).toBe('false')
  expect(document.querySelector('[role="dialog"] h2')?.textContent).toBe(
    'You are on the list',
  )
})

test('the close control carries the name Close and shuts the dialog', async () => {
  // Arrange
  await drawSpecimen('open')
  const close = document.querySelector<HTMLButtonElement>(
    'button[aria-label="Close"]',
  )

  // Act
  await act(async () => {
    close?.click()
  })

  // Assert
  expect(openDialog()).toBeNull()
})
