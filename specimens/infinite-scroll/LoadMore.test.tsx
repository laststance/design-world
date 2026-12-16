// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import LoadMore from './LoadMore.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

/** The callbacks of the observers the specimen has started, so that a test can say when the end comes into view. */
const observerCallbacks: IntersectionObserverCallback[] = []

/** A stand-in for the browser's observer: it records its callback and watches nothing by itself. */
class FakeObserver {
  constructor(callback: IntersectionObserverCallback) {
    observerCallbacks.push(callback)
  }

  observe(): void {}

  disconnect(): void {}
}

let root: Root
let container: HTMLElement

beforeEach(() => {
  vi.useFakeTimers()
  observerCallbacks.length = 0
  vi.stubGlobal('IntersectionObserver', FakeObserver)
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

/**
 * Draws the specimen and waits until it is on the page.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<LoadMore />)
  })
}

/**
 * Finds the button whose words are exactly the given text.
 *
 * @param name - The words of the button.
 * @returns The button.
 * @throws When the page has no such button.
 */
function buttonNamed(name: string): HTMLButtonElement {
  const found = Array.from(container.querySelectorAll('button')).find(
    (button) => button.textContent === name,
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
 * @param name - The words of the button.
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
 * Tells the latest observer that the end of the list is in view, as the browser does when the reader scrolls to it.
 */
function endComesIntoView(): void {
  const latest = observerCallbacks.at(-1)
  // A page with no observer cannot be told
  if (latest === undefined) {
    throw new Error('No observer is watching the end of the list.')
  }
  act(() => {
    latest(
      [{ isIntersecting: true } as IntersectionObserverEntry],
      {} as IntersectionObserver,
    )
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

/**
 * Counts the notes on the page.
 *
 * @returns The number of rows.
 */
function rowCount(): number {
  return container.querySelectorAll('li[data-item-id]').length
}

test('the list opens with eight notes, a Load more button and the live region counting them', async () => {
  // Arrange
  // Act
  await drawSpecimen()

  // Assert
  expect(rowCount()).toBe(8)
  expect(buttonNamed('Load more')).toBeDefined()
  expect(statusText()).toBe('8 of 40 items shown.')
})

test('the end of the list coming into view loads the next eight notes after the wait', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  endComesIntoView()
  const duringLoad = {
    rows: rowCount(),
    status: statusText(),
    isLoading: container.querySelector('[data-state="loading"]') !== null,
  }
  wait(700)

  // Assert
  expect(duringLoad).toEqual({
    rows: 8,
    status: 'Loading 8 more items.',
    isLoading: true,
  })
  expect(rowCount()).toBe(16)
  expect(statusText()).toBe('8 more items loaded. 16 of 40 items shown.')
})

test('the end coming into view while Load more has the focus loads nothing, so that the Tab key never loses the button it reached', async () => {
  // Arrange
  await drawSpecimen()
  const loadMore = buttonNamed('Load more')
  act(() => {
    loadMore.focus()
  })

  // Act
  endComesIntoView()
  wait(700)

  // Assert
  expect(rowCount()).toBe(8)
  expect(buttonNamed('Load more')).toBe(loadMore)
  expect(document.activeElement).toBe(loadMore)
  expect(statusText()).toBe('8 of 40 items shown.')
})

test('with loading by view switched off no observer watches and Load more still works', async () => {
  // Arrange
  await drawSpecimen()
  const observersBefore = observerCallbacks.length

  // Act
  act(() => {
    container.querySelector<HTMLInputElement>('input[type="checkbox"]')?.click()
  })
  const observersAfterSwitch = observerCallbacks.length
  press('Load more')
  wait(700)

  // Assert
  expect(observersBefore).toBeGreaterThan(0)
  expect(observersAfterSwitch).toBe(observersBefore)
  expect(rowCount()).toBe(16)
})

test('pressing Load more moves focus to the first new note', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press('Load more')
  wait(700)

  // Assert
  expect(document.activeElement?.getAttribute('data-item-id')).toBe('9')
})

test('a failed load shows the error with Try again, keeps the eight notes and loads on retry', async () => {
  // Arrange
  await drawSpecimen()
  act(() => {
    container
      .querySelectorAll<HTMLInputElement>('input[type="checkbox"]')[1]
      ?.click()
  })

  // Act
  press('Load more')
  wait(700)
  const errorWords = container.querySelector(
    '[data-state="error"]',
  )?.textContent
  const rowsAfterFailure = rowCount()
  press('Try again')
  wait(700)

  // Assert
  expect(errorWords).toBe('The next 8 items did not load.Try again')
  expect(rowsAfterFailure).toBe(8)
  expect(rowCount()).toBe(16)
})

test('a load of the last five notes of a search shows five placeholder rows, and the end and the status both say five while it loads and when it fails (#1099)', async () => {
  // Arrange
  await drawSpecimen()
  const search = container.querySelector<HTMLInputElement>(
    'input[type="search"]',
  )
  act(() => {
    const setValue = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )?.set
    setValue?.call(search, '1')
    search?.dispatchEvent(new Event('input', { bubbles: true }))
  })
  act(() => {
    container
      .querySelectorAll<HTMLInputElement>('input[type="checkbox"]')[1]
      ?.click()
  })
  const statusBefore = statusText()

  // Act
  press('Load more')
  const loading = container.querySelector('[data-state="loading"]')
  const whileLoading = {
    words: loading?.querySelector('p')?.textContent,
    placeholderRows: loading?.querySelectorAll(':scope > div').length,
    status: statusText(),
  }
  wait(700)
  const afterFailure = {
    words: container.querySelector('[data-state="error"] p')?.textContent,
    status: statusText(),
  }
  press('Try again')
  const placeholderRowsOnRetry = container.querySelectorAll(
    '[data-state="loading"] > div',
  ).length
  wait(700)

  // Assert
  expect(statusBefore).toBe('13 items match. 8 of 13 items shown.')
  expect(whileLoading).toEqual({
    words: 'Loading 5 more items…',
    placeholderRows: 5,
    status: 'Loading 5 more items.',
  })
  expect(afterFailure).toEqual({
    words: 'The next 5 items did not load.',
    status: 'The next 5 items did not load.',
  })
  expect(placeholderRowsOnRetry).toBe(5)
  expect(rowCount()).toBe(13)
  expect(statusText()).toBe(
    '5 more items loaded. 13 of 13 items shown. That is the end of the results.',
  )
})

test('a full load shows eight placeholder rows, one for each note it brings', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press('Load more')

  // Assert
  expect(
    container.querySelectorAll('[data-state="loading"] > div'),
  ).toHaveLength(8)
  expect(container.querySelector('[data-state="loading"] p')?.textContent).toBe(
    'Loading 8 more items…',
  )
})

test('a search that matches nothing says so and Clear search brings the notes back', async () => {
  // Arrange
  await drawSpecimen()
  const search = container.querySelector<HTMLInputElement>(
    'input[type="search"]',
  )

  // Act
  act(() => {
    const setValue = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )?.set
    setValue?.call(search, 'zzz')
    search?.dispatchEvent(new Event('input', { bubbles: true }))
  })
  const emptyWords = container.querySelector(
    '[data-state="empty"]',
  )?.textContent
  press('Clear search')

  // Assert
  expect(emptyWords).toBe('No items match "zzz".Clear search')
  expect(rowCount()).toBe(8)
})

test('a search that matches one note ends the list with "1 item", not "1 items"', async () => {
  // Arrange
  await drawSpecimen()
  const search = container.querySelector<HTMLInputElement>(
    'input[type="search"]',
  )

  // Act
  act(() => {
    const setValue = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )?.set
    setValue?.call(search, 'map 40')
    search?.dispatchEvent(new Event('input', { bubbles: true }))
  })

  // Assert
  expect(rowCount()).toBe(1)
  expect(container.querySelector('[data-state="end"]')?.textContent).toBe(
    'You have reached the end: 1 item.',
  )
})

test('after the fifth batch the list says the results end and the Load more button is gone', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  for (let batch = 0; batch < 4; batch += 1) {
    press('Load more')
    wait(700)
  }

  // Assert
  expect(rowCount()).toBe(40)
  expect(container.querySelector('[data-state="end"]')?.textContent).toBe(
    'You have reached the end: 40 items.',
  )
  expect(
    Array.from(container.querySelectorAll('button')).some(
      (button) => button.textContent === 'Load more',
    ),
  ).toBe(false)
})

test('the footer stands outside the scroller and Skip to the footer moves focus to it', async () => {
  // Arrange
  await drawSpecimen()
  const footer = container.querySelector('footer')
  const scroller = container.querySelector('[role="region"]')

  // Act
  press('Skip to the footer')

  // Assert
  expect(scroller?.contains(footer ?? null)).toBe(false)
  expect(document.activeElement).toBe(footer)
})
