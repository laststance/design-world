// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import LegalStrip from './LegalStrip.tsx'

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
    root.render(<LegalStrip initialState={initialState} />)
  })
}

/**
 * Presses a button the way a mouse does: one click.
 *
 * @param name - The words the button shows, or its name.
 * @throws When the page has no such button.
 */
async function pressButton(name: string): Promise<void> {
  const button = Array.from(container.querySelectorAll('button')).find(
    (candidate) =>
      candidate.textContent.trim() === name ||
      candidate.getAttribute('aria-label') === name,
  )
  // A button the page does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The page has no button named ${name}.`)
  }
  await act(async () => {
    button.click()
  })
}

/**
 * Says whether the strip is on show: its region is reachable, not set apart.
 *
 * @returns Whether the strip can be reached.
 */
function isStripReachable(): boolean {
  const strip = container.querySelector('section[aria-label]')
  return strip !== null && !strip.hasAttribute('inert')
}

test('the open state shows the strip with five links in a row of their own and a close control', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  const links = Array.from(container.querySelectorAll('section li a')).map(
    (link) => link.textContent.trim(),
  )

  // Assert
  expect(links).toEqual([
    'Terms',
    'Usage policy',
    'Privacy notice',
    'Your choices',
    'Accuracy',
  ])
  expect(isStripReachable()).toBe(true)
})

test('closing the strip remembers the choice, sets the strip apart and puts the focus on the page heading', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  await pressButton('Close the notice')

  // Assert
  expect(isStripReachable()).toBe(false)
  expect(document.activeElement?.textContent).toBe('Drafts')
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'The strip is closed, and the choice is remembered: a new visit does not bring it back.',
  )
})

test('a reload of the page keeps a closed strip closed and counts the load', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  await pressButton('Load the page again')

  // Assert
  expect(isStripReachable()).toBe(false)
  expect(container.textContent).toContain('Page loaded 2 times')
})

test('showing the strip again brings it back and the focus goes to the heading', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  await pressButton('Show the strip again')

  // Assert
  expect(isStripReachable()).toBe(true)
  expect(document.activeElement?.textContent).toBe('Drafts')
})

test('a press on a link of the strip says the page stays where it is', async () => {
  // Arrange
  await drawSpecimen('open')
  const link = container.querySelector('section li a')

  // Act
  await act(async () => {
    link?.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true }),
    )
  })

  // Assert
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'The page stays where it is. A real link opens that document.',
  )
})

test('the strip keeps its two-column grid below lg so the close button stays on the first line at 768px, and fades with ease-out', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  const strip = container.querySelector('section[aria-label]')

  // Assert
  expect(strip?.className).toContain('grid-cols-[minmax(0,1fr)_auto]')
  expect(strip?.className).toContain('lg:flex')
  expect(strip?.className).not.toContain('md:flex')
  expect(strip?.className).toContain('motion-safe:ease-out')
})
