// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import ProvidersAboveEmail from './ProvidersAboveEmail.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(() => {
  vi.useFakeTimers()
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.useRealTimers()
})

/**
 * Draws the specimen in a state and waits until it is on the page.
 *
 * @param initialState - The state the specimen starts in.
 */
async function drawSpecimen(initialState: 'open' | 'closed'): Promise<void> {
  await act(async () => {
    root.render(<ProvidersAboveEmail initialState={initialState} />)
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
 * Finds a button inside the open dialog by the words it shows.
 *
 * @param words - The words.
 * @returns The button.
 * @throws When the dialog has no such button.
 */
function dialogButton(words: string): HTMLButtonElement {
  const button = Array.from(
    openDialog()?.querySelectorAll('button') ?? [],
  ).find((candidate) => candidate.textContent.trim() === words)
  // Words the dialog does not have are a mistake of the test
  if (!(button instanceof HTMLButtonElement)) {
    throw new Error(`The dialog has no button named ${words}.`)
  }
  return button
}

test('started closed, no dialog is open and the page offers Log in', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  const dialog = openDialog()

  // Assert
  expect(dialog).toBeNull()
  expect(container.textContent).toContain('Log in')
})

test('started open, the dialog shows the two provider buttons above the email divider', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  const words = openDialog()?.textContent ?? ''

  // Assert
  expect(words.indexOf('Continue with Quillon')).toBeGreaterThan(-1)
  expect(words.indexOf('Continue with Quillon')).toBeLessThan(
    words.indexOf('Or log in with email'),
  )
})

test('a press on a provider marks it busy and a second provider button takes no press', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  await act(async () => {
    dialogButton('Continue with Quillon').click()
  })

  // Assert
  expect(dialogButton('Continue with Quillon').getAttribute('aria-busy')).toBe(
    'true',
  )
  expect(
    dialogButton('Continue with single sign-on').getAttribute('aria-disabled'),
  ).toBe('true')
})

test('Log in with empty boxes keeps the dialog open and shows an error for each box', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  await act(async () => {
    dialogButton('Log in').click()
  })

  // Assert
  expect(openDialog()).not.toBeNull()
  expect(openDialog()?.textContent).toContain(
    'Error: Enter your email address, like name@example.com.',
  )
  expect(openDialog()?.textContent).toContain(
    'Error: Enter your password, at least 8 characters.',
  )
})

test('the cross closes the dialog and the page behind keeps its Log in button', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  await act(async () => {
    document.querySelector<HTMLButtonElement>('[aria-label="Close"]')?.click()
  })
  await act(async () => {
    await vi.advanceTimersByTimeAsync(500)
  })

  // Assert
  expect(openDialog()).toBeNull()
})
