// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import Columns from './Columns.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

/** Where the sample board stands on a screen the tests give it: each column and card by id, in pixels. */
const LAYOUT: Readonly<
  Record<string, { left: number; top: number; right: number; bottom: number }>
> = {
  board: { left: 0, top: 0, right: 400, bottom: 300 },
  todo: { left: 0, top: 0, right: 100, bottom: 300 },
  doing: { left: 110, top: 0, right: 210, bottom: 300 },
  done: { left: 220, top: 0, right: 320, bottom: 300 },
  outline: { left: 0, top: 20, right: 100, bottom: 70 },
  palette: { left: 0, top: 80, right: 100, bottom: 130 },
  checklist: { left: 0, top: 140, right: 100, bottom: 190 },
  layout: { left: 110, top: 20, right: 210, bottom: 70 },
  review: { left: 110, top: 80, right: 210, bottom: 130 },
}

let root: Root
let container: HTMLElement

beforeEach(() => {
  // happy-dom has no layout: every element reports the rectangle of the sample screen, or none
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    function boxOfSampleScreen(this: Element) {
      const id =
        this.getAttribute('data-card-id') ??
        this.getAttribute('data-column-id') ??
        (this.hasAttribute('data-specimen-overlay') ? 'board' : '')
      const box = LAYOUT[id] ?? { left: 0, top: 0, right: 0, bottom: 0 }
      return {
        ...box,
        x: box.left,
        y: box.top,
        width: box.right - box.left,
        height: box.bottom - box.top,
        toJSON: () => box,
      }
    },
  )
  // happy-dom does not implement pointer capture
  Object.defineProperty(Element.prototype, 'setPointerCapture', {
    configurable: true,
    value: vi.fn(),
  })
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
 * Draws the board and waits until it is on the page.
 *
 * @returns Nothing: the board is in `container`.
 */
async function drawBoard(): Promise<void> {
  await act(async () => {
    root.render(<Columns />)
  })
}

/**
 * Finds a card's button by its title.
 *
 * @param title - The card's title.
 * @returns The button.
 * @throws When no card has the title.
 */
function cardTitled(title: string): HTMLElement {
  const card = Array.from(
    container.querySelectorAll<HTMLElement>('[data-card-id]'),
  ).find((candidate) => candidate.textContent.startsWith(title))
  // A title the board does not have is a mistake of the test
  if (card === undefined) {
    throw new Error(`The board has no card titled ${title}.`)
  }
  return card
}

/**
 * Reads the ids of the cards of each column from the page.
 *
 * @returns The ids, top to bottom, by the column's id.
 */
function orderOnPage(): Record<string, (string | undefined)[]> {
  return Object.fromEntries(
    Array.from(
      container.querySelectorAll<HTMLElement>('[data-column-id]'),
      (column) => [
        column.dataset.columnId ?? '',
        Array.from(
          column.querySelectorAll<HTMLElement>('[data-card-id]'),
          (card) => card.dataset.cardId,
        ),
      ],
    ),
  )
}

/**
 * Reads the sentence the live region says.
 *
 * @returns The text of the status.
 */
function statusText(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

/**
 * Presses a key on an element, and tells whether the page kept its own use of the key.
 *
 * @param element - The element with the focus.
 * @param key - The key.
 * @param repeat - Whether the key is held down and repeating.
 * @returns Whether the board took the key: it prevented the default.
 */
function pressKey(element: HTMLElement, key: string, repeat = false): boolean {
  const event = new KeyboardEvent('keydown', {
    key,
    repeat,
    bubbles: true,
    cancelable: true,
  })
  act(() => {
    element.dispatchEvent(event)
  })
  return event.defaultPrevented
}

/**
 * Sends a pointer event from a finger or a mouse.
 *
 * @param element - The element it goes to.
 * @param type - The event's type.
 * @param point - Where the pointer is.
 * @param pointerType - `mouse` or `touch`.
 */
function sendPointer(
  element: HTMLElement,
  type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel',
  point: { x: number; y: number },
  pointerType: 'mouse' | 'touch' = 'mouse',
): void {
  act(() => {
    element.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        pointerType,
        isPrimary: true,
        button: 0,
        clientX: point.x,
        clientY: point.y,
      }),
    )
  })
}

