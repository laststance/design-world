// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import Scrollable from './Scrollable.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(() => {
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  act(() => {
    root.render(<Scrollable />)
  })
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
})

/**
 * Finds a tab by the words on it.
 *
 * @param name - The tab's words.
 * @returns The tab.
 */
function tabNamed(name: string): HTMLElement {
  const tab = Array.from(
    container.querySelectorAll<HTMLElement>('[role="tab"]'),
  ).find((candidate) => candidate.textContent === name)
  // A name that no tab has is a mistake in the test, not a state of the page
  if (tab === undefined) {
    throw new Error(`No tab named ${name}`)
  }
  return tab
}

/**
 * Puts the keyboard focus on a tab, as a Tab key press into the list or a click would.
 *
 * @param name - The tab's words.
 * @returns Nothing: the tab has focus.
 */
function focusTab(name: string): void {
  act(() => {
    tabNamed(name).focus()
  })
}

/**
 * Presses a key on the element that has focus.
 *
 * @param key - The key's name, such as `ArrowRight`.
 * @returns Nothing: the key was pressed and let go, and the focus move that Base UI queues has run.
 */
async function pressKey(key: string): Promise<void> {
  const target = document.activeElement
  // A key press with nothing focused is a mistake in the test
  if (target === null) {
    throw new Error('Nothing has focus')
  }
  // Base UI moves the focus in a microtask after the key, so the act waits for it
  await act(async () => {
    target.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    )
  })
}

/**
 * Reads the words of the tab that has focus.
 *
 * @returns The focused tab's words, or an empty text when no tab has focus.
 */
function focusedTabName(): string {
  return document.activeElement?.getAttribute('role') === 'tab'
    ? (document.activeElement.textContent ?? '')
    : ''
}

test('the Right arrow reaches the disabled Archive tab, which tells a screen reader it is unavailable, and the next press goes on to Settings', async () => {
  // Arrange
  focusTab('Contacts')

  // Act
  await pressKey('ArrowRight')
  const afterFirst = focusedTabName()
  const archiveSays = tabNamed('Archive').getAttribute('aria-disabled')
  await pressKey('ArrowRight')

  // Assert
  expect(afterFirst).toBe('Archive')
  expect(archiveSays).toBe('true')
  expect(focusedTabName()).toBe('Settings')
})

test('Home and End jump to the first and the last tab of a list that scrolls', async () => {
  // Arrange
  focusTab('Rules')

  // Act
  await pressKey('End')
  const afterEnd = focusedTabName()
  await pressKey('Home')
  const afterHome = focusedTabName()

  // Assert
  expect(afterEnd).toBe('Settings')
  expect(afterHome).toBe('Overview')
})

test('an arrow key opens the panel of the tab it reaches while the setting is On arrow', async () => {
  // Arrange
  focusTab('Overview')

  // Act
  await pressKey('ArrowRight')

  // Assert
  expect(tabNamed('Berths').getAttribute('aria-selected')).toBe('true')
  expect(container.querySelector('[role="tabpanel"]')?.textContent).toContain(
    'Berths are given by the year',
  )
})

test('with the setting On Enter or Space an arrow key only moves the focus and leaves the open panel as it was', async () => {
  // Arrange
  const radios = Array.from(
    container.querySelectorAll<HTMLElement>('[role="radio"]'),
  )
  const onPress = radios.find((radio) =>
    (radio.textContent ?? '').includes('On Enter or Space'),
  )
  // The setting row has its two choices; a page without them is a mistake in the test
  if (onPress === undefined) {
    throw new Error('No On Enter or Space choice')
  }
  act(() => {
    onPress.click()
  })
  focusTab('Overview')

  // Act
  await pressKey('ArrowRight')

  // Assert
  expect(focusedTabName()).toBe('Berths')
  expect(tabNamed('Berths').getAttribute('aria-selected')).toBe('false')
  expect(tabNamed('Overview').getAttribute('aria-selected')).toBe('true')
})

test('the Down arrow moves through the column of tabs, and the Right arrow does not', async () => {
  // Arrange
  focusTab('Profile')

  // Act
  await pressKey('ArrowRight')
  const afterRight = focusedTabName()
  await pressKey('ArrowDown')

  // Assert
  expect(afterRight).toBe('Profile')
  expect(focusedTabName()).toBe('Billing')
})

test('a focused tab that lies beyond the right edge of its list scrolls the list until the tab is whole', async () => {
  // Arrange
  const list = tabNamed('Settings').parentElement
  // The tab list is the tab's parent; a page without one is a mistake in the test
  if (list === null) {
    throw new Error('No tab list')
  }
  list.getBoundingClientRect = (): DOMRect => new DOMRect(0, 0, 200, 44)
  tabNamed('Settings').getBoundingClientRect = (): DOMRect =>
    new DOMRect(260, 0, 100, 44)
  list.scrollLeft = 0

  // Act
  focusTab('Settings')

  // Assert
  expect(list.scrollLeft).toBe(168)
})

test('the row, the column and the centred row of tabs each take one Tab stop, the chosen tab, and their box that scrolls takes none, which Firefox would otherwise make a stop before the first tab (#1097)', () => {
  // Arrange
  const lists = Array.from(
    container.querySelectorAll<HTMLElement>('[role="tablist"]'),
  )

  // Act
  const stopsOfEachList = lists.map((list) => ({
    name: list.getAttribute('aria-label'),
    boxTabIndex: list.getAttribute('tabindex'),
    tabsInTabOrder: Array.from(
      list.querySelectorAll<HTMLElement>('[role="tab"]'),
    )
      .filter((tab) => tab.tabIndex >= 0)
      .map((tab) => tab.textContent),
  }))

  // Assert
  expect(stopsOfEachList).toEqual([
    {
      name: 'Harbour sections',
      boxTabIndex: '-1',
      tabsInTabOrder: ['Overview'],
    },
    {
      name: 'Account sections',
      boxTabIndex: '-1',
      tabsInTabOrder: ['Profile'],
    },
    { name: 'Tide range', boxTabIndex: '-1', tabsInTabOrder: ['Day'] },
  ])
})

test('a press on the disabled Archive tab opens nothing, and the chosen tab stays chosen', async () => {
  // Arrange
  const archive = tabNamed('Archive')

  // Act
  act(() => {
    archive.click()
  })

  // Assert
  expect(archive.getAttribute('aria-selected')).toBe('false')
  expect(tabNamed('Overview').getAttribute('aria-selected')).toBe('true')
})
