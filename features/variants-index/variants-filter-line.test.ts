// @vitest-environment happy-dom
import { afterEach, expect, test } from 'vitest'

import {
  FILTER_MARKS,
  markFiltersFromAddress,
  prePaintFilterStyles,
  unmarkFiltersFromAddress,
  VARIANTS_FILTER_LINE,
} from './variants-filter-line.ts'

afterEach(() => {
  unmarkFiltersFromAddress(document)
  document.head.replaceChildren()
  document.body.replaceChildren()
})

/** The values the page offers in each facet, as the island gets them. */
const OPTIONS = {
  origin: [
    { value: 'trial', label: 'Trial' },
    { value: 'original', label: 'Original' },
  ],
  platform: [{ value: 'desktop', label: 'Desktop' }],
  area: [{ value: 'layout', label: 'Layout' }],
}

/** Reads the three marks on `<html>`, in the facets' order. */
function marksOnHtml(): (string | null)[] {
  return Object.values(FILTER_MARKS).map((attribute) =>
    document.documentElement.getAttribute(attribute),
  )
}

/**
 * Writes the tiles of the Variants index into the page as `VariantsIndex.astro` does, each with its facets, under the
 * page's root, with the style the page puts before them.
 */
function tilesWithTheirStyle(): void {
  const style = document.createElement('style')
  style.textContent = prePaintFilterStyles(OPTIONS)
  document.head.replaceChildren(style)
  document.body.innerHTML = `
    <div data-variants-page>
      <ul>
        <li data-variant-tile data-variant-id="a" data-origin="trial" data-platform="desktop" data-area="layout">A</li>
        <li data-variant-tile data-variant-id="b" data-origin="original" data-platform="desktop" data-area="layout">B</li>
        <li data-variant-tile data-variant-id="c" data-origin="original" data-platform="web" data-area="layout">C</li>
      </ul>
    </div>`
}

/** Lists the ids of the tiles the page's style leaves on screen. */
function tilesOnScreen(): string[] {
  return [...document.querySelectorAll('[data-variant-tile]')]
    .filter((tile) => getComputedStyle(tile).display !== 'none')
    .map((tile) => tile.getAttribute('data-variant-id') ?? '')
}

test('marks <html> with each filter the address asks for, and "null" for a facet it does not name', () => {
  // Arrange
  window.history.replaceState(null, '', '/variants?origin=original&area=layout')

  // Act
  markFiltersFromAddress(document)

  // Assert
  expect(marksOnHtml()).toEqual(['original', 'null', 'layout'])
})

test('a filtered address hides the tiles it rules out by the page’s style alone, before any island has started', () => {
  // Arrange
  tilesWithTheirStyle()
  window.history.replaceState(
    null,
    '',
    '/variants?origin=original&platform=desktop',
  )

  // Act
  markFiltersFromAddress(document)

  // Assert
  expect(tilesOnScreen()).toEqual(['b'])
})

test('a value the page does not offer meets no rule, so that a mistyped link shows every tile', () => {
  // Arrange
  tilesWithTheirStyle()
  window.history.replaceState(null, '', '/variants?origin=nowhere')

  // Act
  markFiltersFromAddress(document)

  // Assert
  expect(tilesOnScreen()).toEqual(['a', 'b', 'c'])
})

test('once the island takes over, the marks go and the style hides no tile of its own accord', () => {
  // Arrange
  tilesWithTheirStyle()
  window.history.replaceState(null, '', '/variants?origin=trial')
  markFiltersFromAddress(document)

  // Act
  unmarkFiltersFromAddress(document)

  // Assert
  expect(marksOnHtml()).toEqual([null, null, null])
  expect(tilesOnScreen()).toEqual(['a', 'b', 'c'])
})

test('marks <html> again after the client router has swapped in the next page', () => {
  // Arrange
  markFiltersFromAddress(document)
  window.history.replaceState(null, '', '/variants?platform=desktop')
  unmarkFiltersFromAddress(document)

  // Act
  document.dispatchEvent(new Event('astro:after-swap'))

  // Assert
  expect(marksOnHtml()).toEqual(['null', 'desktop', 'null'])
})

test('writes one rule for each value a facet offers, which hides the tiles of the other values', () => {
  // Arrange
  const options = OPTIONS

  // Act
  const rules = prePaintFilterStyles(options).split('\n')

  // Assert
  expect(rules).toEqual([
    ":root[data-variants-origin='trial'] [data-variants-page] [data-variant-tile]:not([data-origin='trial']) { display: none; }",
    ":root[data-variants-origin='original'] [data-variants-page] [data-variant-tile]:not([data-origin='original']) { display: none; }",
    ":root[data-variants-platform='desktop'] [data-variants-page] [data-variant-tile]:not([data-platform='desktop']) { display: none; }",
    ":root[data-variants-area='layout'] [data-variants-page] [data-variant-tile]:not([data-area='layout']) { display: none; }",
  ])
})

test('keeps each statement on a line of its own, without a branch or a comment, applied to the document', () => {
  // Arrange
  const branch = /\bif\b|\?|&&|\|\||\bswitch\b/u

  // Act
  const line = VARIANTS_FILTER_LINE

  // Assert
  expect([
    line.includes('\n'),
    line.includes('//'),
    branch.test(line),
    line.endsWith(')(document, window)'),
    Object.values(FILTER_MARKS).every((attribute) => line.includes(attribute)),
  ]).toEqual([true, false, false, true, true])
})
