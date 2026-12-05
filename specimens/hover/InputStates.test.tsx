// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import InputStates from './InputStates.tsx'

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
  vi.unstubAllGlobals()
})

/**
 * Draws the specimen on a device that answers the given media queries with yes.
 *
 * @param yesQueries - The queries that match on the test's device.
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(yesQueries: readonly string[]): Promise<void> {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: yesQueries.includes(query),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
  await act(async () => {
    root.render(<InputStates />)
  })
}

/** The queries a desktop with a mouse answers yes to. */
const DESKTOP_QUERIES = [
  '(hover: hover)',
  '(any-hover: hover)',
  '(pointer: fine)',
  '(any-pointer: fine)',
]

/**
 * Finds the live card, the first one on the page.
 *
 * @returns The card.
 * @throws When the page has none.
 */
function liveCard(): HTMLElement {
  const card = container.querySelector<HTMLElement>('article[data-trail]')
  // A page with no card is a mistake of the test
  if (card === null) {
    throw new Error('The page has no card.')
  }
  return card
}

/**
 * Sends a pointer event to the live card.
 *
 * @param type - `pointerover`, `pointerout`, `pointerdown` or `pointerup`.
 * @param pointerType - `mouse`, `pen` or `touch`.
 * @returns Nothing.
 */
async function pointer(type: string, pointerType: string): Promise<void> {
  await act(async () => {
    liveCard().dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        pointerType,
        relatedTarget: null,
      }),
    )
  })
}

/**
 * Reads the name of the live card's state from the readout.
 *
 * @returns The name, such as `Hover`.
 */
function stateName(): string {
  return container.querySelector('[data-card-state-name]')?.textContent ?? ''
}

/**
 * Reads the sentence that says why the details show.
 *
 * @returns The sentence.
 */
function revealSentence(): string {
  return container.querySelector('[data-reveal]')?.textContent ?? ''
}

test('the page prints what a desktop says: it can hover and its pointer is precise', async () => {
  // Arrange
  await drawSpecimen(DESKTOP_QUERIES)

  // Act
  const lines = Array.from(
    container.querySelectorAll('[data-capabilities] > div'),
  ).map((row) => row.textContent)

  // Assert
  expect(lines).toEqual([
    '(hover: hover)hoverThe main input can hover',
    '(any-hover: hover)hoverAt least one input can hover',
    '(pointer: fine)fineThe main pointer is precise, like a mouse',
    '(any-pointer: fine)fineThe best pointer is precise, like a mouse',
  ])
})

test('the card rests with its details folded on a desktop', async () => {
  // Arrange
  await drawSpecimen(DESKTOP_QUERIES)

  // Act
  const details = liveCard().querySelector('[data-details]')

  // Assert
  expect(stateName()).toBe('Rest')
  expect(details?.getAttribute('data-shown')).toBe('false')
  expect(revealSentence()).toBe(
    'Details shown because: nothing yet: hover, focus or touch the card.',
  )
})

test('a mouse resting on the card lifts it into the hover state and unfolds the details', async () => {
  // Arrange
  await drawSpecimen(DESKTOP_QUERIES)

  // Act
  await pointer('pointerover', 'mouse')

  // Assert
  expect(stateName()).toBe('Hover')
  expect(
    liveCard().querySelector('[data-details]')?.getAttribute('data-shown'),
  ).toBe('true')
  expect(revealSentence()).toBe(
    'Details shown because: a pointer rests on the card.',
  )
})

test('the pointer leaving the card puts it back at rest', async () => {
  // Arrange
  await drawSpecimen(DESKTOP_QUERIES)
  await pointer('pointerover', 'mouse')

  // Act
  await pointer('pointerout', 'mouse')

  // Assert
  expect(stateName()).toBe('Rest')
})

test('a press on the card shows the press state', async () => {
  // Arrange
  await drawSpecimen(DESKTOP_QUERIES)
  await pointer('pointerover', 'mouse')

  // Act
  await pointer('pointerdown', 'mouse')

  // Assert
  expect(stateName()).toBe('Press')
})

test('judging the card as touch on a desktop shows the details at once and ignores a mouse', async () => {
  // Arrange
  await drawSpecimen(DESKTOP_QUERIES)
  const touchButton = Array.from(container.querySelectorAll('button')).find(
    (button) => button.textContent === 'Touch, no hover',
  )

  // Act
  act(() => {
    touchButton?.click()
  })
  await pointer('pointerover', 'mouse')

  // Assert
  expect(stateName()).toBe('Touch, no hover')
  expect(revealSentence()).toBe(
    'Details shown because: this card is judged as touch, which cannot hover.',
  )
  expect(touchButton?.getAttribute('aria-pressed')).toBe('true')
})

test('a phone is judged as touch without any choice and the report says nothing can hover', async () => {
  // Arrange
  await drawSpecimen(['(pointer: coarse)', '(any-pointer: coarse)'])

  // Act
  const verdict = container.querySelector('[data-verdict]')?.textContent

  // Assert
  expect(stateName()).toBe('Touch, no hover')
  expect(verdict).toBe(
    'This device cannot hover. Anything a hover would reveal must already be on the page.',
  )
})

test('a finger arriving over the card does not make it hover', async () => {
  // Arrange
  await drawSpecimen(DESKTOP_QUERIES)

  // Act
  await pointer('pointerover', 'touch')

  // Assert
  expect(stateName()).toBe('Rest')
})

test('pressing Open trail says which trail was opened in the live region', async () => {
  // Arrange
  await drawSpecimen(DESKTOP_QUERIES)
  const open = liveCard().querySelector('button')

  // Act
  act(() => {
    open?.click()
  })

  // Assert
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Opened Heron Marsh loop.',
  )
})

test('the second card is disabled, shows why it is closed without any hover, and its button cannot be pressed', async () => {
  // Arrange
  await drawSpecimen(DESKTOP_QUERIES)

  // Act
  const closed = container.querySelectorAll('article[data-trail]')[1]

  // Assert
  expect(closed?.getAttribute('data-card-state')).toBe('disabled')
  expect(
    closed?.querySelector('[data-details]')?.getAttribute('data-shown'),
  ).toBe('true')
  expect(closed?.querySelector('button')?.hasAttribute('disabled')).toBe(true)
})

test('the key under the cards names the six states', async () => {
  // Arrange
  await drawSpecimen(DESKTOP_QUERIES)

  // Act
  const names = Array.from(container.querySelectorAll('li h3')).map(
    (heading) => heading.textContent,
  )

  // Assert
  expect(names).toEqual([
    'Rest',
    'Hover',
    'Focus',
    'Press',
    'Touch, no hover',
    'Disabled',
  ])
})
