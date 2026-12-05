// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import Columns from './Columns.tsx'
import Phone from './Phone.tsx'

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
  vi.useRealTimers()
})

/**
 * Draws a layout of the specimen and waits until it is on the page.
 *
 * @param layout - The Columns specimen or the Phone one.
 * @returns Nothing: the page is in `container`.
 */
async function draw(layout: typeof Columns | typeof Phone): Promise<void> {
  const Layout = layout
  await act(async () => {
    root.render(<Layout />)
  })
}

/**
 * Finds the field that opens the panel.
 *
 * @returns The field's button.
 * @throws When the page has no such button.
 */
function field(): HTMLElement {
  const button = container.querySelector<HTMLElement>('button[aria-labelledby]')
  // A page without the field is a mistake of the test
  if (button === null) {
    throw new Error('The page has no field.')
  }
  return button
}

/**
 * Finds an option of the open panel by its words.
 *
 * @param label - The option's visible label.
 * @returns The option.
 * @throws When the open panel has no such option.
 */
function option(label: string): HTMLElement {
  const found = Array.from(
    document.querySelectorAll<HTMLElement>('[role="option"]'),
  ).find((candidate) => candidate.textContent.startsWith(label))
  // An option the panel lacks is a mistake of the test
  if (found === undefined) {
    throw new Error(`The panel has no option ${label}.`)
  }
  return found
}

/**
 * Presses a key on an element, as a keyboard does.
 *
 * @param target - The element that has the keyboard.
 * @param key - The key's name.
 */
async function press(target: HTMLElement, key: string): Promise<void> {
  await act(async () => {
    target.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    )
  })
}

/**
 * Presses an element with the mouse or a finger.
 *
 * @param target - The element to press.
 */
async function click(target: HTMLElement): Promise<void> {
  await act(async () => {
    target.click()
  })
}

test('the field says Choose a place before anything is chosen, and the state key names every state', async () => {
  // Arrange
  await draw(Columns)

  // Act
  const words = field().textContent
  const states = Array.from(container.querySelectorAll('h3')).map(
    (heading) => heading.textContent,
  )

  // Assert
  expect(words).toContain('Choose a place')
  expect(states).toEqual([
    'Empty field',
    'Chosen path',
    'Option at rest',
    'Hover',
    'Focus',
    'Press',
    'Open option',
    'On the chosen path',
    'Disabled option',
    'Loading column',
    'Empty column',
  ])
})

test('pressing the field opens a panel with the top places, and a place with a next level shows its column beside the first', async () => {
  // Arrange
  await draw(Columns)

  // Act
  await click(field())
  await click(option('Marlowe Coast'))

  // Assert
  expect(document.querySelectorAll('[role="listbox"]')).toHaveLength(2)
  expect(
    document.querySelector(
      '[role="listbox"][aria-label="Places in Marlowe Coast"]',
    )?.textContent,
  ).toContain('Ashby Reach')
})

test('choosing an end point closes the panel and writes the whole path in the field', async () => {
  // Arrange
  await draw(Columns)
  await click(field())
  await click(option('Highmoor'))
  await click(option('Cairn Vale'))

  // Act
  await click(option('Foxden'))

  // Assert
  expect(field().textContent).toContain('Highmoor / Cairn Vale / Foxden')
  expect(document.querySelector('[role="listbox"]')).toBeNull()
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Chosen: Highmoor / Cairn Vale / Foxden.',
  )
})

test('the panel opens again on the chosen path with the end point on the keyboard', async () => {
  // Arrange
  await draw(Columns)
  await click(field())
  await click(option('Marlowe Coast'))
  await click(option('Tern Point'))
  await click(option('Windle'))

  // Act
  await click(field())

  // Assert
  expect(document.querySelectorAll('[role="listbox"]')).toHaveLength(3)
  expect(option('Windle').getAttribute('aria-selected')).toBe('true')
  expect(option('Windle').getAttribute('tabindex')).toBe('0')
})

test('the keyboard opens a level with Right, goes back with Left and chooses with Enter', async () => {
  // Arrange
  await draw(Columns)
  await click(field())
  const first = option('Marlowe Coast')

  // Act
  await press(first, 'ArrowRight')
  const second = option('Ashby Reach')
  await press(second, 'ArrowRight')
  await press(option('Millbrook'), 'ArrowLeft')
  const keyboardAfterLeft =
    document.activeElement?.getAttribute('data-option-id')
  await press(option('Ashby Reach'), 'ArrowLeft')
  const columnsAfterSecondLeft =
    document.querySelectorAll('[role="listbox"]').length
  await press(option('Marlowe Coast'), 'ArrowRight')
  await press(option('Ashby Reach'), 'ArrowRight')
  await press(option('Millbrook'), 'Enter')

  // Assert
  expect(keyboardAfterLeft).toBe('ashby-reach')
  expect(columnsAfterSecondLeft).toBe(2)
  expect(field().textContent).toContain(
    'Marlowe Coast / Ashby Reach / Millbrook',
  )
})

test('a disabled place is not chosen and the message says it is unavailable', async () => {
  // Arrange
  await draw(Columns)
  await click(field())
  await click(option('Marlowe Coast'))
  await click(option('Ashby Reach'))

  // Act
  await click(option('Tern Wharf'))

  // Assert
  expect(option('Tern Wharf').getAttribute('aria-disabled')).toBe('true')
  expect(field().textContent).toContain('Choose a place')
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Tern Wharf is unavailable.',
  )
})

test('a branch that arrives later shows Loading places and then its list', async () => {
  // Arrange
  vi.useFakeTimers()
  await draw(Columns)
  await click(field())
  await click(option('Highmoor'))

  // Act
  await click(option('Eastfold'))
  const whileWaiting = document.querySelector(
    '[data-column-status="loading"]',
  )?.textContent
  await act(async () => {
    vi.advanceTimersByTime(900)
  })

  // Assert
  expect(whileWaiting).toBe('Loading places…')
  expect(document.querySelector('[data-column-status="loading"]')).toBeNull()
  expect(option('Pellam').textContent).toContain('Pellam')
})

test('a branch with nothing in it shows Nothing here yet', async () => {
  // Arrange
  await draw(Columns)
  await click(field())

  // Act
  await click(option('Quietfen'))

  // Assert
  expect(
    document.querySelector('[data-column-status="empty"]')?.textContent,
  ).toBe('Nothing here yet.')
})

test('the phone layout shows one list at a time with a Back button to the list before', async () => {
  // Arrange
  await draw(Phone)
  await click(field())

  // Act
  await click(option('Highmoor'))
  const listsAfterOpening = document.querySelectorAll('[role="listbox"]').length
  const back = Array.from(document.querySelectorAll('button')).find((button) =>
    button.textContent.includes('Back to Places'),
  )
  await click(back ?? field())

  // Assert
  expect(listsAfterOpening).toBe(1)
  expect(back?.textContent).toContain('Back to Places')
  expect(option('Highmoor').getAttribute('tabindex')).toBe('0')
})
