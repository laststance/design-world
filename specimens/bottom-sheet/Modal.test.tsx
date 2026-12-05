// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import Modal from './Modal.tsx'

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
    root.render(<Modal initialState={initialState} />)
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
 * Finds a button of the open sheet by its accessible name or its words.
 *
 * @param name - The name or the words.
 * @returns The button.
 * @throws When the sheet has no button with the name.
 */
function sheetButtonNamed(name: string): HTMLButtonElement {
  const button = Array.from(openSheet()?.querySelectorAll('button') ?? []).find(
    (candidate) =>
      candidate.getAttribute('aria-label') === name ||
      candidate.textContent.trim() === name,
  )
  // A name the sheet does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The sheet has no button named ${name}.`)
  }
  return button
}

/**
 * Reads the status line of the page, which says the last event.
 *
 * @returns Its text.
 */
function lastEvent(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

test('the closed state lists three trails with a Details button each and no sheet', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  const names = Array.from(container.querySelectorAll('ul button')).map(
    (button) => button.getAttribute('aria-label'),
  )

  // Assert
  expect(names).toEqual([
    'Details of Cedar Loop',
    'Details of Fox Ridge',
    'Details of Salt Marsh Walk',
  ])
  expect(openSheet()).toBeNull()
})

test('the open state shows the first trail in a modal sheet named by its title, with the handle saying Expand sheet', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  const sheet = openSheet()
  const titleId = sheet?.getAttribute('aria-labelledby') ?? ''

  // Assert
  expect(document.getElementById(titleId)?.textContent).toBe('Cedar Loop')
  expect(container.querySelector('[inert]')).not.toBeNull()
  expect(sheetButtonNamed('Expand sheet')).toBeInstanceOf(HTMLButtonElement)
})

test('pressing Details of Fox Ridge shows that trail at half height and the status line says so', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  await press(
    Array.from(container.querySelectorAll('ul button')).find(
      (button) => button.getAttribute('aria-label') === 'Details of Fox Ridge',
    ) ?? container,
  )

  // Assert
  expect(openSheet()?.textContent).toContain('Fox Ridge')
  expect(lastEvent()).toContain('Opened Fox Ridge at half height.')
})

test('the handle expands the sheet to full height and then collapses it, changing its name each time', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  await press(sheetButtonNamed('Expand sheet'))
  const afterExpand = lastEvent()
  const nameAtFull =
    sheetButtonNamed('Collapse sheet').getAttribute('aria-label')
  await press(sheetButtonNamed('Collapse sheet'))

  // Assert
  expect(afterExpand).toContain('The sheet rests at full height.')
  expect(nameAtFull).toBe('Collapse sheet')
  expect(lastEvent()).toContain('The sheet rests at half height.')
})

test('the Up arrow on the handle expands the sheet and the Down arrow collapses it', async () => {
  // Arrange
  await drawSpecimen('open')
  const handle = sheetButtonNamed('Expand sheet')

  // Act
  await act(async () => {
    handle.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }),
    )
  })
  const afterUp = lastEvent()
  await act(async () => {
    sheetButtonNamed('Collapse sheet').dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
    )
  })

  // Assert
  expect(afterUp).toContain('The sheet rests at full height.')
  expect(lastEvent()).toContain('The sheet rests at half height.')
})

test('the Close button closes the sheet and the status line says it was the button', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  await press(sheetButtonNamed('Close'))

  // Assert
  expect(openSheet()).toBeNull()
  expect(lastEvent()).toContain('Closed with the Close button.')
})

test('the facts of the trail stand in a region that takes the keyboard, so that it can scroll', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  const region = openSheet()?.querySelector('[role="region"]')

  // Assert
  expect(region?.getAttribute('aria-label')).toBe('Facts about Cedar Loop')
  expect(region?.getAttribute('tabindex')).toBe('0')
  expect(region?.querySelectorAll('dt').length).toBe(6)
})
