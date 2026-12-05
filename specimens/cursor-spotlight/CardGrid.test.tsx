// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import CardGrid from './CardGrid.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

/**
 * Sets what the reader's "reduce motion" setting answers.
 *
 * @param isReduced - Whether the reader asked for reduced motion.
 */
function setReducedMotion(isReduced: boolean): void {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: (query: string) => ({
      matches: isReduced && query.includes('reduce'),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  })
}

beforeEach(() => {
  setReducedMotion(false)
  // happy-dom has no layout: every element reports the box of a card at (100, 50)
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    () => ({
      left: 100,
      top: 50,
      right: 400,
      bottom: 210,
      x: 100,
      y: 50,
      width: 300,
      height: 160,
      toJSON: () => ({}),
    }),
  )
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

/**
 * Draws the specimen and waits until it is on the page.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawCards(): Promise<void> {
  await act(async () => {
    root.render(<CardGrid />)
  })
}

/**
 * Finds a live card by its id, leaving the samples of the key aside.
 *
 * @param id - The card's id.
 * @returns The card's frame.
 * @throws When the page has no such live card.
 */
function liveCard(id: string): HTMLElement {
  const card = container.querySelector<HTMLElement>(
    `[data-live-cards] [data-spotlight-card="${id}"]`,
  )
  // A card the page does not have is a mistake of the test
  if (card === null) {
    throw new Error(`The page has no live card ${id}.`)
  }
  return card
}

/**
 * Sends a pointer event to a card.
 *
 * @param card - The card.
 * @param type - The event's name.
 * @param pointerType - `mouse`, `pen` or `touch`.
 * @param clientX - The pointer's horizontal place on the screen.
 * @param clientY - The pointer's vertical place on the screen.
 * @returns Nothing.
 */
async function pointerEvent(
  card: HTMLElement,
  type: string,
  pointerType: string,
  clientX: number,
  clientY: number,
): Promise<void> {
  await act(async () => {
    const event = new MouseEvent(type, {
      bubbles: true,
      clientX,
      clientY,
    })
    Object.defineProperty(event, 'pointerType', { value: pointerType })
    card.dispatchEvent(event)
  })
}

test('three cards of the notice board are there, each with one button named after it', async () => {
  // Arrange
  // Act
  await drawCards()

  // Assert
  expect(
    Array.from(
      container.querySelectorAll('[data-live-cards] button'),
      (button) => button.textContent,
    ),
  ).toEqual(['Open trail maps', 'Open seed swaps', 'Open rain log'])
})

test('a mouse over a card puts the light under it, and leaving the card puts the light out', async () => {
  // Arrange
  await drawCards()
  const card = liveCard('seed-swaps')

  // Act
  await pointerEvent(card, 'pointermove', 'mouse', 130, 60)
  const lit = {
    isMarked: card.hasAttribute('data-pointer'),
    x: card.style.getPropertyValue('--x'),
    y: card.style.getPropertyValue('--y'),
  }
  await pointerEvent(card, 'pointerout', 'mouse', 0, 0)

  // Assert
  expect(lit).toEqual({ isMarked: true, x: '30px', y: '10px' })
  expect(card.hasAttribute('data-pointer')).toBe(false)
  expect(card.style.getPropertyValue('--x')).toBe('')
})

test('a finger on a card lights nothing', async () => {
  // Arrange
  await drawCards()
  const card = liveCard('trail-maps')

  // Act
  await pointerEvent(card, 'pointermove', 'touch', 130, 60)

  // Assert
  expect(card.hasAttribute('data-pointer')).toBe(false)
  expect(card.style.getPropertyValue('--x')).toBe('')
})

test('for a reader who asked for reduced motion the light stands at the middle of the top edge and does not follow the pointer', async () => {
  // Arrange
  setReducedMotion(true)
  await drawCards()
  const card = liveCard('rain-log')

  // Act
  await pointerEvent(card, 'pointermove', 'mouse', 130, 60)
  await pointerEvent(card, 'pointermove', 'mouse', 380, 200)

  // Assert
  expect(card.hasAttribute('data-pointer')).toBe(true)
  expect(card.style.getPropertyValue('--x')).toBe('150px')
  expect(card.style.getPropertyValue('--y')).toBe('0px')
})

test('pressing a card says which card was opened, and saying nothing before it', async () => {
  // Arrange
  await drawCards()
  const status = container.querySelector('[role="status"]')
  const before = status?.textContent
  const button = container.querySelector<HTMLButtonElement>(
    '[data-live-cards] [data-spotlight-card="rain-log"] button',
  )

  // Act
  await act(async () => {
    button?.click()
  })

  // Assert
  expect(before).toBe('')
  expect(status?.textContent).toBe('Opened Rain log.')
})

test('the key names the six states of the spotlight', async () => {
  // Arrange
  await drawCards()

  // Act
  const names = Array.from(
    container.querySelectorAll('li > div:last-child > h3'),
    (heading) => heading.textContent,
  )

  // Assert
  expect(names).toEqual([
    'Rest',
    'Pointer inside',
    'Pointer at the edge',
    'Keyboard focus',
    'Touch',
    'Reduced motion',
  ])
})