test('draws three named columns, the last one empty, and a locked card that says Locked', async () => {
  // Arrange
  await drawBoard()

  // Act
  const columnTitles = Array.from(
    container.querySelectorAll('section h2'),
    (heading) => heading.textContent,
  ).slice(0, 3)
  const locked = cardTitled('Wait for sign-off')

  // Assert
  expect(columnTitles).toEqual(['To do', 'In progress', 'Done'])
  expect(orderOnPage()).toEqual({
    todo: ['outline', 'palette', 'checklist'],
    doing: ['layout', 'review'],
    done: [],
  })
  expect(container.querySelector('[data-empty-column]')?.textContent).toBe(
    'No cards. Drop one here.',
  )
  expect(locked.getAttribute('aria-disabled')).toBe('true')
  expect(locked.textContent).toContain('Locked')
})

test('names the nine states of the key as headings under the board', async () => {
  // Arrange
  await drawBoard()

  // Act
  const names = Array.from(
    container.querySelectorAll('h3'),
    (heading) => heading.textContent,
  )

  // Assert
  expect(names).toEqual([
    'Rest',
    'Hover',
    'Focus',
    'Press',
    'Disabled',
    'Drag in progress',
    'Drop target',
    'After drop',
    'Empty column',
  ])
})

test('Space picks a card up, an arrow moves it into the next column, Enter drops it, and the live region says each step', async () => {
  // Arrange
  await drawBoard()
  const palette = cardTitled('Pick the palette')

  // Act
  const tookSpace = pressKey(palette, ' ')
  const afterPickUp = statusText()
  const tookArrow = pressKey(cardTitled('Pick the palette'), 'ArrowRight')
  const afterMove = statusText()
  const orderAfterMove = orderOnPage()
  pressKey(cardTitled('Pick the palette'), 'Enter')

  // Assert
  expect(tookSpace).toBe(true)
  expect(tookArrow).toBe(true)
  expect(afterPickUp).toBe(
    'Picked up Pick the palette, position 2 of 3 in To do. Arrow keys move it, Space or Enter drops it, Escape cancels.',
  )
  expect(afterMove).toBe(
    'Moved Pick the palette to position 2 of 3 in In progress.',
  )
  expect(orderAfterMove).toEqual({
    todo: ['outline', 'checklist'],
    doing: ['layout', 'palette', 'review'],
    done: [],
  })
  expect(statusText()).toBe(
    'Dropped Pick the palette at position 2 of 3 in In progress.',
  )
  expect(cardTitled('Pick the palette').dataset.status).toBe('dropped')
})

test('keeps the focus on the card that moved to another column, though its element is new', async () => {
  // Arrange
  await drawBoard()
  cardTitled('Write the outline').focus()
  pressKey(cardTitled('Write the outline'), ' ')

  // Act
  pressKey(cardTitled('Write the outline'), 'ArrowRight')

  // Assert
  expect(document.activeElement).toBe(cardTitled('Write the outline'))
  expect(
    cardTitled('Write the outline')
      .closest('[data-column-id]')
      ?.getAttribute('data-column-id'),
  ).toBe('doing')
})

test('Escape puts a card picked up with the keyboard back where it was', async () => {
  // Arrange
  await drawBoard()
  pressKey(cardTitled('Write the outline'), 'Enter')
  pressKey(cardTitled('Write the outline'), 'ArrowRight')

  // Act
  const tookEscape = pressKey(cardTitled('Write the outline'), 'Escape')

  // Assert
  expect(tookEscape).toBe(true)
  expect(orderOnPage()).toEqual({
    todo: ['outline', 'palette', 'checklist'],
    doing: ['layout', 'review'],
    done: [],
  })
  expect(statusText()).toBe(
    'Cancelled. Write the outline is back at position 1 of 3 in To do.',
  )
})

test('leaves the keys it has no use for to the page: Escape and the arrows with nothing in hand', async () => {
  // Arrange
  await drawBoard()
  const palette = cardTitled('Pick the palette')

  // Act
  const tookEscape = pressKey(palette, 'Escape')
  const tookArrow = pressKey(palette, 'ArrowDown')

  // Assert
  expect(tookEscape).toBe(false)
  expect(tookArrow).toBe(false)
  expect(orderOnPage().todo).toEqual(['outline', 'palette', 'checklist'])
})

