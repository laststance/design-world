// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import SteppedWelcome from './SteppedWelcome.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(() => {
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.unstubAllGlobals()
})

/**
 * Draws the specimen in a state and waits until it is on the page.
 *
 * @param initialState - The state the specimen starts in.
 */
async function drawSpecimen(initialState: 'open' | 'closed'): Promise<void> {
  await act(async () => {
    root.render(<SteppedWelcome initialState={initialState} />)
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
 * Presses a button of the dialog by the words it shows.
 *
 * @param name - The words.
 * @throws When the dialog has no such button.
 */
async function pressInDialog(name: string): Promise<void> {
  const button = Array.from(
    openDialog()?.querySelectorAll('button') ?? [],
  ).find((candidate) => candidate.textContent.trim() === name)
  // A button the dialog does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The dialog has no button named ${name}.`)
  }
  await act(async () => {
    button.click()
  })
}

/**
 * Reads the heading of the step on screen.
 *
 * @returns The heading's words, or an empty string while no dialog is open.
 */
function stepHeading(): string {
  return openDialog()?.querySelector('h2')?.textContent ?? ''
}

test('opens on the first step with a count that reads Step 1 of 3 and Back marked as doing nothing', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  const heading = stepHeading()
  const count = openDialog()?.querySelector('[role="status"]')?.textContent
  const back = Array.from(openDialog()?.querySelectorAll('button') ?? []).find(
    (button) => button.textContent.trim() === 'Back',
  )

  // Assert
  expect(heading).toBe('Welcome to Pinewick')
  expect(count).toBe('Step 1 of 3')
  expect(back?.getAttribute('aria-disabled')).toBe('true')
})

test('shows no dialog while closed, and only the trigger that raises it', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  const dialog = openDialog()

  // Assert
  expect(dialog).toBeNull()
  expect(container.textContent).toContain('Open welcome')
})

test('moves through the steps with Next and ends on Get started, which closes the welcome and says it is finished', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  await pressInDialog('Next')
  const middle = stepHeading()
  await pressInDialog('Next')
  const last = stepHeading()
  await pressInDialog('Get started')

  // Assert
  expect(middle).toBe('Add what has run out')
  expect(last).toBe('Tick things off in the shop')
  expect(openDialog()).toBeNull()
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Last event: The welcome is finished. Open welcome shows it again.',
  )
})

test('keeps the step when Close is pressed on the second step, and the trigger then reads Resume welcome', async () => {
  // Arrange
  await drawSpecimen('open')
  await pressInDialog('Next')

  // Act
  await pressInDialog('Close')

  // Assert
  expect(openDialog()).toBeNull()
  expect(container.textContent).toContain('Resume welcome')
})
