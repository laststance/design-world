// @vitest-environment happy-dom
import { afterEach, expect, test } from 'vitest'

import {
  FILTER_MARKS,
  FILTERS_LIVE_MARK,
  markFiltersFromAddress,
  markFiltersFromSearch,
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

test('writes two rules for each value a facet offers: one hides the tiles of the other values, one hides the server\'s controls until the island is live', () => {
  // Arrange
  const options = OPTIONS

  // Act
  const rules = prePaintFilterStyles(options).split('\n')

  // Assert
  expect(rules).toEqual([
    ":root[data-variants-origin='trial'] [data-variants-page] [data-variant-tile]:not([data-origin='trial']) { display: none; }",
    ":root[data-variants-origin='trial'] [data-variants-page] [data-variants-filters]:not([data-filters-live]) :is(.variants-facets, .variants-status) { visibility: hidden; }",
    ":root[data-variants-origin='original'] [data-variants-page] [data-variant-tile]:not([data-origin='original']) { display: none; }",
    ":root[data-variants-origin='original'] [data-variants-page] [data-variants-filters]:not([data-filters-live]) :is(.variants-facets, .variants-status) { visibility: hidden; }",
    ":root[data-variants-platform='desktop'] [data-variants-page] [data-variant-tile]:not([data-platform='desktop']) { display: none; }",
    ":root[data-variants-platform='desktop'] [data-variants-page] [data-variants-filters]:not([data-filters-live]) :is(.variants-facets, .variants-status) { visibility: hidden; }",
    ":root[data-variants-area='layout'] [data-variants-page] [data-variant-tile]:not([data-area='layout']) { display: none; }",
    ":root[data-variants-area='layout'] [data-variants-page] [data-variants-filters]:not([data-filters-live]) :is(.variants-facets, .variants-status) { visibility: hidden; }",
  ])
})

/**
 * Writes the island's controls into the page as the server renders them (no live mark) or as the island renders them in
 * the browser, above the tiles of {@link tilesWithTheirStyle}.
 *
 * @param isLive - Whether the island has rendered the address's filters.
 */
function controlsAboveTheTiles(isLive: boolean): void {
  tilesWithTheirStyle()
  const page = document.querySelector('[data-variants-page]')
  const controls = document.createElement('div')
  controls.setAttribute('data-variants-filters', '')
  // The island's own mark says that its controls show the address's filters
  if (isLive) {
    controls.setAttribute(FILTERS_LIVE_MARK, '')
  }
  controls.innerHTML =
    '<div class="variants-facets">All 635</div><div class="variants-status">635 variants</div>'
  page?.prepend(controls)
}

/** Lists the parts of the island's controls that the page's style leaves on screen. */
function controlsOnScreen(): string[] {
  return [...document.querySelectorAll('.variants-facets, .variants-status')]
    .filter((part) => getComputedStyle(part).visibility !== 'hidden')
    .map((part) => part.className)
}

// protects=a reader of a filtered address on a slow line never sees the server's controls say "All 635" over the few
// tiles the address keeps (#730); fails_when=the server's controls show while the marks hide tiles, or the island's live
// controls stay hidden, or an address with no filter hides them; no_claim=the island's own render, which the e2e reads
test('while the island has not rendered the address\'s filters, a filtered address hides the server\'s controls, room kept, and shows the island\'s own once it has', () => {
  // Arrange
  window.history.replaceState(null, '', '/variants?origin=trial')
  markFiltersFromAddress(document)

  // Act
  controlsAboveTheTiles(false)
  const serversControls = controlsOnScreen()
  controlsAboveTheTiles(true)
  const islandsControls = controlsOnScreen()
  window.history.replaceState(null, '', '/variants')
  markFiltersFromAddress(document)
  controlsAboveTheTiles(false)
  const serversControlsWithNoFilter = controlsOnScreen()

  // Assert
  expect(serversControls).toEqual([])
  expect(islandsControls).toEqual(['variants-facets', 'variants-status'])
  expect(serversControlsWithNoFilter).toEqual([
    'variants-facets',
    'variants-status',
  ])
})

// protects=a filter pressed while the list is still arriving shows on every tile at once, those still to come too
// (#730); fails_when=the marks keep the address of the opening after a press; no_claim=when the island calls it
test('writes the filters of the address as it is now into the marks, so that the tiles follow a press while the list arrives', () => {
  // Arrange
  tilesWithTheirStyle()
  window.history.replaceState(null, '', '/variants')
  markFiltersFromAddress(document)
  window.history.replaceState(null, '', '/variants?origin=trial')

  // Act
  markFiltersFromSearch(document)

  // Assert
  expect(marksOnHtml()).toEqual(['trial', 'null', 'null'])
  expect(tilesOnScreen()).toEqual(['a'])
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
