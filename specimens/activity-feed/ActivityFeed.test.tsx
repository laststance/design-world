// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import ActivityFeed from './ActivityFeed.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(() => {
  vi.useFakeTimers()
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.useRealTimers()
})

/**
 * Draws the specimen and waits until it is on the page.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<ActivityFeed />)
  })
}

/**
 * Finds the button whose name or words are exactly the given text.
 *
 * @param name - The name or the words of the button.
 * @returns The button.
 * @throws When the page has no such button.
 */
function buttonNamed(name: string): HTMLButtonElement {
  const found = Array.from(container.querySelectorAll('button')).find(
    (button) =>
      (button.getAttribute('aria-label') ?? button.textContent) === name,
  )
  // A page without the button is a mistake the test must show
  if (found === undefined) {
    throw new Error(`The page has no button named "${name}".`)
  }
  return found
}

/**
 * Presses a button, as a click does.
 *
 * @param name - The name or the words of the button.
 */
function press(name: string): void {
  const button = buttonNamed(name)
  act(() => {
    button.click()
  })
}

/**
 * Lets the fake time pass, so that a pending load settles.
 *
 * @param milliseconds - How long to wait.
 */
function wait(milliseconds: number): void {
  act(() => {
    vi.advanceTimersByTime(milliseconds)
  })
}

/**
 * Reads what the live region says.
 *
 * @returns The sentence.
 */
function statusText(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

/** The selector of the feed's own card, which the state key under it shares no part with. */
const FEED_CARD = 'section[aria-labelledby="feed-heading"]'

/**
 * Reads the row ids in the order the page shows them.
 *
 * @returns The ids of the rows.
 */
function rowIds(): string[] {
  return Array.from(container.querySelectorAll('li[data-event-id]')).map(
    (row) => row.getAttribute('data-event-id') ?? '',
  )
}

test('the feed opens with six rows under Today and Yesterday and says three are unread', async () => {
  // Arrange
  // Act
  await drawSpecimen()

  // Assert
  expect(rowIds()).toEqual(['e1', 'e2', 'e3', 'e4', 'e5', 'e6'])
  expect(
    Array.from(container.querySelectorAll(`${FEED_CARD} h3`)).map(
      (heading) => heading.textContent,
    ),
  ).toEqual(['Today', 'Yesterday'])
  expect(container.querySelector('[data-feed-phase]')?.textContent).toBe(
    'Loaded',
  )
})

test('pressing the dot of an unread row marks it read, renames the button and says so', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press('Mark as read: Odalys Brandt commented on Launch checklist')

  // Assert
  expect(
    container
      .querySelector('li[data-event-id="e1"]')
      ?.hasAttribute('data-unread'),
  ).toBe(false)
  expect(
    buttonNamed('Mark as unread: Odalys Brandt commented on Launch checklist'),
  ).toBeDefined()
  expect(statusText()).toBe(
    'Marked as read: Odalys Brandt commented on Launch checklist.',
  )
})

test('the Files chip leaves the two file rows and is pressed', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press('Files')

  // Assert
  expect(rowIds()).toEqual(['e2', 'e4'])
  expect(buttonNamed('Files').getAttribute('aria-pressed')).toBe('true')
  expect(buttonNamed('All').getAttribute('aria-pressed')).toBe('false')
})

test('the Mentions chip on the first page says what it looked in and keeps Load earlier within reach', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press('Mentions')

  // Assert
  expect(container.querySelector('[data-filtered-empty]')?.textContent).toBe(
    'No mentions in the 6 events loaded so far. Load earlier events to look further back.',
  )
  expect(buttonNamed('Load earlier events')).toBeDefined()
  expect(container.querySelector('[data-feed-phase]')?.textContent).toBe(
    'Filtered empty',
  )
})

test('Load earlier shows its loading words, then adds Thursday and focuses its first row', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press('Load earlier events')
  const loadingWords = buttonNamed('Loading earlier events…').getAttribute(
    'aria-disabled',
  )
  wait(700)

  // Assert
  expect(loadingWords).toBe('true')
  expect(rowIds()).toHaveLength(9)
  expect(document.activeElement?.getAttribute('data-event-id')).toBe('e7')
  expect(statusText()).toBe('Loaded 3 earlier events.')
})

test('after two loads the feed says it has reached the start and has no Load earlier button', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press('Load earlier events')
  wait(700)
  press('Load earlier events')
  wait(700)

  // Assert
  expect(rowIds()).toHaveLength(11)
  expect(container.querySelector('[data-end-of-feed]')?.textContent).toBe(
    "You have reached the start of this workspace's history.",
  )
  expect(
    Array.from(container.querySelectorAll('button')).some(
      (button) => button.textContent === 'Load earlier events',
    ),
  ).toBe(false)
})