test('a key held down picks up and drops once, though an arrow held down keeps moving the card', async () => {
  // Arrange
  await drawBoard()
  const outline = cardTitled('Write the outline')
  pressKey(outline, ' ')

  // Act
  pressKey(cardTitled('Write the outline'), ' ', true)
  const stillInHand = cardTitled('Write the outline').dataset.status
  pressKey(cardTitled('Write the outline'), 'ArrowDown', true)
  pressKey(cardTitled('Write the outline'), 'ArrowDown', true)

  // Assert
  expect(stillInHand).toBe('picked-up')
  expect(orderOnPage().todo).toEqual(['palette', 'checklist', 'outline'])
})

test('a locked card is not picked up with the keyboard, and the live region says why', async () => {
  // Arrange
  await drawBoard()

  // Act
  pressKey(cardTitled('Wait for sign-off'), 'Enter')

  // Assert
  expect(statusText()).toBe('Wait for sign-off is locked and cannot be moved.')
  expect(cardTitled('Wait for sign-off').getAttribute('aria-pressed')).toBe(
    'false',
  )
})

test('a mouse drag shows a copy and a drop target on the way, and drops the card in the empty column on release', async () => {
  // Arrange
  await drawBoard()
  const palette = cardTitled('Pick the palette')

  // Act
  sendPointer(palette, 'pointerdown', { x: 50, y: 100 })
  sendPointer(palette, 'pointermove', { x: 270, y: 100 })
  const phaseOnTheWay =
    container.querySelector('[data-board-phase]')?.textContent
  const copyOnTheWay = container.querySelector('[data-ghost]')?.textContent
  const statusOnTheWay = statusText()
  sendPointer(palette, 'pointerup', { x: 270, y: 100 })

  // Assert
  expect(phaseOnTheWay).toBe('Drop target')
  expect(copyOnTheWay).toBe('Pick the palette')
  expect(statusOnTheWay).toBe('Drop target: Done, position 1.')
  expect(orderOnPage()).toEqual({
    todo: ['outline', 'checklist'],
    doing: ['layout', 'review'],
    done: ['palette'],
  })
  expect(container.querySelector('[data-ghost]')).toBeNull()
  expect(statusText()).toBe(
    'Dropped Pick the palette at position 1 of 1 in Done.',
  )
})

test('a press that moves less than a few pixels is no drag', async () => {
  // Arrange
  await drawBoard()
  const palette = cardTitled('Pick the palette')

  // Act
  sendPointer(palette, 'pointerdown', { x: 50, y: 100 })
  sendPointer(palette, 'pointermove', { x: 52, y: 101 })
  sendPointer(palette, 'pointerup', { x: 52, y: 101 })

  // Assert
  expect(container.querySelector('[data-ghost]')).toBeNull()
  expect(orderOnPage().todo).toEqual(['outline', 'palette', 'checklist'])
  expect(container.querySelector('[data-board-phase]')?.textContent).toBe(
    'Rest',
  )
})

test('a mouse drag released over no column leaves the card in its column and says so', async () => {
  // Arrange
  await drawBoard()
  const palette = cardTitled('Pick the palette')

  // Act
  sendPointer(palette, 'pointerdown', { x: 50, y: 100 })
  sendPointer(palette, 'pointermove', { x: 380, y: 100 })
  const phaseOutside =
    container.querySelector('[data-board-phase]')?.textContent
  sendPointer(palette, 'pointerup', { x: 380, y: 100 })

  // Assert
  expect(phaseOutside).toBe('Drag in progress')
  expect(orderOnPage().todo).toEqual(['outline', 'palette', 'checklist'])
  expect(statusText()).toBe(
    'Pick the palette was not moved. It stays at position 2 of 3 in To do.',
  )
})

