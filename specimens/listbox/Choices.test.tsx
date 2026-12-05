// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import Choices from './Choices.tsx'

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
 */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<Choices />)
  })
}

/**
 * Finds a listbox by its name.
 *
 * @param name - The listbox's accessible name.
 * @returns The listbox's element.
 * @throws When the specimen has no such listbox.
 */
function listbox(name: string): HTMLElement {
  const found = Array.from(container.querySelectorAll('[role="listbox"]')).find(
    (candidate) => candidate.getAttribute('aria-label') === name,
  )
  // The specimen always has its two lists
  if (!(found instanceof HTMLElement)) {
    throw new Error(`The specimen has no listbox "${name}".`)
  }
  return found
}

/**
 * Finds an option of a listbox by its words, the detail at its end left out.
 *
 * @param name - The listbox's accessible name.
 * @param label - The option's words.
 * @returns The option's element.
 * @throws When the list has no such option.
 */
function option(name: string, label: string): HTMLElement {
  const found = Array.from(
    listbox(name).querySelectorAll('[role="option"]'),
  ).find((candidate) => candidate.textContent.startsWith(label))
  // A test only asks for an option that the list has
  if (!(found instanceof HTMLElement)) {
    throw new Error(`"${name}" has no option "${label}".`)
  }
  return found
}

/**
 * Presses a key on an element the way a keyboard does.
 *
 * @param target - The element that has the focus.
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
 * Reads the status line.
 *
 * @returns Its text.
 */
function statusText(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

test('the sound list is a listbox of one choice with Chime chosen, and Harp, which is not downloaded, is disabled', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const sounds = listbox('Reminder sound')

  // Assert
  expect(sounds.hasAttribute('aria-multiselectable')).toBe(false)
  expect(option('Reminder sound', 'Chime').getAttribute('aria-selected')).toBe(
    'true',
  )
  expect(option('Reminder sound', 'Harp').getAttribute('aria-disabled')).toBe(
    'true',
  )
  expect(option('Reminder sound', 'Harp').textContent).toContain(
    'Not downloaded',
  )
})

test('the notice list is a listbox of several choices in two groups, with Mentions and the always-on Security alerts chosen', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const topics = listbox('Notify me about')
  const groups = Array.from(topics.querySelectorAll('[role="group"]')).map(
    (group) => group.firstElementChild?.textContent,
  )

  // Assert
  expect(topics.getAttribute('aria-multiselectable')).toBe('true')
  expect(groups).toEqual(['Activity', 'Account'])
  expect(
    option('Notify me about', 'Mentions').getAttribute('aria-selected'),
  ).toBe('true')
  expect(
    option('Notify me about', 'Security alerts').getAttribute('aria-selected'),
  ).toBe('true')
  expect(
    option('Notify me about', 'Security alerts').getAttribute('aria-disabled'),
  ).toBe('true')
})

test('the Down arrow in the sound list chooses the next sound and the status line says so', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await press(option('Reminder sound', 'Chime'), 'ArrowDown')

  // Assert
  expect(
    option('Reminder sound', 'Dewdrop').getAttribute('aria-selected'),
  ).toBe('true')
  expect(option('Reminder sound', 'Chime').getAttribute('aria-selected')).toBe(
    'false',
  )
  expect(statusText()).toBe('Last change: Reminder sound is Dewdrop.')
})

test('a typed letter in the sound list chooses the sound that starts with it', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await press(option('Reminder sound', 'Chime'), 'g')

  // Assert
  expect(option('Reminder sound', 'Gust').getAttribute('aria-selected')).toBe(
    'true',
  )
})

test('Space in the notice list flips the focused option and the status line counts the notices that are on', async () => {
  // Arrange
  await drawSpecimen()
  await press(option('Notify me about', 'Mentions'), 'ArrowDown')

  // Act
  await press(option('Notify me about', 'Replies'), ' ')

  // Assert
  expect(
    option('Notify me about', 'Replies').getAttribute('aria-selected'),
  ).toBe('true')
  expect(statusText()).toBe(
    'Last change: Notify me about: Mentions, Replies, Security alerts (3 of 7).',
  )
})

test('a move of the focus alone in the notice list leaves the status line as it was', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await press(option('Notify me about', 'Mentions'), 'ArrowDown')

  // Assert
  expect(statusText()).toBe('Last change: Nothing changed yet.')
})

test('the key of states names every state of the listbox, including the option that is disabled and the range', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = Array.from(container.querySelectorAll('h3')).map(
    (heading) => heading.textContent,
  )

  // Assert
  expect(names).toEqual([
    'Option at rest',
    'Hover',
    'Keyboard focus',
    'Press',
    'Chosen',
    'Chosen and focused',
    'Several chosen',
    'Range chosen',
    'Option disabled',
    'Typeahead',
    'Longer than the box',
  ])
})

test('the list of keys names the keys of the pattern', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const keys = Array.from(container.querySelectorAll('dt kbd')).map(
    (key) => key.textContent,
  )

  // Assert
  expect(keys).toEqual([
    'Up, Down',
    'Home, End',
    'A letter',
    'Space',
    'Shift + Up, Down',
    'Shift + Space',
    'Ctrl + Shift + Home, End',
    'Ctrl + A',
  ])
})
