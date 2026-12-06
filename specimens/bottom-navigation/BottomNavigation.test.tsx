// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import BottomNavigation from './BottomNavigation.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(async () => {
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  await act(async () => {
    root.render(<BottomNavigation initialState="closed" />)
  })
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
})

/**
 * Finds one bar of the page by its name.
 *
 * @param label - The bar's name for assistive technology.
 * @returns The bar's `nav` element.
 * @throws When the page has no such bar.
 */
function barNamed(label: string): HTMLElement {
  const bar = container.querySelector<HTMLElement>(`nav[aria-label="${label}"]`)
  // A name the page does not have is a mistake of the test
  if (bar === null) {
    throw new Error(`The page has no bar named ${label}.`)
  }
  return bar
}

/**
 * Finds a link of a bar by its words.
 *
 * @param bar - The bar's `nav` element.
 * @param word - A word of the link's text.
 * @returns The link.
 * @throws When the bar has no such link.
 */
function linkOf(bar: HTMLElement, word: string): HTMLAnchorElement {
  const link = Array.from(bar.querySelectorAll('a')).find((candidate) =>
    candidate.textContent.includes(word),
  )
  // A word the bar does not have is a mistake of the test
  if (link === undefined) {
    throw new Error(`The bar has no link with ${word}.`)
  }
  return link
}

/**
 * Names the links of a bar that say they are the current page.
 *
 * @param bar - The bar's `nav` element.
 * @returns The text of each link that has `aria-current="page"`, with a badge's hidden words in it.
 */
function currentLinksOf(bar: HTMLElement): string[] {
  return Array.from(bar.querySelectorAll('a[aria-current="page"]')).map(
    (link) => link.textContent,
  )
}

test('opens with one current item in each bar: Home, Files and Tasks', () => {
  // Arrange
  const labels = ['Main, 3 items', 'Main, 5 items', 'Main, with badges']

  // Act
  const marked = labels.map((label) => currentLinksOf(barNamed(label)))

  // Assert
  expect(marked).toEqual([['Home'], ['Files'], ['3 newTasks']])
})

test('moves the current mark to the item that is pressed, so that the bar does what the page says it does', async () => {
  // Arrange
  const bar = barNamed('Main, 3 items')

  // Act
  await act(async () => {
    linkOf(bar, 'Tasks').click()
  })

  // Assert
  expect(currentLinksOf(bar)).toEqual(['Tasks'])
})

test('leaves the other bars on their own current item when one bar is pressed', async () => {
  // Arrange
  const pressedBar = barNamed('Main, 5 items')

  // Act
  await act(async () => {
    linkOf(pressedBar, 'Team').click()
  })

  // Assert
  expect(currentLinksOf(pressedBar)).toEqual(['Team'])
  expect(currentLinksOf(barNamed('Main, 3 items'))).toEqual(['Home'])
  expect(currentLinksOf(barNamed('Main, with badges'))).toEqual(['3 newTasks'])
})

test('puts the name of the pressed item on the drawn screen and tells the press in the status line', async () => {
  // Arrange
  const bar = barNamed('Main, 3 items')

  // Act
  await act(async () => {
    linkOf(bar, 'Files').click()
  })

  // Assert
  const screenTitle = container.querySelector('[aria-hidden="true"] p')
  expect(screenTitle?.textContent).toBe('Files')
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Last press: Files is now the current place of the "3 items" bar.',
  )
})

test('keeps the page where it is when an item is pressed, since the item leads to a drawing', async () => {
  // Arrange
  const link = linkOf(barNamed('Main, 3 items'), 'Tasks')
  const press = new MouseEvent('click', { bubbles: true, cancelable: true })

  // Act
  await act(async () => {
    link.dispatchEvent(press)
  })

  // Assert
  expect(press.defaultPrevented).toBe(true)
})

test('says the count badge as "3 new" and the dot badge as "New" in hidden words', () => {
  // Arrange
  const bar = barNamed('Main, with badges')

  // Act
  const words = Array.from(bar.querySelectorAll('.sr-only')).map(
    (hidden) => hidden.textContent,
  )

  // Assert
  expect(words).toEqual([' new', 'New'])
})
