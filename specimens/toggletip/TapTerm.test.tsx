// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import TapTerm from './TapTerm.tsx'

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
    root.render(<TapTerm initialState={initialState} />)
  })
}

/**
 * Finds the button of a term by its word.
 *
 * @param word - The term's word.
 * @returns The button.
 * @throws When the page has no such term.
 */
function termButton(word: string): HTMLButtonElement {
  const button = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent.trim() === word,
  )
  // A term the page does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The page has no term ${word}.`)
  }
  return button
}

/**
 * Presses a term the way a finger does: a click.
 *
 * @param word - The term's word.
 */
async function pressTerm(word: string): Promise<void> {
  await act(async () => {
    termButton(word).click()
  })
}

/**
 * Lists the words the live regions after the terms hold.
 *
 * @returns One text for each region, empty for a closed one.
 */
function liveTexts(): string[] {
  return Array.from(container.querySelectorAll('p [role="status"]')).map(
    (region) => region.textContent,
  )
}

test('the open state shows the tip of the first term in its live region and marks that term expanded', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  const texts = liveTexts()

  // Assert
  expect(termButton('anchor').getAttribute('aria-expanded')).toBe('true')
  expect(texts[0]).toContain(
    'The anchor is the element a small box is attached to.',
  )
  expect(texts[1]).toBe('')
})

test('a press on a closed term opens its tip, and a second press closes it', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  await pressTerm('anchor')
  const opened = liveTexts()[0]
  await pressTerm('anchor')

  // Assert
  expect(opened).toContain(
    'The anchor is the element a small box is attached to.',
  )
  expect(liveTexts()[0]).toBe('')
  expect(termButton('anchor').getAttribute('aria-expanded')).toBe('false')
})

test('opening another term closes the first, so that one tip is open at a time', async () => {
  // Arrange
  await drawSpecimen('closed')
  await pressTerm('anchor')

  // Act
  await pressTerm('gutter')

  // Assert
  expect(termButton('anchor').getAttribute('aria-expanded')).toBe('false')
  expect(termButton('gutter').getAttribute('aria-expanded')).toBe('true')
})

test('Escape closes the tip and the focus stays on the term', async () => {
  // Arrange
  await drawSpecimen('closed')
  await pressTerm('anchor')
  termButton('anchor').focus()

  // Act
  await act(async () => {
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )
  })

  // Assert
  expect(liveTexts()[0]).toBe('')
  expect(document.activeElement).toBe(termButton('anchor'))
})

test('a press anywhere outside the terms and the tip closes the tip', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  await act(async () => {
    container
      .querySelector('h1')
      ?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
  })

  // Assert
  expect(termButton('anchor').getAttribute('aria-expanded')).toBe('false')
})
