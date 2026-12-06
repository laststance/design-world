// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import UpwardPanel from './UpwardPanel.tsx'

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
    root.render(<UpwardPanel initialState={initialState} />)
  })
}

/**
 * Finds the token input.
 *
 * @returns The input.
 * @throws When the page has none.
 */
function input(): HTMLInputElement {
  const found = container.querySelector<HTMLInputElement>('#token-input')
  // A page without the input is a mistake the test must show
  if (found === null) {
    throw new Error('The page has no token input.')
  }
  return found
}

/**
 * Lists the names of the rows that show.
 *
 * @returns The rows' names, in order.
 */
function rowNames(): string[] {
  return Array.from(container.querySelectorAll('[role="option"]')).map(
    (row) => row.querySelector('span')?.textContent ?? '',
  )
}

/**
 * Lists the names of the chips in the panel.
 *
 * @returns The chips' names, in order.
 */
function chipNames(): string[] {
  return Array.from(
    container.querySelectorAll('ul[aria-label="Tokens"] li'),
  ).map((chip) => chip.textContent)
}

/**
 * Types a text into the input the way a browser does, so that React sees the change.
 *
 * @param text - What the input holds after the edit.
 */
async function typeInto(text: string): Promise<void> {
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set
  await act(async () => {
    setValue?.call(input(), text)
    input().dispatchEvent(new Event('input', { bubbles: true }))
  })
}

/**
 * Presses a key in the input.
 *
 * @param key - The key's name.
 */
async function press(key: string): Promise<void> {
  await act(async () => {
    input().dispatchEvent(
      new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key }),
    )
  })
}

test('opens with the list above the input, nine pad rows each showing the effect it previews, and two chips', async () => {
  // Arrange
  await drawPage('open')

  // Act
  const names = rowNames()

  // Assert
  expect(names).toHaveLength(9)
  expect(names[0]).toBe('pad-1')
  expect(container.querySelector('[role="option"]')?.textContent).toContain(
    'padding: 0.25rem;',
  )
  expect(chipNames()).toEqual(['gap-2', 'round-md'])
  expect(input().getAttribute('aria-expanded')).toBe('true')
})

test('opens closed with no list, and the plus button is hidden until the input holds text', async () => {
  // Arrange
  await drawPage('closed')

  // Act
  const plus = container.querySelector('[aria-label="Add typed token"]')

  // Assert
  expect(rowNames()).toEqual([])
  expect(plus?.hasAttribute('data-empty')).toBe(true)
})

test('typing narrows the list live to three rows and shows the plus button', async () => {
  // Arrange
  await drawPage('closed')

  // Act
  await typeInto('fa')

  // Assert
  expect(rowNames()).toEqual(['fade-25', 'fade-50', 'fade-75'])
  expect(
    container
      .querySelector('[aria-label="Add typed token"]')
      ?.hasAttribute('data-empty'),
  ).toBe(false)
})

test('a name nothing holds closes the list, and the plus button adds it as a chip anyway', async () => {
  // Arrange
  await drawPage('closed')
  await typeInto('tilt-2')

  // Act
  const rowsWhileTyping = rowNames()
  await act(async () => {
    container
      .querySelector<HTMLElement>('[aria-label="Add typed token"]')
      ?.click()
  })

  // Assert
  expect(rowsWhileTyping).toEqual([])
  expect(chipNames()).toContain('tilt-2')
  expect(input().value).toBe('')
})

test('Down then Enter adds the second row as a chip, tells the live region and empties the input', async () => {
  // Arrange
  await drawPage('closed')
  await typeInto('fa')

  // Act
  await press('ArrowDown')
  const active = container.querySelector('[aria-selected="true"]')
  const activeId = input().getAttribute('aria-activedescendant')
  await press('Enter')

  // Assert
  expect(active?.id).toBe(activeId)
  expect(chipNames()).toContain('fade-50')
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Added fade-50.',
  )
  expect(input().value).toBe('')
})

test('Escape shuts the list and keeps what was typed', async () => {
  // Arrange
  await drawPage('closed')
  await typeInto('fa')

  // Act
  await press('Escape')

  // Assert
  expect(rowNames()).toEqual([])
  expect(input().value).toBe('fa')
})

test('unchecking a chip turns its item off and the readout counts it', async () => {
  // Arrange
  await drawPage('closed')
  const toggle = container.querySelector<HTMLElement>('[role="checkbox"]')

  // Act
  await act(async () => {
    toggle?.click()
  })

  // Assert
  expect(container.textContent).toContain('1 on, 1 off')
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'gap-2 is off.',
  )
})

test('the remove button takes a chip out and gives the focus to the input', async () => {
  // Arrange
  await drawPage('closed')

  // Act
  await act(async () => {
    container
      .querySelector<HTMLElement>('[aria-label="Remove round-md"]')
      ?.click()
  })

  // Assert
  expect(chipNames()).toEqual(['gap-2'])
  expect(document.activeElement).toBe(input())
})
