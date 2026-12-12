// @vitest-environment happy-dom
import { runInNewContext } from 'node:vm'

import { afterEach, expect, test } from 'vitest'

import {
  EARLY_PRESS_LINE,
  FILTER_MARKS,
  FILTERS_LIVE_MARK,
  keepPressesUntilTheIslandComes,
  markFiltersFromAddress,
  markFiltersFromSearch,
  prePaintFilterStyles,
  searchOfPress,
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

test("writes two rules for each value a facet offers: one hides the tiles of the other values, one hides the server's controls until the island is live", () => {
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
test("while the island has not rendered the address's filters, a filtered address hides the server's controls, room kept, and shows the island's own once it has", () => {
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

/**
 * Writes the server's controls above the tiles of {@link tilesWithTheirStyle}, as the island's server render draws them
 * before its script has come: a chip for "All" and one for Trial, each with the query its filter asks for, and the list
 * of areas with an option for each area.
 */
function serversControlsAboveTheTiles(): void {
  tilesWithTheirStyle()
  const controls = document.createElement('div')
  controls.setAttribute('data-variants-filters', '')
  controls.innerHTML = `
    <div class="variants-facets">
      <button aria-pressed="true" data-filter-search="" type="button"><span>All <span>3</span></span></button>
      <button aria-pressed="false" data-filter-search="?origin=trial" type="button"><span>Trial <span>1</span></span></button>
      <select>
        <option data-filter-search="" value="">All areas (3)</option>
        <option data-filter-search="?area=layout" value="layout">Layout (3)</option>
      </select>
    </div>
    <div class="variants-status"><p class="variants-count">3 variants of 2 entries</p></div>`
  document.querySelector('[data-variants-page]')?.prepend(controls)
}

/**
 * Finds a chip of the server's controls by its words.
 *
 * @param words - The words the chip starts with.
 * @returns The chip's words, which a press lands on.
 */
function chipWords(words: string): HTMLElement | undefined {
  return [...document.querySelectorAll<HTMLElement>('button > span')].find(
    (span) => span.textContent.startsWith(words),
  )
}

/**
 * Picks an area from the server's list of areas, as a reader's pick does: the list takes the value and says so with a
 * change.
 *
 * @param value - The area's id.
 * @throws When the page holds no list of areas.
 */
function pickArea(value: string): void {
  const areas = document.querySelector('select')
  // The server's controls always hold the list
  if (areas === null) {
    throw new Error('The controls hold no list of areas.')
  }
  areas.value = value
  areas.dispatchEvent(new Event('change', { bubbles: true }))
}

// protects=a press on a chip lands on its words, and still asks for the chip's address (#882); fails_when=only a press on
// the button itself counts, or a press elsewhere in the controls asks for an address; no_claim=when the line listens
test("reads the query a press asks for: a chip's from a press on its words, an option's from a pick, and nothing from a press on the count", () => {
  // Arrange
  serversControlsAboveTheTiles()
  const heard: (string | null)[] = []
  const controls = document.querySelector('[data-variants-filters]')
  // The controls hear a press on a chip and a pick from the list alike
  for (const type of ['click', 'change']) {
    controls?.addEventListener(type, (event) => {
      heard.push(searchOfPress(event))
    })
  }

  // Act
  chipWords('Trial')?.click()
  chipWords('All')?.click()
  document.querySelector<HTMLElement>('.variants-count')?.click()
  pickArea('layout')

  // Assert
  expect(heard).toEqual(['?origin=trial', '', null, '?area=layout'])
})

// protects=a reader on a slow line who presses a filter before its island has come gets it at once (#882, the visual
// reviews' pr860-dr-101: a tap on Trial at 2.3 s was lost); fails_when=the press leaves the address or the marks as they
// were, or the line answers a press once the island is live; no_claim=the island's own answer, which the e2e reads
test('a press on a chip before the island has come writes its query into the address and its filters into the marks, so that the tiles follow at once; once the island is live the line leaves presses to it', () => {
  // Arrange
  window.history.replaceState(null, '', '/variants')
  serversControlsAboveTheTiles()
  keepPressesUntilTheIslandComes(document)

  // Act
  chipWords('Trial')?.click()
  const afterTheEarlyPress = {
    address: `${window.location.pathname}${window.location.search}`,
    marks: marksOnHtml(),
    tiles: tilesOnScreen(),
  }
  document
    .querySelector('[data-variants-filters]')
    ?.setAttribute(FILTERS_LIVE_MARK, '')
  chipWords('All')?.click()
  const afterAPressOnTheLiveIsland = `${window.location.pathname}${window.location.search}`

  // Assert
  expect(afterTheEarlyPress).toEqual({
    address: '/variants?origin=trial',
    marks: ['trial', 'null', 'null'],
    tiles: ['a'],
  })
  expect(afterAPressOnTheLiveIsland).toBe('/variants?origin=trial')
})

// protects=an early press never writes the Variants filters into another page's address (#892: Back puts the next
// page's address in the bar before the router swaps it in, and the old controls still take a press); fails_when=the line
// writes the press's query whatever the address's path; no_claim=the router's swap, which variants-early-press.spec.ts
// holds
test('a press on the old controls once Back has put another page’s address in the bar leaves that address and the marks as they are', () => {
  // Arrange
  window.history.replaceState(null, '', '/variants')
  serversControlsAboveTheTiles()
  keepPressesUntilTheIslandComes(document)
  window.history.replaceState(
    null,
    '',
    '/atlas/components/drawer?variant=drawer--push',
  )

  // Act
  chipWords('Trial')?.click()

  // Assert
  expect(`${window.location.pathname}${window.location.search}`).toBe(
    '/atlas/components/drawer?variant=drawer--push',
  )
  expect(marksOnHtml()).toEqual([null, null, null])
})

// protects=the line the page carries runs on its own, with no module around it, and keeps a pick from the list of areas
// (#882); fails_when=a function the line carries reads a name it does not declare; no_claim=the order of the page's
// scripts, which the e2e reads
test('the inline line, run as the page runs it, keeps a pick from the list of areas before the island has come', () => {
  // Arrange
  window.history.replaceState(null, '', '/variants#list')
  serversControlsAboveTheTiles()
  runInNewContext(EARLY_PRESS_LINE, {
    document,
    Element,
    Event,
    HTMLSelectElement,
    URLSearchParams,
  })

  // Act
  pickArea('layout')

  // Assert
  expect(
    `${window.location.pathname}${window.location.search}${window.location.hash}`,
  ).toBe('/variants?area=layout#list')
  expect(marksOnHtml()).toEqual(['null', 'null', 'layout'])
})
