// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import CaretList from './CaretList.tsx'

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
    root.render(<CaretList initialState={initialState} />)
  })
}

/**
 * Finds the note line.
 *
 * @returns The field.
 * @throws When the page has none.
 */
function field(): HTMLInputElement {
  const found = container.querySelector<HTMLInputElement>(
    'input[aria-label="Note line"]',
  )
  // A page without the field is a mistake the test must show
  if (found === null) {
    throw new Error('The page has no note line.')
  }
  return found
}

/**
 * Lists the words of the rows that show.
 *
 * @returns The rows' text, in order.
 */
function rows(): string[] {
  return Array.from(container.querySelectorAll('[role="option"]')).map(
    (row) => row.textContent,
  )
}

/**
 * Types a text into the field the way a browser does, with the caret at the end, so that React sees the change.
 *
 * @param text - What the field holds after the edit.
 * @param inputType - The browser's name for the edit.
 */
async function typeInto(text: string, inputType = 'insertText'): Promise<void> {
  const input = field()
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set
  await act(async () => {
    setValue?.call(input, text)
    input.setSelectionRange(text.length, text.length)
    input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType }))
  })
}

/**
 * Presses a key in the field.
 *
 * @param key - The key's name.
 */
async function press(key: string): Promise<void> {
  await act(async () => {
    field().dispatchEvent(
      new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key }),
    )
  })
}

test('opens with the first guess written into the field, only its remainder selected, and eight of sixteen candidates listed', async () => {
  // Arrange
  await drawPage('open')

  // Act
  const input = field()

  // Assert
  expect(input.value).toBe('Bring the cards, and')
  expect(input.selectionStart).toBe(18)
  expect(input.selectionEnd).toBe(20)
  expect(rows()).toEqual([
    'a',
    'and',
    'are',
    'also',
    'after',
    'again',
    'always',
    'about',
  ])
  expect(container.textContent).toContain('Rows 1 to 8 of 16')
})

test('opens closed with an empty line, no list and a hint to type a letter', async () => {
  // Arrange
  await drawPage('closed')

  // Act
  const input = field()

  // Assert
  expect(input.value).toBe('')
  expect(rows()).toEqual([])
  expect(container.textContent).toContain('Type a letter to see completions.')
})

test('typing the next letter narrows the list and makes a new guess over the old remainder', async () => {
  // Arrange
  await drawPage('open')

  // Act
  await typeInto('Bring the cards, al')

  // Assert
  expect(field().value).toBe('Bring the cards, also')
  expect(field().selectionStart).toBe(19)
  expect(field().selectionEnd).toBe(21)
  expect(rows()).toEqual(['also', 'always', 'almost', 'along', 'already'])
  expect(container.textContent).toContain(
    '5 completions for al. Down and Up change the guess.',
  )
})

test('Down moves the highlight, tells the field which row is active and changes the selected remainder to that word', async () => {
  // Arrange
  await drawPage('open')
  await typeInto('Bring the cards, al')

  // Act
  await press('ArrowDown')

  // Assert
  const active = container.querySelector('[aria-selected="true"]')
  expect(active?.textContent).toBe('always')
  expect(field().getAttribute('aria-activedescendant')).toBe(active?.id)
  expect(field().value).toBe('Bring the cards, always')
  expect(field().selectionStart).toBe(19)
})

test('Enter takes the guess as typed text, closes the list and leaves nothing selected', async () => {
  // Arrange
  await drawPage('open')
  await typeInto('Bring the cards, al')

  // Act
  await press('Enter')

  // Assert
  expect(field().value).toBe('Bring the cards, also')
  expect(field().selectionStart).toBe(21)
  expect(field().selectionEnd).toBe(21)
  expect(rows()).toEqual([])
  expect(field().getAttribute('aria-expanded')).toBe('false')
})

test('Escape takes the guess out of the text and shuts the list', async () => {
  // Arrange
  await drawPage('open')
  await typeInto('Bring the cards, al')

  // Act
  await press('Escape')

  // Assert
  expect(field().value).toBe('Bring the cards, al')
  expect(rows()).toEqual([])
})

test('Backspace after a guess keeps the list and makes no new guess', async () => {
  // Arrange
  await drawPage('open')
  await typeInto('Bring the cards, al')

  // Act
  await typeInto('Bring the cards, al', 'deleteContentBackward')

  // Assert
  expect(field().value).toBe('Bring the cards, al')
  expect(rows()).toEqual(['also', 'always', 'almost', 'along', 'already'])
  expect(field().getAttribute('aria-activedescendant')).toBeNull()
})

test('a word that nothing begins with shows no list and says so', async () => {
  // Arrange
  await drawPage('open')

  // Act
  await typeInto('Bring the cards, zq')

  // Assert
  expect(rows()).toEqual([])
  expect(container.textContent).toContain('No completions for zq.')
})

test('pressing a row takes that word', async () => {
  // Arrange
  await drawPage('open')
  await typeInto('Bring the cards, al')
  const row = Array.from(container.querySelectorAll('[role="option"]')).find(
    (candidate) => candidate.textContent === 'along',
  )

  // Act
  await act(async () => {
    row?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })

  // Assert
  expect(field().value).toBe('Bring the cards, along')
  expect(rows()).toEqual([])
})

test('leaving the field makes the guess its value, as the authoring practices ask', async () => {
  // Arrange
  await drawPage('open')
  await typeInto('Bring the cards, al')

  // Act
  await act(async () => {
    field().dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
  })

  // Assert
  expect(field().value).toBe('Bring the cards, also')
  expect(rows()).toEqual([])
})

test('typing past the initial guess keeps the inline guess within maxLength and announces the limit when the line is full', async () => {
  // Arrange
  await drawPage('open')

  // Act
  await typeInto('Bring the cards, and w')
  const valueAfterW = field().value
  const limit = field().maxLength
  await typeInto('Bring the cards, and wh')
  const valueAfterWh = field().value
  await typeInto('Bring the cards, and when to g')

  // Assert
  expect(limit).toBe(30)
  expect(valueAfterW).toBe('Bring the cards, and we')
  expect(valueAfterW.length).toBeLessThanOrEqual(limit)
  expect(valueAfterWh).toBe('Bring the cards, and when')
  expect(field().value).toBe('Bring the cards, and when to g')
  expect(rows()).toEqual([])
  expect(container.textContent).toContain(
    'Line limit of 30 characters reached. Erase to type more.',
  )
})

test('a word with one candidate says it in the singular, 1 completion', async () => {
  // Arrange
  await drawPage('open')

  // Act
  await typeInto('Bring the cards, alm')

  // Assert
  expect(rows()).toEqual(['almost'])
  expect(container.textContent).toContain(
    '1 completion for alm. Down and Up change the guess.',
  )
})
