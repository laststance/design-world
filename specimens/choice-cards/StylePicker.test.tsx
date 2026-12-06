// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import StylePicker from './StylePicker.tsx'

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
    root.render(<StylePicker initialState={initialState} />)
  })
  // The dialog's focus work takes a moment
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 30)
    })
  })
}

/**
 * Lists the cards of the dialog with whether each is chosen.
 *
 * @returns One entry for each card: its words and its state.
 */
function cards(): { words: string; isChosen: boolean }[] {
  return Array.from(document.querySelectorAll('[role="radio"]')).map(
    (card) => ({
      words: card.textContent,
      isChosen: card.getAttribute('aria-checked') === 'true',
    }),
  )
}

/**
 * Finds a button of the page or the dialog by its words.
 *
 * @param words - The button's text or label.
 * @returns The button.
 * @throws When the page has none.
 */
function button(words: string): HTMLElement {
  const found = Array.from(document.querySelectorAll('button')).find(
    (candidate) =>
      (candidate.getAttribute('aria-label') ?? candidate.textContent) === words,
  )
  // A button the page lacks is a mistake of the test
  if (found === undefined) {
    throw new Error(`The page has no button ${words}.`)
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
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 30)
    })
  })
}

test('opens with nine cards in the dialog, each named by its style and palette word, and Harbour, Day chosen', async () => {
  // Arrange
  await drawPage('open')

  // Act
  const all = cards()

  // Assert
  expect(all).toHaveLength(9)
  expect(all.map((card) => card.words)).toContain('HarbourDay')
  expect(all.filter((card) => card.isChosen).map((card) => card.words)).toEqual(
    ['HarbourDay'],
  )
})

test('opens shut with the button, the style in force named and no card on the page', async () => {
  // Arrange
  await drawPage('closed')

  // Act
  const sentence = container.querySelector('[role="status"]')?.textContent

  // Assert
  expect(cards()).toEqual([])
  expect(sentence).toBe('Style in force: Harbour, Day')
})

test('choosing another card moves the choice to it and changes nothing on the page until Use this style', async () => {
  // Arrange
  await drawPage('open')
  const marsh = Array.from(
    document.querySelectorAll<HTMLElement>('[role="radio"]'),
  ).find((card) => card.textContent === 'MarshSage')

  // Act
  await press(marsh ?? document.body)

  // Assert
  expect(
    cards()
      .filter((card) => card.isChosen)
      .map((card) => card.words),
  ).toEqual(['MarshSage'])
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Style in force: Harbour, Day',
  )
})

test('Use this style shuts the dialog and the page says which style is in force', async () => {
  // Arrange
  await drawPage('open')
  const marsh = Array.from(
    document.querySelectorAll<HTMLElement>('[role="radio"]'),
  ).find((card) => card.textContent === 'MarshSage')
  await press(marsh ?? document.body)

  // Act
  await press(button('Use this style'))

  // Assert
  expect(cards()).toEqual([])
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Style in force: Marsh, Sage',
  )
})

test('Cancel shuts the dialog and forgets the choice, so the style in force is unchanged', async () => {
  // Arrange
  await drawPage('open')
  const plum = Array.from(
    document.querySelectorAll<HTMLElement>('[role="radio"]'),
  ).find((card) => card.textContent === 'PlumEvening')
  await press(plum ?? document.body)

  // Act
  await press(button('Cancel'))

  // Assert
  expect(cards()).toEqual([])
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Style in force: Harbour, Day',
  )
})
