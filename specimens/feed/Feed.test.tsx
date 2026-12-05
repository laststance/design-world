// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import Feed from './Feed.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(() => {
  // A load takes a moment: the test moves the clock instead of waiting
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
 * Draws the specimen.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<Feed />)
  })
}

/**
 * Lists the articles of the feed, in order.
 *
 * @returns The article elements.
 */
function articles(): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>('[role="feed"] > article'),
  )
}

/**
 * Finds one article of the feed by its place.
 *
 * @param index - The article's place, from 0.
 * @returns The article element.
 * @throws When the feed has no article there.
 */
function articleAt(index: number): HTMLElement {
  const article = articles()[index]
  // An article the feed does not have is a mistake of the test
  if (article === undefined) {
    throw new Error(`The feed has no article at ${String(index)}.`)
  }
  return article
}

/**
 * Finds the element with the feed role.
 *
 * @returns The feed.
 * @throws When the page has none.
 */
function feed(): HTMLElement {
  const element = container.querySelector<HTMLElement>('[role="feed"]')
  // A feed the page does not have is a mistake of the test
  if (element === null) {
    throw new Error('The page has no feed.')
  }
  return element
}

/**
 * Finds a button by its name.
 *
 * @param name - The button's words.
 * @returns The button.
 * @throws When the page has none.
 */
function buttonNamed(name: string): HTMLElement {
  const button = Array.from(
    container.querySelectorAll<HTMLElement>('button'),
  ).find((candidate) => candidate.textContent === name)
  // A button the page does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The page has no button named ${name}.`)
  }
  return button
}

/**
 * Presses a key on an element, as a keyboard does.
 *
 * @param target - The element that has the focus.
 * @param key - The key's name.
 * @param isControl - Whether Control is held.
 */
function press(target: Element, key: string, isControl = false): void {
  act(() => {
    target.dispatchEvent(
      new KeyboardEvent('keydown', {
        key,
        ctrlKey: isControl,
        bubbles: true,
        cancelable: true,
      }),
    )
  })
}

/**
 * Lets a load run its time.
 *
 * @returns Nothing: the page has had the load's time when it resolves.
 */
async function finishLoad(): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(900)
  })
}

/**
 * Reads what the report says for one of its rows.
 *
 * @param row - The row's name: `busy`, `loaded`, `setsize` or `position`.
 * @returns The row's words.
 */
function reported(row: string): string {
  return (
    container.querySelector(`[data-feed-report="${row}"]`)?.textContent ?? ''
  )
}

test('the feed has the feed role and a name, and each article carries its position and says -1 because the total is not known', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const positions = articles().map((article) =>
    article.getAttribute('aria-posinset'),
  )
  const sizes = articles().map((article) =>
    article.getAttribute('aria-setsize'),
  )

  // Assert
  expect(feed().getAttribute('aria-labelledby')).toBe('feed-heading')
  expect(feed().getAttribute('aria-busy')).toBe('false')
  expect(positions).toEqual(['1', '2', '3', '4'])
  expect(sizes).toEqual(['-1', '-1', '-1', '-1'])
})

test('Page Down on an article moves the DOM focus to the next article and the report names its position', async () => {
  // Arrange
  await drawSpecimen()
  act(() => {
    articleAt(0).focus()
  })

  // Act
  press(articleAt(0), 'PageDown')

  // Assert
  expect(document.activeElement).toBe(articles()[1])
  expect(reported('position')).toBe('2')
})

test('Page Up on the second article moves the DOM focus back to the first', async () => {
  // Arrange
  await drawSpecimen()
  act(() => {
    articleAt(1).focus()
  })

  // Act
  press(articleAt(1), 'PageUp')

  // Assert
  expect(document.activeElement).toBe(articles()[0])
})

test('Page Down on the last article turns the feed busy, and when the articles arrive the focus is on the first new one', async () => {
  // Arrange
  await drawSpecimen()
  act(() => {
    articleAt(3).focus()
  })

  // Act
  press(articleAt(3), 'PageDown')
  const busyWhileLoading = feed().getAttribute('aria-busy')
  await finishLoad()

  // Assert
  expect(busyWhileLoading).toBe('true')
  expect(feed().getAttribute('aria-busy')).toBe('false')
  expect(articles()).toHaveLength(7)
  expect(document.activeElement).toBe(articles()[4])
})

test('Control+End moves the focus to the first control after the feed and Control+Home to the first control before it', async () => {
  // Arrange
  await drawSpecimen()
  act(() => {
    articleAt(1).focus()
  })

  // Act
  press(articleAt(1), 'End', true)
  const afterName = document.activeElement?.textContent
  act(() => {
    articleAt(1).focus()
  })
  press(articleAt(1), 'Home', true)

  // Assert
  expect(afterName).toBe('Load more articles')
  expect(document.activeElement?.getAttribute('type')).toBe('checkbox')
})

test('the Load more articles button adds three articles after the wait', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  act(() => {
    buttonNamed('Load more articles').click()
  })
  await finishLoad()

  // Assert
  expect(articles()).toHaveLength(7)
  expect(reported('loaded')).toBe('7')
  expect(container.querySelector('[data-feed-phase]')?.textContent).toBe('Idle')
})

test('a load made to fail shows the alert and Retry, and Retry brings the articles in', async () => {
  // Arrange
  await drawSpecimen()
  act(() => {
    container.querySelector<HTMLInputElement>('input[type="checkbox"]')?.click()
  })

  // Act
  act(() => {
    buttonNamed('Load more articles').click()
  })
  await finishLoad()
  const alert = container.querySelector('[role="alert"]')?.textContent
  const phaseAfterFailure =
    container.querySelector('[data-feed-phase]')?.textContent
  act(() => {
    buttonNamed('Retry').click()
  })
  await finishLoad()

  // Assert
  expect(alert).toBe('Could not load more articles.')
  expect(phaseAfterFailure).toBe('Error loading')
  expect(articles()).toHaveLength(7)
  expect(container.querySelector('[role="alert"]')).toBeNull()
})

test('when every article is loaded each one says the total and the feed offers no more to load', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  act(() => {
    buttonNamed('Load more articles').click()
  })
  await finishLoad()
  act(() => {
    buttonNamed('Load more articles').click()
  })
  await finishLoad()

  // Assert
  expect(articles()).toHaveLength(10)
  expect(
    articles().every(
      (article) => article.getAttribute('aria-setsize') === '10',
    ),
  ).toBe(true)
  expect(reported('setsize')).toBe('10')
  expect(container.querySelector('[data-feed-phase]')?.textContent).toBe(
    'End of feed',
  )
  expect(
    Array.from(container.querySelectorAll('button')).some(
      (button) => button.textContent === 'Load more articles',
    ),
  ).toBe(false)
})

test('Start over brings the feed back to four articles', async () => {
  // Arrange
  await drawSpecimen()
  act(() => {
    buttonNamed('Load more articles').click()
  })
  await finishLoad()

  // Act
  act(() => {
    buttonNamed('Start over').click()
  })

  // Assert
  expect(articles()).toHaveLength(4)
})
