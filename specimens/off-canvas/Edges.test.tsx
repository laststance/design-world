// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import Edges from './Edges.tsx'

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
    root.render(<Edges initialState="closed" />)
  })
}

/**
 * Finds a button or a radio by its words, anywhere on the page, the dialog's portal included.
 *
 * @param name - The words of the control.
 * @returns The control.
 * @throws When the page has no such control.
 */
function controlNamed(name: string): HTMLElement {
  const found = Array.from(
    document.body.querySelectorAll<HTMLElement>('button, [role="radio"]'),
  ).find((control) => control.textContent === name)
  // A page without the control is a mistake the test must show
  if (found === undefined) {
    throw new Error(`The page has no control named "${name}".`)
  }
  return found
}

/**
 * Presses a control, as a click does.
 *
 * @param name - The words of the control.
 */
async function press(name: string): Promise<void> {
  const control = controlNamed(name)
  await act(async () => {
    control.click()
  })
}

/**
 * Finds the open panel.
 *
 * @returns The dialog element, or `null` while nothing is open.
 */
function openPanel(): HTMLElement | null {
  return document.body.querySelector<HTMLElement>('[role="dialog"]')
}

test('the page opens with the panel away: no dialog, and only the Open the panel button', async () => {
  // Arrange
  // Act
  await drawSpecimen()

  // Assert
  expect(openPanel()).toBeNull()
  expect(controlNamed('Open the panel')).toBeDefined()
})

test('Open the panel brings in the Project details dialog from the right edge by default', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await press('Open the panel')

  // Assert
  expect(openPanel()?.getAttribute('aria-labelledby')).not.toBeNull()
  expect(openPanel()?.textContent).toContain('Project details')
  expect(openPanel()?.className).toContain('right-0')
})

test('the Left edge puts the panel at the left and the Bottom edge at the bottom', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await press('Left')
  await press('Open the panel')
  const leftClass = openPanel()?.className ?? ''
  await press('Close')
  await press('Bottom')
  await press('Open the panel')
  const bottomClass = openPanel()?.className ?? ''

  // Assert
  expect(leftClass).toContain('left-0')
  expect(bottomClass).toContain('bottom-0')
})

test('the Close button takes the panel away again', async () => {
  // Arrange
  await drawSpecimen()
  await press('Open the panel')

  // Act
  await press('Close')

  // Assert
  expect(openPanel()).toBeNull()
})

test('Escape takes the open panel away', async () => {
  // Arrange
  await drawSpecimen()
  await press('Open the panel')

  // Act
  await act(async () => {
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )
  })

  // Assert
  expect(openPanel()).toBeNull()
})

test('the Persistent form stands beside the page with no button, no edge choice and no dialog', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await press('Persistent form')

  // Assert
  expect(
    document.body.querySelector('aside[aria-label="Project details"]'),
  ).not.toBeNull()
  expect(
    Array.from(document.body.querySelectorAll('button')).some(
      (button) => button.textContent === 'Open the panel',
    ),
  ).toBe(false)
  expect(
    Array.from(document.body.querySelectorAll('[role="radio"]')).some(
      (radio) => radio.textContent === 'Left',
    ),
  ).toBe(false)
  expect(openPanel()).toBeNull()
})
