// @vitest-environment happy-dom
import { afterEach, expect, test } from 'vitest'

import {
  chooseKind,
  galleryStatus,
  installGalleryFilter,
} from './gallery-filter.ts'

afterEach(() => {
  document.body.replaceChildren()
})

/**
 * Writes the Galleries page's filter and list into the page as `GalleryRows.astro` does: the hidden controls, then a
 * row for each gallery with its kind.
 *
 * @returns The filter's root.
 */
function galleriesPage(): Element {
  document.body.innerHTML = `
    <div data-gallery-filter-root>
      <div data-gallery-filters hidden>
        <button aria-pressed="true" data-gallery-kind="">All</button>
        <button aria-pressed="false" data-gallery-kind="components">Components</button>
        <button aria-pressed="false" data-gallery-kind="motion">Motion</button>
        <p data-gallery-status>3 galleries</p>
      </div>
      <ul>
        <li data-category="components">A</li>
        <li data-category="motion">B</li>
        <li data-category="components">C</li>
      </ul>
    </div>`
  const root = document.querySelector('[data-gallery-filter-root]')
  // The page above always has its root
  if (root === null) {
    throw new Error('the page has no filter root')
  }
  return root
}

/** Lists the words of the rows that show. */
function rowsOnScreen(): string[] {
  return [...document.querySelectorAll<HTMLElement>('li[data-category]')]
    .filter((row) => !row.hidden)
    .map((row) => row.textContent)
}

/** Lists the kinds whose button is pressed. */
function pressedKinds(): string[] {
  return [...document.querySelectorAll('[aria-pressed="true"]')].map(
    (button) => button.textContent,
  )
}

test('the status says how many galleries show, and of how many while a kind is chosen', () => {
  // Arrange
  const counts = [
    [12, 12],
    [3, 12],
    [1, 12],
  ] as const

  // Act
  const lines = counts.map(([shown, total]) => galleryStatus(shown, total))

  // Assert
  expect(lines).toEqual([
    '12 galleries',
    '3 galleries of 12',
    '1 gallery of 12',
  ])
})

test('choosing a kind shows its galleries alone, presses its button and says how many show', () => {
  // Arrange
  const root = galleriesPage()

  // Act
  chooseKind(root, 'components')

  // Assert
  expect(rowsOnScreen()).toEqual(['A', 'C'])
  expect(pressedKinds()).toEqual(['Components'])
  expect(document.querySelector('[data-gallery-status]')?.textContent).toBe(
    '2 galleries of 3',
  )
})

test('"All" brings every gallery back', () => {
  // Arrange
  const root = galleriesPage()
  chooseKind(root, 'motion')

  // Act
  chooseKind(root, '')

  // Assert
  expect(rowsOnScreen()).toEqual(['A', 'B', 'C'])
  expect(pressedKinds()).toEqual(['All'])
  expect(document.querySelector('[data-gallery-status]')?.textContent).toBe(
    '3 galleries',
  )
})

test('the controls show once the script is there, and a press on a kind filters the list', () => {
  // Arrange
  galleriesPage()
  const stop = installGalleryFilter(window)

  // Act
  document
    .querySelector<HTMLButtonElement>('[data-gallery-kind="motion"]')
    ?.click()

  // Assert
  expect(
    document.querySelector<HTMLElement>('[data-gallery-filters]')?.hidden,
  ).toBe(false)
  expect(rowsOnScreen()).toEqual(['B'])
  stop()
})
