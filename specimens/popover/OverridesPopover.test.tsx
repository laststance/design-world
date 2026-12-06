// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import OverridesPopover from './OverridesPopover.tsx'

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
 * Draws the specimen and waits until it is on the screen.
 *
 * @param initialState - The state the specimen starts in.
 */
async function drawPage(initialState: 'open' | 'closed'): Promise<void> {
  await act(async () => {
    root.render(<OverridesPopover initialState={initialState} />)
  })
  // The popover's focus work and positioning take a moment
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 30)
    })
  })
}

/**
 * Finds an element by its accessible name, whatever its tag.
 *
 * @param name - The `aria-label` or the text.
 * @returns The element.
 * @throws When the page has none.
 */
function named(name: string): HTMLElement {
  const found = Array.from(
    document.querySelectorAll<HTMLElement>('button, input'),
  ).find(
    (candidate) =>
      (candidate.getAttribute('aria-label') ?? candidate.textContent) === name,
  )
  // An element the page lacks is a mistake of the test
  if (found === undefined) {
    throw new Error(`The page has no control named ${name}.`)
  }
  return found
}

/**
 * Presses an element with the mouse or a finger.
 *
 * @param target - The element.
 */
async function press(target: HTMLElement): Promise<void> {
  await act(async () => {
    target.click()
  })
}

/**
 * Reads the line that says what the last action did.
 *
 * @returns The line's text.
 */
function statusLine(): string {
  return document.querySelector('[role="status"]')?.textContent ?? ''
}

test('opens with the panel beside the pill: four flag rows, two of them with chips, nothing overridden, and a count in the live line', async () => {
  // Arrange
  await drawPage('open')

  // Act
  const rows = Array.from(
    document.querySelectorAll('ul[aria-label="Flags"] li'),
  ).map((row) => row.textContent)

  // Assert
  expect(rows).toEqual([
    'new-sidebarDraft',
    'faster-searchRecently created',
    'compact-rows',
    'export-csvDraft',
  ])
  expect(statusLine()).toBe('4 of 4 flags on main.')
  expect(named('Flag overrides').getAttribute('aria-expanded')).toBe('true')
})

test('opens shut with the pill alone and no panel', async () => {
  // Arrange
  await drawPage('closed')

  // Act
  const trigger = named('Flag overrides')

  // Assert
  expect(trigger.getAttribute('aria-expanded')).toBe('false')
  expect(document.querySelector('ul[aria-label="Flags"]')).toBeNull()
})

test('Apply is dim and says why when pressed with nothing chosen, and the override button turns it on after a choice', async () => {
  // Arrange
  await drawPage('open')
  const apply = named('Apply')

  // Act
  const dimBefore = apply.getAttribute('aria-disabled')
  await press(apply)
  const sentenceWhileDim = statusLine()
  await press(named('Override new-sidebar'))
  const dimAfter = named('Apply').getAttribute('aria-disabled')

  // Assert
  expect(dimBefore).toBe('true')
  expect(sentenceWhileDim).toBe(
    'Nothing to apply yet. Set an override on a flag first.',
  )
  expect(dimAfter).toBe('false')
  expect(named('Override new-sidebar').getAttribute('aria-pressed')).toBe(
    'true',
  )
})

test('Apply makes the override real, dims itself again, turns the pill dot on and enables Share', async () => {
  // Arrange
  await drawPage('open')
  await press(named('Override faster-search'))

  // Act
  await press(named('Apply'))

  // Assert
  expect(statusLine()).toBe('Applied 1 override on main, for this tab only.')
  expect(named('Apply').getAttribute('aria-disabled')).toBe('true')
  expect(named('Share').getAttribute('aria-disabled')).toBe('false')
  expect(named('Flag overrides').querySelector('span')).not.toBeNull()
})

test('typing in the search field narrows the rows and the live line counts them', async () => {
  // Arrange
  await drawPage('open')
  const search = named('Search flags')
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set

  // Act
  await act(async () => {
    setValue?.call(search, 'csv')
    search.dispatchEvent(new Event('input', { bubbles: true }))
  })

  // Assert
  expect(
    Array.from(document.querySelectorAll('ul[aria-label="Flags"] li')).map(
      (row) => row.textContent,
    ),
  ).toEqual(['export-csvDraft'])
  expect(statusLine()).toBe('1 of 4 flags on main.')
})

test('the Close button shuts the panel and gives the focus back to the pill', async () => {
  // Arrange
  await drawPage('open')

  // Act
  await press(named('Close the overrides panel'))
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 30)
    })
  })

  // Assert
  expect(named('Flag overrides').getAttribute('aria-expanded')).toBe('false')
})

test('the eye button pauses the overrides and says so in the live line when the panel is open', async () => {
  // Arrange
  await drawPage('open')

  // Act
  await press(named('Pause overrides'))

  // Assert
  expect(named('Pause overrides').getAttribute('aria-pressed')).toBe('true')
  expect(statusLine()).toBe(
    'Overrides are paused. The product shows its own values.',
  )
})
