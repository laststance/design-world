// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import type { SpecimenProps } from '../specimen-state.ts'

import NavigationRail from './NavigationRail.tsx'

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
 * @param initialState - The state the specimen starts in.
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(
  initialState: SpecimenProps['initialState'],
): Promise<void> {
  await act(async () => {
    root.render(<NavigationRail initialState={initialState} />)
  })
}

/**
 * Finds a button of the rail by a word of its name: its `aria-label`, else its text (a badge's number comes before the
 * label in the text, so the word is looked for inside it).
 *
 * @param name - A word of the button's name.
 * @returns The button.
 * @throws When the rail has no such button.
 */
function railButton(name: string): HTMLButtonElement {
  const button = Array.from(
    container.querySelectorAll('nav[aria-label="Main"] button'),
  ).find(
    (candidate): candidate is HTMLButtonElement =>
      candidate instanceof HTMLButtonElement &&
      (candidate.getAttribute('aria-label') ?? candidate.textContent).includes(
        name,
      ),
  )
  // A name the rail does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The rail has no button named ${name}.`)
  }
  return button
}

/**
 * Presses a button.
 *
 * @param button - The button.
 * @returns Nothing: the press has been handled when it returns.
 */
async function press(button: HTMLButtonElement): Promise<void> {
  await act(async () => {
    button.click()
  })
}

/**
 * Reads the status line, which says what the last press did.
 *
 * @returns The line's text.
 */
function statusLine(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

/**
 * Reads the heading of the content pane.
 *
 * @returns The heading's text.
 */
function paneHeading(): string {
  return container.querySelector('#rail-pane-heading')?.textContent ?? ''
}

test('starts on the Inbox with Inbox marked as the current page and the Inbox pane on show', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  const inbox = railButton('Inbox')

  // Assert
  expect(inbox.getAttribute('aria-current')).toBe('page')
  expect(railButton('Calendar').hasAttribute('aria-current')).toBe(false)
  expect(paneHeading()).toBe('Inbox')
})

test('choosing Calendar moves aria-current to it, changes the pane and says so in the status line', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  await press(railButton('Calendar'))

  // Assert
  expect(railButton('Calendar').getAttribute('aria-current')).toBe('page')
  expect(railButton('Inbox').hasAttribute('aria-current')).toBe(false)
  expect(paneHeading()).toBe('Calendar')
  expect(statusLine()).toBe('Last press: Showing Calendar.')
})

test('pressing Reports, which is off, keeps the pane and says it is unavailable, while the item stays focusable', async () => {
  // Arrange
  await drawSpecimen('closed')
  await press(railButton('Files'))

  // Act
  await press(railButton('Reports'))

  // Assert
  expect(railButton('Reports').getAttribute('aria-disabled')).toBe('true')
  expect(railButton('Reports').hasAttribute('disabled')).toBe(false)
  expect(paneHeading()).toBe('Files')
  expect(statusLine()).toBe('Last press: Reports is unavailable on this plan.')
})

test('says what each badge means in hidden words after the label, so a screen reader hears 3 new on Inbox and New activity on Files', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  const inboxWords = railButton('Inbox').querySelector('.sr-only')?.textContent
  const filesWords = railButton('Files').querySelector('.sr-only')?.textContent
  const calendarWords = railButton('Calendar').querySelector('.sr-only')

  // Assert
  expect(inboxWords).toBe('3 new')
  expect(filesWords).toBe('New activity')
  expect(calendarWords).toBeNull()
})

test('starts collapsed in the closed state, and Menu expands the rail and collapses it again, saying which labels moved', async () => {
  // Arrange
  await drawSpecimen('closed')
  const menu = railButton('Menu')

  // Act
  const before = menu.getAttribute('aria-expanded')
  await press(menu)
  const afterOne = menu.getAttribute('aria-expanded')
  const messageOne = statusLine()
  await press(menu)

  // Assert
  expect(before).toBe('false')
  expect(afterOne).toBe('true')
  expect(messageOne).toBe(
    'Last press: Rail expanded: labels are beside the icons.',
  )
  expect(menu.getAttribute('aria-expanded')).toBe('false')
  expect(statusLine()).toBe(
    'Last press: Rail collapsed: labels are under the icons.',
  )
})

test('starts expanded in the open state, with the word Compose showing on the compose button', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  const compose = railButton('Compose')
  const word = compose.querySelector('span')

  // Assert
  expect(railButton('Menu').getAttribute('aria-expanded')).toBe('true')
  expect(word?.className).not.toContain('sr-only')
})

test('keeps the word Compose for a screen reader only while the rail is collapsed, and the button says nothing is sent when pressed', async () => {
  // Arrange
  await drawSpecimen('closed')
  const compose = railButton('Compose')

  // Act
  const word = compose.querySelector('span')
  await press(compose)

  // Assert
  expect(word?.className).toContain('sr-only')
  expect(statusLine()).toBe('Last press: Compose pressed. Nothing is sent.')
})
