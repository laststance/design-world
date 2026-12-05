// @vitest-environment happy-dom
import { act } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, expect, test } from 'vitest'

import DualSelects from './DualSelects.tsx'
import FilterChips from './FilterChips.tsx'
import PeriodNavigator from './PeriodNavigator.tsx'
import PresetBar from './PresetBar.tsx'
import ViewMenu from './ViewMenu.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root | undefined

afterEach(() => {
  act(() => {
    root?.unmount()
  })
  document.body.replaceChildren()
})

/**
 * Draws a specimen on the page and waits until it is there.
 *
 * @param specimen - The specimen's element.
 */
async function mount(specimen: ReactElement): Promise<void> {
  const container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  await act(async () => {
    root?.render(specimen)
  })
}

/**
 * Finds an element in the live panel or in a popup that opened over it.
 *
 * @param selector - A CSS selector.
 * @returns The first element that matches it.
 * @throws When the page has none.
 */
function find(selector: string): HTMLElement {
  const panel = document.body.querySelector('section[aria-label="Done list"]')
  const found =
    panel?.querySelector<HTMLElement>(selector) ??
    document.body.querySelector<HTMLElement>(selector)
  // An element the page lacks is a mistake of the test
  if (found === null) {
    throw new Error(`The page has nothing that matches ${selector}.`)
  }
  return found
}

/**
 * Finds the Filter button of the filter chips specimen: the button whose words start with Filter. It has no
 * `aria-label`: its name is its words, so that the words it shows are a part of the name.
 *
 * @returns The button.
 * @throws When the page has no such button.
 */
function filterButton(): HTMLElement {
  const found = Array.from(
    document.body.querySelectorAll<HTMLElement>('button'),
  ).find((candidate) => candidate.textContent?.startsWith('Filter '))
  // A button the page lacks is a mistake of the test
  if (found === undefined) {
    throw new Error('The page has no Filter button.')
  }
  return found
}

/**
 * Finds a button, a radio or a menu item by its words.
 *
 * @param words - The text it holds.
 * @returns The element.
 * @throws When the page has none.
 */
function control(words: string): HTMLElement {
  const found = Array.from(
    document.body.querySelectorAll<HTMLElement>(
      'button, [role="radio"], [role="menuitemradio"]',
    ),
  ).find((candidate) => candidate.textContent?.trim() === words)
  // A control the page lacks is a mistake of the test
  if (found === undefined) {
    throw new Error(`The page has no control ${words}.`)
  }
  return found
}

/**
 * Presses an element with the mouse or a finger.
 *
 * @param target - The element.
 */
async function click(target: HTMLElement): Promise<void> {
  await act(async () => {
    target.click()
  })
}

/**
 * Opens a popup button with the sequence of events a mouse press makes.
 *
 * @param trigger - The button that opens the popup.
 */
async function open(trigger: HTMLElement): Promise<void> {
  await act(async () => {
    trigger.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        pointerType: 'mouse',
        button: 0,
      }),
    )
    trigger.dispatchEvent(
      new MouseEvent('mousedown', { bubbles: true, button: 0 }),
    )
    trigger.dispatchEvent(
      new PointerEvent('pointerup', {
        bubbles: true,
        pointerType: 'mouse',
        button: 0,
      }),
    )
    trigger.dispatchEvent(
      new MouseEvent('mouseup', { bubbles: true, button: 0 }),
    )
    trigger.click()
  })
}

/**
 * Chooses an option of a native select.
 *
 * @param label - The select's accessible name.
 * @param value - The option's value.
 */
async function choose(label: string, value: string): Promise<void> {
  const select = find(`select[aria-label="${label}"]`)
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLSelectElement.prototype,
      'value',
    )?.set?.call(select, value)
    select.dispatchEvent(new Event('change', { bubbles: true }))
  })
}

/**
 * Says what the count of wins in the heading reads.
 *
 * @returns The count, such as `3 wins`.
 */
function count(): string {
  return find('header [role="status"]').textContent
}

test('preset bar: it starts on This month and Garden, a preset narrows the list at once and Clear takes every filter away', async () => {
  // Arrange
  await mount(<PresetBar />)
  const start = count()

  // Act
  await click(control('This week'))
  const week = count()
  await click(control('Clear'))

  // Assert
  expect(start).toBe('3 wins')
  expect(week).toBe('2 wins')
  expect(count()).toBe('30 wins')
})

test('preset bar: the More menu offers the deeper periods, and the button takes the name of the one chosen', async () => {
  // Arrange
  await mount(<PresetBar />)

  // Act
  await open(find('button[aria-label="More periods"]'))
  await click(control('This year'))

  // Assert
  expect(count()).toBe('8 wins')
  expect(find('button[aria-label="More periods: This year"]').textContent).toBe(
    'This year',
  )
})

test('preset bar: a category narrows the list inside the period in force', async () => {
  // Arrange
  await mount(<PresetBar />)

  // Act
  await choose('Category', 'learning')
  const learning = count()
  await click(control('This week'))
  const week = count()

  // Assert
  expect(learning).toBe('2 wins')
  expect(week).toBe('1 win')
})