test('a cancelled pointer drag puts the card back, as a phone does when it takes the touch for itself', async () => {
  // Arrange
  await drawBoard()
  const palette = cardTitled('Pick the palette')
  sendPointer(palette, 'pointerdown', { x: 50, y: 100 })
  sendPointer(palette, 'pointermove', { x: 270, y: 100 })

  // Act
  sendPointer(palette, 'pointercancel', { x: 270, y: 100 })

  // Assert
  expect(orderOnPage().todo).toEqual(['outline', 'palette', 'checklist'])
  expect(statusText()).toBe(
    'Cancelled. Pick the palette is back at position 2 of 3 in To do.',
  )
  expect(container.querySelector('[data-ghost]')).toBeNull()
})

test('Escape during a pointer drag calls it off, wherever the focus is', async () => {
  // Arrange
  await drawBoard()
  const palette = cardTitled('Pick the palette')
  sendPointer(palette, 'pointerdown', { x: 50, y: 100 })
  sendPointer(palette, 'pointermove', { x: 270, y: 100 })

  // Act
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  })

  // Assert
  expect(container.querySelector('[data-ghost]')).toBeNull()
  expect(statusText()).toBe(
    'Cancelled. Pick the palette is back at position 2 of 3 in To do.',
  )
  expect(orderOnPage().done).toEqual([])
})

test('a finger drags only by the grip: on the body of a card it starts no drag, and on the grip it does', async () => {
  // Arrange
  await drawBoard()
  const palette = cardTitled('Pick the palette')
  const grip = palette.querySelector<HTMLElement>('[data-grip]')
  // The grip is part of every card that can move
  if (grip === null) {
    throw new Error('The card has no grip.')
  }

  // Act
  sendPointer(palette, 'pointerdown', { x: 50, y: 100 }, 'touch')
  sendPointer(palette, 'pointermove', { x: 270, y: 100 }, 'touch')
  const copyFromTheBody = container.querySelector('[data-ghost]')
  sendPointer(palette, 'pointerup', { x: 270, y: 100 }, 'touch')
  sendPointer(grip, 'pointerdown', { x: 10, y: 100 }, 'touch')
  sendPointer(grip, 'pointermove', { x: 270, y: 100 }, 'touch')
  const copyFromTheGrip = container.querySelector('[data-ghost]')
  sendPointer(grip, 'pointerup', { x: 270, y: 100 }, 'touch')

  // Assert
  expect(copyFromTheBody).toBeNull()
  expect(copyFromTheGrip).not.toBeNull()
  expect(orderOnPage().done).toEqual(['palette'])
})

test('pressing a locked card with a mouse starts no drag and the live region says it is locked', async () => {
  // Arrange
  await drawBoard()
  const locked = cardTitled('Wait for sign-off')

  // Act
  sendPointer(locked, 'pointerdown', { x: 150, y: 100 })
  sendPointer(locked, 'pointermove', { x: 270, y: 100 })

  // Assert
  expect(container.querySelector('[data-ghost]')).toBeNull()
  expect(statusText()).toBe('Wait for sign-off is locked and cannot be moved.')
  expect(orderOnPage().doing).toEqual(['layout', 'review'])
})

test('a mouse does not start a drag while a card is in hand by the keyboard', async () => {
  // Arrange
  await drawBoard()
  pressKey(cardTitled('Write the outline'), ' ')
  const palette = cardTitled('Pick the palette')

  // Act
  sendPointer(palette, 'pointerdown', { x: 50, y: 100 })
  sendPointer(palette, 'pointermove', { x: 270, y: 100 })

  // Assert
  expect(container.querySelector('[data-ghost]')).toBeNull()
  expect(cardTitled('Write the outline').dataset.status).toBe('picked-up')
})

test('the board takes Escape from the stage while a card is in hand: its overlay mark is open only then', async () => {
  // Arrange
  await drawBoard()
  const overlay = container.querySelector('[data-specimen-overlay]')

  // Act
  const openAtRest = overlay?.hasAttribute('data-open')
  pressKey(cardTitled('Write the outline'), ' ')
  const openWithCardInHand = container
    .querySelector('[data-specimen-overlay]')
    ?.hasAttribute('data-open')

  // Assert
  expect(openAtRest).toBe(false)
  expect(openWithCardInHand).toBe(true)
})
