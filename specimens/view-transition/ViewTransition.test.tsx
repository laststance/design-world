// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import ViewTransition from './ViewTransition.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

/** What the fake `startViewTransition` was asked for, and the way to end the transition. */
interface FakeTransition {
  readonly end: () => void
}

let transitions: FakeTransition[] = []
let root: Root
let container: HTMLElement

beforeEach(() => {
  transitions = []
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  Reflect.deleteProperty(document, 'startViewTransition')
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/**
 * Gives the document a `startViewTransition` that runs the update at once and ends when the test says.
 *
 * @returns Nothing: the transitions it starts are in `transitions`.
 */
function giveDocumentTheApi(): void {
  Reflect.set(document, 'startViewTransition', (update: () => void) => {
    const { promise, resolve } = Promise.withResolvers<undefined>()
    update()
    transitions.push({
      end: () => {
        resolve(undefined)
      },
    })
    return { finished: promise }
  })
}

/**
 * Draws the specimen on a screen that does, or does not, ask for less motion.
 *
 * @param isMotionReduced - Whether the person's system asks for less motion.
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(isMotionReduced = false): Promise<void> {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: isMotionReduced,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
  await act(async () => {
    root.render(<ViewTransition />)
  })
}

/**
 * Finds a button by words in its text.
 *
 * @param words - Words the button's text holds.
 * @returns The button.
 * @throws When the page has none.
 */
function buttonWith(words: string): HTMLButtonElement {
  const button = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent.includes(words),
  )
  // A button the page does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The page has no button with ${words}.`)
  }
  return button
}

/**
 * Presses a button, as a mouse or a finger does.
 *
 * @param words - Words the button's text holds.
 */
function press(words: string): void {
  act(() => {
    buttonWith(words).click()
  })
}

/**
 * Reads the name of the state from the status panel.
 *
 * @returns The state's name.
 */
function stateName(): string {
  return container.querySelector('[data-effect-phase]')?.textContent ?? ''
}

/**
 * Reads the line that says which path the last change took.
 *
 * @returns The line.
 */
function pathLine(): string {
  return container.querySelector('[data-effect-detail]')?.textContent ?? ''
}

test('the gallery opens on the list with six cards and no change made', async () => {
  // Arrange
  giveDocumentTheApi()

  // Act
  await drawSpecimen()

  // Assert
  expect(stateName()).toBe('List')
  expect(pathLine()).toBe('Last change: no change yet')
  expect(container.querySelectorAll('ul button')).toHaveLength(6)
})

test('pressing a card in a browser with the API opens the detail view and shows the transition running until it ends', async () => {
  // Arrange
  giveDocumentTheApi()
  await drawSpecimen()

  // Act
  press('Birch Row')

  // Assert
  expect(stateName()).toBe('Transition running')
  expect(pathLine()).toBe('Last change: animated by startViewTransition')
  expect(container.querySelector('article h2')?.textContent).toBe('Birch Row')
  expect(transitions).toHaveLength(1)
})

test('the shared name is on the tile of the opened card only, and on no other element of the page', async () => {
  // Arrange
  giveDocumentTheApi()
  await drawSpecimen()

  // Act
  press('Lantern Bay')

  // Assert
  const named = container.querySelectorAll('[data-shared="hero"]')
  expect(named).toHaveLength(1)
  expect(container.querySelector('article')?.contains(named[0] ?? null)).toBe(
    true,
  )
})

test('the card tile that was pressed carries the shared name in the list view as the reader goes back', async () => {
  // Arrange
  giveDocumentTheApi()
  await drawSpecimen()
  press('Plum Hollow')
  await act(async () => {
    transitions[0]?.end()
  })

  // Act
  press('Back to the list')

  // Assert
  const named = container.querySelectorAll('[data-shared="hero"]')
  expect(named).toHaveLength(1)
  expect(buttonWith('Plum Hollow').contains(named[0] ?? null)).toBe(true)
})

test('a press while the transition runs does nothing, and it works again once the transition ends', async () => {
  // Arrange
  giveDocumentTheApi()
  await drawSpecimen()
  press('Cedar Ridge')

  // Act
  press('Back to the list')
  const stateDuring = stateName()
  await act(async () => {
    transitions[0]?.end()
  })
  press('Back to the list')

  // Assert
  expect(stateDuring).toBe('Transition running')
  expect(transitions).toHaveLength(2)
  expect(container.querySelector('article')).toBeNull()
})

test('a browser without the API changes the view at once and says the method is missing', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press('Saffron Dunes')

  // Assert
  expect(stateName()).toBe('Detail')
  expect(pathLine()).toBe(
    'Last change: plain swap, the browser has no startViewTransition',
  )
  expect(container.querySelector('[data-vt-facts]')?.textContent).toContain(
    'startViewTransition missing',
  )
})

test('a reader who asked for less motion gets a plain swap even in a browser that has the API', async () => {
  // Arrange
  giveDocumentTheApi()
  await drawSpecimen(true)

  // Act
  press('Harbour Mist')

  // Assert
  expect(stateName()).toBe('Detail')
  expect(pathLine()).toBe('Last change: plain swap, reduced motion')
  expect(transitions).toHaveLength(0)
  expect(container.querySelector('[data-vt-facts]')?.textContent).toContain(
    'reduced motion asked for',
  )
})

test('opening a card puts the focus on Back, and going back returns it to the card that was opened', async () => {
  // Arrange
  await drawSpecimen(true)

  // Act
  press('Birch Row')
  const focusInDetail = document.activeElement?.textContent
  press('Back to the list')
  const focusInList = document.activeElement?.textContent

  // Assert
  expect(focusInDetail).toBe('←Back to the list')
  expect(focusInList).toBe('Birch Row')
})

test('pretending the API is missing gives a plain swap in a browser that has it', async () => {
  // Arrange
  giveDocumentTheApi()
  await drawSpecimen()
  const choice = Array.from(
    container.querySelectorAll<HTMLElement>('[role="radio"]'),
  ).find((candidate) => candidate.textContent === 'No startViewTransition')

  // Act
  act(() => {
    choice?.click()
  })
  press('Cedar Ridge')

  // Assert
  expect(pathLine()).toBe(
    'Last change: plain swap, the browser has no startViewTransition',
  )
  expect(transitions).toHaveLength(0)
})