test('two selects: each select names itself and changes the list, and Clear takes both away', async () => {
  // Arrange
  await mount(<DualSelects />)
  const start = count()

  // Act
  await choose('Period', 'year')
  const year = count()
  await choose('Category', 'all')
  const allCategories = count()
  await click(control('Clear'))

  // Assert
  expect(start).toBe('3 wins')
  expect(year).toBe('8 wins')
  expect(allCategories).toBe('28 wins')
  expect(count()).toBe('30 wins')
})

test('filter chips: each filter in force is a chip named by what it removes, and removing one takes that filter away', async () => {
  // Arrange
  await mount(<FilterChips />)
  const chips = Array.from(
    document.body.querySelectorAll('ul[aria-label="Applied filters"] li'),
  ).map((chip) => chip.textContent)

  // Act
  await click(find('button[aria-label="Remove filter: Garden"]'))
  const afterCategory = count()
  const chipsAfter = document.body.querySelectorAll(
    'ul[aria-label="Applied filters"] li',
  ).length
  await click(find('button[aria-label="Remove filter: Completed: This month"]'))

  // Assert
  expect(chips).toEqual(['Completed: This month✕', 'Garden✕'])
  expect(afterCategory).toBe('10 wins')
  expect(chipsAfter).toBe(1)
  expect(count()).toBe('30 wins')
  expect(
    document.body.querySelector('ul[aria-label="Applied filters"] li'),
  ).toBeNull()
})

test('filter chips: Clear all takes every chip away, and the Filter button is named by the words it shows and how many filters are applied', async () => {
  // Arrange
  await mount(<FilterChips />)
  const label = filterButton().textContent

  // Act
  await click(control('Clear all'))

  // Assert
  expect(label).toBe('Filter 2 applied')
  expect(filterButton().hasAttribute('aria-label')).toBe(false)
  expect(count()).toBe('30 wins')
  expect(filterButton().textContent).toBe('Filter 0 applied')
})

test('filter chips: the Filter popover chooses a period and a category as radio choices, and the chips follow', async () => {
  // Arrange
  await mount(<FilterChips />)
  await open(filterButton())

  // Act
  await click(control('This week'))
  await click(control('All categories'))
  const chips = Array.from(
    document.body.querySelectorAll('ul[aria-label="Applied filters"] li'),
  ).map((chip) => chip.textContent)

  // Assert
  expect(chips).toEqual(['Completed: This week✕'])
  expect(count()).toBe('5 wins')
})

test('single view menu: one button says what is in force, the menu changes it and says how many wins match, and Show all clears it', async () => {
  // Arrange
  await mount(<ViewMenu />)
  const start = find('button[aria-label^="View:"]').getAttribute('aria-label')

  // Act
  await open(find('button[aria-label^="View:"]'))
  await click(control('This week'))
  const week = find('button[aria-label^="View:"]').getAttribute('aria-label')
  const line = document.body.textContent
  await click(control('Show all'))

  // Assert
  expect(start).toBe('View: This month · Garden')
  expect(week).toBe('View: This week · Garden')
  expect(line).toContain('2 wins match')
  expect(find('button[aria-label^="View:"]').getAttribute('aria-label')).toBe(
    'View: All · All categories',
  )
  expect(count()).toBe('30 wins')
})

test('single view menu: a category radio narrows the list and a view that matches one win says it matches', async () => {
  // Arrange
  await mount(<ViewMenu />)
  await open(find('button[aria-label^="View:"]'))

  // Act
  await click(control('This week'))
  await click(control('Learning'))

  // Assert
  expect(document.body.textContent).toContain('1 win matches')
})

test('period navigator: the arrows step through the months, and a month with nothing in it says so and offers a way back to today', async () => {
  // Arrange
  await mount(<PeriodNavigator />)
  const start = find('[role="group"]').textContent

  // Act
  await click(find('button[aria-label="Previous month"]'))
  const november = count()
  await click(find('button[aria-label="Next month"]'))
  await click(find('button[aria-label="Next month"]'))
  const january = count()
  const empty = find('section[aria-label="Done list"]').textContent
  await click(control('Back to today'))

  // Assert
  expect(start).toContain('December 2026')
  expect(november).toBe('3 wins')
  expect(january).toBe('0 wins')
  expect(empty).toContain('Nothing was finished in this view.')
  expect(count()).toBe('3 wins')
})

test('period navigator: Week steps by a week from the same day, Today comes back and Reset returns to this month', async () => {
  // Arrange
  await mount(<PeriodNavigator />)

  // Act
  await click(control('Week'))
  const week = find('[role="group"]').textContent
  await click(find('button[aria-label="Previous week"]'))
  const before = find('[role="group"]').textContent
  await click(control('Today'))
  const today = find('[role="group"]').textContent
  await choose('Category', 'all')
  await click(find('button[aria-label="Reset the view"]'))

  // Assert
  expect(week).toContain('7 Dec to 13 Dec 2026')
  expect(before).toContain('30 Nov to 6 Dec 2026')
  expect(today).toContain('7 Dec to 13 Dec 2026')
  expect(find('[role="group"]').textContent).toContain('December 2026')
  expect(count()).toBe('3 wins')
})
