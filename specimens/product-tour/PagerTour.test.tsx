// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import PagerTour from './PagerTour.tsx'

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
    root.render(<PagerTour initialState={initialState} />)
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
 * Presses a button of the dialog by its accessible name.
 *
 * @param name - The button's label.
 * @throws When the dialog has no such button.
 */
async function pressInDialog(name: string): Promise<void> {
  const button = openDialog()?.querySelector(`[aria-label="${name}"]`)
  // A button the dialog does not have is a mistake of the test
  if (!(button instanceof HTMLElement)) {
    throw new Error(`The dialog has no button named ${name}.`)
  }
  await act(async () => {
    button.click()
  })
}

/**
 * Reads the pager's count.
 *
 * @returns The count's words, such as `1 of 3`.
 */
function pagerCountText(): string {
  const count = Array.from(openDialog()?.querySelectorAll('p') ?? []).find(
    (candidate) => /^\d of \d$/u.test(candidate.textContent.trim()),
  )
  return count?.textContent.trim() ?? ''
}

test('opens on 1 of 3 with the caption of the first picture in a live region', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  const caption = openDialog()?.querySelector('[role="status"]')?.textContent

  // Assert
  expect(pagerCountText()).toBe('1 of 3')
  expect(caption).toBe('Drag across the hours you are free')
})

test('goes round to 1 of 3 when Next is pressed on 3 of 3', async () => {
  // Arrange
  await drawSpecimen('open')
  await pressInDialog('Next step')
  await pressInDialog('Next step')

  // Act
  const onLast = pagerCountText()
  await pressInDialog('Next step')

  // Assert
  expect(onLast).toBe('3 of 3')
  expect(pagerCountText()).toBe('1 of 3')
})

test('closes from the corner button and says which step the tour was left on', async () => {
  // Arrange
  await drawSpecimen('open')
  await pressInDialog('Next step')

  // Act
  await pressInDialog('Close tour')

  // Assert
  expect(openDialog()).toBeNull()
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Last event: The tour was closed at 2 of 3.',
  )
})

test('moves with the arrow keys as the two buttons do', async () => {
  // Arrange
  await drawSpecimen('open')
  const dialog = openDialog()

  // Act
  await act(async () => {
    dialog?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
    )
  })
  const afterRight = pagerCountText()
  await act(async () => {
    dialog?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }),
    )
  })

  // Assert
  expect(afterRight).toBe('2 of 3')
  expect(pagerCountText()).toBe('1 of 3')
})
