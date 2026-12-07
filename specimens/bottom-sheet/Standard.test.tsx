// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import Standard from './Standard.tsx'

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
    root.render(<Standard initialState={initialState} />)
  })
}

/**
 * Presses an element the way a mouse does: one click.
 *
 * @param element - The element to press.
 */
async function press(element: Element): Promise<void> {
  await act(async () => {
    // happy-dom has no pointer model: one click is what a press comes to there
    if (element instanceof HTMLElement) {
      element.click()
    }
  })
}

/**
 * Finds the open sheet.
 *
 * @returns The sheet, or `null` while none is open.
 */
function openSheet(): HTMLElement | null {
  return document.querySelector('[role="dialog"]')
}

/**
 * Finds a pin of the map by the trail's name.
 *
 * @param name - The trail's name.
 * @returns The pin.
 * @throws When the map has no pin with the name.
 */
function pinNamed(name: string): HTMLButtonElement {
  const pin = Array.from(
    container.querySelectorAll('[role="group"] button'),
  ).find((candidate) => candidate.textContent.trim() === name)
  // A pin the map does not have is a mistake of the test
  if (!(pin instanceof HTMLButtonElement)) {
    throw new Error(`The map has no pin named ${name}.`)
  }
  return pin
}

/**
 * Reads the status line of the page, which says the last event.
 *
 * @returns Its text.
 */
function lastEvent(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

test('the closed state shows three pins and no sheet, and no pin is pressed', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  const pressed = ['Cedar Loop', 'Fox Ridge', 'Salt Marsh Walk'].map((name) =>
    pinNamed(name).getAttribute('aria-pressed'),
  )

  // Assert
  expect(openSheet()).toBeNull()
  expect(pressed).toEqual(['false', 'false', 'false'])
})

test('the open state shows the first trail in a sheet that does not take over the page: nothing is inert', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  const sheet = openSheet()

  // Assert
  expect(sheet?.textContent).toContain('Cedar Loop')
  // The samples of the key are pictures and inert; the page itself is not
  expect(
    container.querySelector('[inert]:not([aria-hidden="true"])'),
  ).toBeNull()
  expect(pinNamed('Cedar Loop').getAttribute('aria-pressed')).toBe('true')
})

test('pressing a pin with the sheet closed raises the sheet for that trail', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  await press(pinNamed('Salt Marsh Walk'))

  // Assert
  expect(openSheet()?.textContent).toContain('Salt Marsh Walk')
  expect(lastEvent()).toContain('Opened Salt Marsh Walk at half height.')
})

test('pressing another pin with the sheet open changes what it shows and says the map stayed usable', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  await press(pinNamed('Fox Ridge'))

  // Assert
  expect(openSheet()?.textContent).toContain('Fox Ridge')
  expect(pinNamed('Fox Ridge').getAttribute('aria-pressed')).toBe('true')
  expect(pinNamed('Cedar Loop').getAttribute('aria-pressed')).toBe('false')
  expect(lastEvent()).toContain(
    'Selected Fox Ridge. The page behind stayed usable.',
  )
})

test('the handle steps the sheet from half to full and back down, and Close closes it', async () => {
  // Arrange
  await drawSpecimen('open')
  const handle = (): HTMLButtonElement => {
    const button = openSheet()?.querySelector('button[aria-label$="sheet"]')
    // The sheet always has its handle
    if (!(button instanceof HTMLButtonElement)) {
      throw new Error('The sheet has no handle.')
    }
    return button
  }

  // Act
  await press(handle())
  const afterExpand = lastEvent()
  const nameAtFull = handle().getAttribute('aria-label')
  await press(handle())
  const afterCollapse = lastEvent()
  const close = Array.from(openSheet()?.querySelectorAll('button') ?? []).find(
    (button) => button.textContent.trim() === 'Close',
  )
  await press(close ?? container)

  // Assert
  expect(afterExpand).toContain('The sheet rests at full height.')
  expect(nameAtFull).toBe('Collapse sheet')
  expect(afterCollapse).toContain('The sheet rests at half height.')
  expect(openSheet()).toBeNull()
  expect(lastEvent()).toContain('Closed with the Close button.')
})