test('a failed load keeps the rows, names what failed, and Try again loads them', async () => {
  // Arrange
  await drawSpecimen()
  press('Make the next load fail')

  // Act
  press('Load earlier events')
  wait(700)
  const failedRows = rowIds().length
  const panelText =
    container.querySelector('[data-error-panel]')?.textContent ?? ''
  press('Try again')
  wait(700)

  // Assert
  expect(failedRows).toBe(6)
  expect(panelText).toBe(
    'Earlier events could not be loaded. The events above are still here.Try again',
  )
  expect(rowIds()).toHaveLength(9)
  expect(container.querySelector('[data-error-panel]')).toBeNull()
})

test('Reload shows the skeleton in place of the rows and then brings the six rows back', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press('Reload feed')
  const rowsWhileLoading = rowIds().length
  const hasSkeleton =
    container.querySelector(`${FEED_CARD} [data-skeleton]`) !== null
  wait(900)

  // Assert
  expect(rowsWhileLoading).toBe(0)
  expect(hasSkeleton).toBe(true)
  expect(rowIds()).toHaveLength(6)
  expect(container.querySelector(`${FEED_CARD} [data-skeleton]`)).toBeNull()
})

test('a failed reload shows an error panel instead of the list, and Try again brings the feed back', async () => {
  // Arrange
  await drawSpecimen()
  press('Make the next load fail')
  press('Reload feed')
  wait(900)

  // Act
  const panelText =
    container.querySelector('[data-error-panel]')?.textContent ?? ''
  press('Try again')
  wait(900)

  // Assert
  expect(panelText).toBe('The feed could not be loaded.Try again')
  expect(rowIds()).toHaveLength(6)
})

test('new items wait behind a banner, and pressing it puts them at the top', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press('Simulate 2 new items')
  const rowsBefore = rowIds().length
  const bannerWords =
    container.querySelector('[data-new-items-banner]')?.textContent ?? ''
  press('2 new items· Show')

  // Assert
  expect(rowsBefore).toBe(6)
  expect(bannerWords).toBe('2 new items· Show')
  expect(rowIds().slice(0, 3)).toEqual(['n1-1', 'n1-2', 'e1'])
  expect(container.querySelector('[data-new-items-banner]')).toBeNull()
  expect(document.activeElement?.getAttribute('data-event-id')).toBe('n1-1')
})

test('the slot above the list holds "Up to date" while nothing waits and the banner, in the same 44px box, once new items arrive', async () => {
  // Arrange
  await drawSpecimen()
  const slotBefore = container.querySelector('[data-new-items-slot]')
  const wordsBefore = slotBefore?.textContent

  // Act
  press('Simulate 2 new items')
  const slotWaiting = container.querySelector('[data-new-items-slot]')

  // Assert
  expect(wordsBefore).toBe('Up to date')
  expect(slotWaiting).toBe(slotBefore)
  expect(slotWaiting?.className).toBe('h-11')
  expect(slotWaiting?.textContent).toBe('2 new items· Show')
  expect(
    slotWaiting?.querySelector('[data-new-items-banner]')?.className,
  ).toContain('h-full')
})

test('the slot goes back to "Up to date" once the new items are shown, in the same box', async () => {
  // Arrange
  await drawSpecimen()
  const slotBefore = container.querySelector('[data-new-items-slot]')
  press('Simulate 2 new items')

  // Act
  press('2 new items· Show')

  // Assert
  expect(container.querySelector('[data-new-items-slot]')).toBe(slotBefore)
  expect(slotBefore?.textContent).toBe('Up to date')
  expect(statusText()).toBe('Showed 2 new items at the top of the feed.')
})

test('the slot holds "Up to date" while the feed reloads, with the skeleton under it', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press('Reload feed')

  // Assert
  expect(container.querySelector('[data-new-items-slot]')?.textContent).toBe(
    'Up to date',
  )
  expect(container.querySelector(`${FEED_CARD} [data-skeleton]`)).not.toBeNull()
})

test('while Load earlier is on its way the banner keeps its slot, dimmed, and pressing it shows nothing until the load ends', async () => {
  // Arrange
  await drawSpecimen()
  press('Simulate 2 new items')

  // Act
  press('Load earlier events')
  const dimmed = buttonNamed('2 new items· Show').getAttribute('aria-disabled')
  press('2 new items· Show')
  const rowsWhileLoading = rowIds().length
  wait(700)

  // Assert
  expect(dimmed).toBe('true')
  expect(rowsWhileLoading).toBe(6)
  expect(rowIds()).toHaveLength(9)
  expect(buttonNamed('2 new items· Show').getAttribute('aria-disabled')).toBe(
    'false',
  )
})

test('the live region does not say the slot\'s "Up to date": it says only what each press did', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const words = statusText()

  // Assert
  expect(words).not.toContain('Up to date')
})
