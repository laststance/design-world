// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import WeekGrid from './WeekGrid.tsx'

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
 * Draws the specimen in a window that is, or is not, a phone's.
 *
 * @param isNarrow - Whether the window matches the narrow query.
 * @param initialState - The state the specimen starts in.
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(
  isNarrow = false,
  initialState: 'open' | 'closed' = 'open',
): Promise<void> {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: isNarrow,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
  await act(async () => {
    root.render(<WeekGrid initialState={initialState} />)
  })
}

/**
 * Finds a button by its exact words or its accessible name.
 *
 * @param name - The text of the button, or its `aria-label`.
 * @returns The button.
 * @throws When the page has none.
 */
function button(name: string): HTMLElement {
  const found = Array.from(
    container.querySelectorAll<HTMLElement>('button, [role="radio"]'),
  ).find(
    (candidate) =>
      candidate.textContent === name ||
      candidate.getAttribute('aria-label') === name,
  )
  // A button the page lacks is a mistake of the test
  if (found === undefined) {
    throw new Error(`The page has no button ${name}.`)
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
}

/**
 * Counts the event blocks on the grid.
 *
 * @returns How many blocks are drawn.
 */
function blockCount(): number {
  return container.querySelectorAll('[data-event]').length
}

/**
 * Reads what the live region under the calendars says.
 *
 * @returns Its words.
 */
function message(): string {
  return container.querySelector('[data-scheduler-message]')?.textContent ?? ''
}

/**
 * Finds the suggestion card.
 *
 * @returns The card, or `null` while it is away.
 */
function card(): HTMLElement | null {
  return container.querySelector<HTMLElement>('[data-suggestion]')
}

test('the week view draws the seventeen events in seven day columns, today with its circle and its word', async () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  await drawSpecimen()

  // Assert
  expect(
    container.querySelectorAll('section[aria-label$="June"]'),
  ).toHaveLength(7)
  expect(blockCount()).toBe(17)
  expect(
    container.querySelector('h3[aria-current="date"]')?.textContent,
  ).toContain('Today')
})

test('a block is named by its title, its time and its calendar, so that colour is not the only word for the calendar', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const roadmap = container.querySelector('[data-event="wed-roadmap"]')

  // Assert
  expect(roadmap?.textContent).toBe('Roadmap09:30 to 11:00Studio calendar')
})

test('a half hour block holds its time in the name only, since it is too short to show it', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const standUp = container.querySelector('[data-event="wed-standup"]')

  // Assert
  expect(standUp?.textContent).toBe('Stand-up08:30 to 09:00, Studio calendar')
})

test('pressing an event opens it and says what it is, and pressing it again closes it', async () => {
  // Arrange
  await drawSpecimen()
  const roadmap = container.querySelector<HTMLElement>(
    '[data-event="wed-roadmap"]',
  )
  // A grid without the block is a mistake of the test
  if (roadmap === null) {
    throw new Error('The grid has no Roadmap block.')
  }

  // Act
  await press(roadmap)
  const whileOpen = {
    pressed: roadmap.getAttribute('aria-pressed'),
    words: message(),
  }
  await press(roadmap)

  // Assert
  expect(whileOpen).toEqual({
    pressed: 'true',
    words: 'Roadmap, Studio calendar, Wednesday 11 June, 09:30 to 11:00.',
  })
  expect(roadmap.getAttribute('aria-pressed')).toBe('false')
})

test('clearing a calendar takes its events off the grid and ticking it brings them back', async () => {
  // Arrange
  await drawSpecimen()
  const studio = container.querySelector<HTMLElement>('input[type="checkbox"]')
  // A list without the calendar is a mistake of the test
  if (studio === null) {
    throw new Error('The list has no calendar to clear.')
  }

  // Act
  await press(studio)
  const whileHidden = blockCount()
  const whileHiddenWords = message()
  await press(studio)

  // Assert
  expect(whileHidden).toBe(10)
  expect(whileHiddenWords).toBe('Studio hidden: 10 events on the grid.')
  expect(blockCount()).toBe(17)
})

test('the Day switch shows one column with arrows that step the day and stop at the end of the week', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await press(button('Day'))
  const columns = container.querySelectorAll('section[aria-label$="June"]')
  await press(button('Next day'))
  await press(button('Next day'))
  await press(button('Next day'))
  await press(button('Next day'))

  // Assert
  expect(columns).toHaveLength(1)
  expect(container.querySelector('h2')?.textContent).toBe('Sunday 15 June')
  expect(button('Next day').hasAttribute('disabled')).toBe(true)
})

test('a phone opens on the day view, on today', async () => {
  // Arrange (the window is narrow)
  // Act
  await drawSpecimen(true)

  // Assert
  expect(
    container.querySelectorAll('section[aria-label$="June"]'),
  ).toHaveLength(1)
  expect(container.querySelector('h2')?.textContent).toBe('Wednesday 11 June')
})

test('the suggestion card is offered with a Yes and a No, and Yes turns it into a line that says what is playing', async () => {
  // Arrange
  await drawSpecimen()
  const offered = card()?.textContent ?? ''

  // Act
  await press(button('Yes'))

  // Assert
  expect(offered).toContain('Shall I play the Quiet afternoon playlist?')
  expect(card()?.dataset.suggestion).toBe('accepted')
  expect(card()?.textContent).toContain('Playing the Quiet afternoon playlist.')
})

test('No puts the card away and keyboard focus goes to Today, so that it is not lost', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await press(button('No'))

  // Assert
  expect(card()).toBeNull()
  expect(document.activeElement).toBe(button('Today'))
})

test('Escape anywhere puts an open card away, and a button brings it back', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await act(async () => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  })
  const afterEscape = card()
  await press(button('Show the suggestion again'))

  // Assert
  expect(afterEscape).toBeNull()
  expect(card()?.dataset.suggestion).toBe('offered')
})

test('the specimen starts with no card when it starts closed, and the button to bring it back is there', async () => {
  // Arrange (the specimen starts closed)
  // Act
  await drawSpecimen(false, 'closed')

  // Assert
  expect(card()).toBeNull()
  expect(button('Show the suggestion again')).toBeDefined()
})
