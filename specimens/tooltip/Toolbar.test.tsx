// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import Toolbar from './Toolbar.tsx'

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
    root.render(<Toolbar />)
  })
}

/**
 * Presses a button: one click.
 *
 * @param button - The button to press.
 */
async function press(button: HTMLButtonElement): Promise<void> {
  await act(async () => {
    button.click()
  })
}

/**
 * Finds a button by its accessible name or the words it shows.
 *
 * @param name - The name.
 * @returns The button.
 * @throws When the specimen has none.
 */
function buttonNamed(name: string): HTMLButtonElement {
  const button = Array.from(container.querySelectorAll('button')).find(
    (candidate) =>
      candidate.getAttribute('aria-label') === name ||
      candidate.textContent.trim() === name,
  )
  // A name the specimen does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The specimen has no button named ${name}.`)
  }
  return button
}

/**
 * Reads the status line, which says what the last press did.
 *
 * @returns The line's text.
 */
function statusLine(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

test('every icon button carries its name as an accessible name, because its picture says none', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = ['Bold', 'Italic', 'Add link', 'Share'].map((name) =>
    buttonNamed(name).getAttribute('aria-label'),
  )

  // Assert
  expect(names).toEqual(['Bold', 'Italic', 'Add link', 'Share'])
})

test('pressing Bold turns it on and the status line says it, for a reader who sees no tooltip', async () => {
  // Arrange
  await drawSpecimen()
  const bold = buttonNamed('Bold')

  // Act
  await press(bold)

  // Assert
  expect(bold.getAttribute('aria-pressed')).toBe('true')
  expect(statusLine()).toBe('Last press: Bold is on.')
})

test('Share stays focusable but says aria-disabled until the note is saved, and a press only explains', async () => {
  // Arrange
  await drawSpecimen()
  const share = buttonNamed('Share')

  // Act
  await press(share)

  // Assert
  expect(share.getAttribute('aria-disabled')).toBe('true')
  expect(share.disabled).toBe(false)
  expect(statusLine()).toBe('Last press: Share is off until the note is saved.')
})

test('Save note readies Share, and Reset takes it back to off with the first message', async () => {
  // Arrange
  await drawSpecimen()
  const share = buttonNamed('Share')

  // Act
  await press(buttonNamed('Save note'))
  const readyAfterSave = share.getAttribute('aria-disabled')
  await press(buttonNamed('Reset'))

  // Assert
  expect(readyAfterSave).toBeNull()
  expect(share.getAttribute('aria-disabled')).toBe('true')
  expect(statusLine()).toContain('Nothing pressed yet.')
})

test('the two buttons at the edges of the box are real buttons that say what they did', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await press(buttonNamed('Archive'))
  const afterArchive = statusLine()
  await press(buttonNamed('Trash'))

  // Assert
  expect(afterArchive).toBe('Last press: Archive: done.')
  expect(statusLine()).toBe('Last press: Trash: done.')
})

test('the key of states names every state of the tooltip, including the dismissed one, the flip and touch', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = Array.from(container.querySelectorAll('h3')).map(
    (heading) => heading.textContent,
  )

  // Assert
  expect(names).toEqual([
    'Rest',
    'Hover',
    'Keyboard focus',
    'Dismissed with Escape',
    'Press',
    'On',
    'Off, with a reason',
    'Flipped at an edge',
    'Touch',
  ])
})
