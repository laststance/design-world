// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, expect, onTestFinished, test } from 'vitest'

import { VariantFilters } from './VariantFilters.tsx'
import type { VariantFiltersProps } from './VariantFilters.tsx'
import { FILTER_MARKS, FILTERS_LIVE_MARK } from './variants-filter-line.ts'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

/** The island's root of the test that runs, unmounted after it. */
let root: Root | null = null

afterEach(() => {
  act(() => {
    root?.unmount()
  })
  root = null
  document.body.replaceChildren()
  window.history.replaceState(null, '', '/')
})

/** How many tiles the page of the test holds: two windows of 120 and a half, the last half mobile. */
const TILE_COUNT = 300

/** The island's props for {@link TILE_COUNT} tiles: the last 60 of them mobile, the rest web. */
const PROPS: VariantFiltersProps = {
  entryCount: 1,
  indexPath: '/variants',
  facets: Array.from({ length: TILE_COUNT }, (_, index) => ({
    origin: 'original',
    platform: index < 240 ? 'web' : 'mobile',
    area: 'components',
  })),
  options: {
    origin: [{ value: 'original', label: 'Original' }],
    platform: [
      { value: 'web', label: 'Web' },
      { value: 'mobile', label: 'Mobile' },
    ],
    area: [{ value: 'components', label: 'Components' }],
  },
}

/**
 * Writes the Variants index into the page as `VariantsIndex.astro` does (the island's place, the tiles, each with a link,
 * and the place for "Show more" under them) and starts the island at an address.
 *
 * @param search - The address's query, with its `?`.
 */
function openIndex(search = ''): void {
  window.history.replaceState(null, '', `/variants${search}`)
  const island = document.createElement('div')
  const list = document.createElement('ul')
  // One tile for each facet record, in the same order
  for (let index = 0; index < TILE_COUNT; index += 1) {
    const tile = document.createElement('li')
    tile.setAttribute('data-variant-tile', '')
    const link = document.createElement('a')
    link.href = `/atlas/components/x?variant=${String(index)}`
    link.textContent = `Tile ${String(index)}`
    tile.append(link)
    list.append(tile)
  }
  const more = document.createElement('div')
  more.setAttribute('data-variants-more', '')
  document.body.replaceChildren(island, list, more)
  act(() => {
    root = createRoot(island)
    root.render(<VariantFilters {...PROPS} />)
  })
}

/** Counts the tiles on screen. */
function tilesOnScreen(): number {
  return [
    ...document.querySelectorAll<HTMLElement>('[data-variant-tile]'),
  ].filter((tile) => !tile.hidden).length
}

/** Finds "Show more" under the tiles, or `null` where it is not. */
function showMore(): HTMLButtonElement | null {
  return document.querySelector<HTMLButtonElement>(
    '[data-variants-more] button',
  )
}

test('a list longer than the window shows the window’s tiles and "Show more" under them', () => {
  // Arrange
  const search = ''

  // Act
  openIndex(search)

  // Assert
  expect(tilesOnScreen()).toBe(120)
  expect(showMore()?.textContent).toBe('Show more')
})

test('"Show more" shows as many tiles more, moves the focus to the first of them, and goes once every tile shows', () => {
  // Arrange
  openIndex()

  // Act
  act(() => {
    showMore()?.click()
  })
  const afterOnePress = tilesOnScreen()
  const focused = document.activeElement?.textContent
  act(() => {
    showMore()?.click()
  })

  // Assert
  expect(afterOnePress).toBe(240)
  expect(focused).toBe('Tile 120')
  expect(tilesOnScreen()).toBe(300)
  expect(showMore()).toBeNull()
})

test('a filter that keeps fewer tiles than the window shows them all, with no "Show more"', () => {
  // Arrange
  const search = '?platform=mobile'

  // Act
  openIndex(search)

  // Assert
  expect(tilesOnScreen()).toBe(60)
  expect(showMore()).toBeNull()
})

test('other filters start the window anew from the first tile they keep', () => {
  // Arrange
  openIndex()
  act(() => {
    showMore()?.click()
  })

  // Act
  act(() => {
    document
      .querySelectorAll<HTMLButtonElement>('[role="group"] button')
      .forEach((button) => {
        // The Web toggle of the Platform group
        if (button.textContent.startsWith('Web')) {
          button.click()
        }
      })
  })

  // Assert
  expect(window.location.search).toBe('?platform=web')
  expect(tilesOnScreen()).toBe(120)
  expect(showMore()).not.toBeNull()
})

test('the island takes away the marks the head line put on <html> for the first paint', () => {
  // Arrange
  document.documentElement.setAttribute('data-variants-platform', 'mobile')

  // Act
  openIndex('?platform=mobile')

  // Assert
  expect(document.documentElement.hasAttribute('data-variants-platform')).toBe(
    false,
  )
})

// protects=a filter pressed while the parser is still in the list shows on the tiles at once, through the marks the
// page's style reads, those still to come too (#730); fails_when=the island leaves the marks of the opening address while
// the page is not whole; no_claim=the style that reads the marks, which variants-filter-line.test.ts holds
test('while the page is not whole, a press writes the new filters into the marks on <html>, and the island marks its controls live', () => {
  // Arrange
  // The parser is still in the list: the page's own reader of the state is back once the test ends
  Object.defineProperty(document, 'readyState', {
    configurable: true,
    get: () => 'loading',
  })
  onTestFinished(() => {
    Reflect.deleteProperty(document, 'readyState')
    Object.values(FILTER_MARKS).forEach((attribute) => {
      document.documentElement.removeAttribute(attribute)
    })
  })
  openIndex()
  const mobile = [...document.querySelectorAll('button')].find((button) =>
    button.textContent.startsWith('Mobile'),
  )

  // Act
  act(() => {
    mobile?.click()
  })

  // Assert
  expect(
    Object.values(FILTER_MARKS).map((attribute) =>
      document.documentElement.getAttribute(attribute),
    ),
  ).toEqual(['null', 'mobile', 'null'])
  expect(
    document
      .querySelector('[data-variants-filters]')
      ?.hasAttribute(FILTERS_LIVE_MARK),
  ).toBe(true)
})

// protects=a pill keeps the width of its widest count while a filter lowers its count, so that a press moves no pill on
// its line (#1037: the Origin pills lost a digit at a press on Platform and slid Web 55px off the pointer);
// fails_when=the room holds the pill's current count, or no room is there; no_claim=the widths, which
// tests/site/variants-index.spec.ts measures in the browsers
test('a filtered address writes each pill its own count and keeps in its room the count it shows with no filter', () => {
  // Arrange
  const search = '?platform=mobile'

  // Act
  openIndex(search)

  // Assert
  const original = [...document.querySelectorAll('.variants-chip')].find(
    (chip) =>
      chip.getAttribute('data-filter-search') ===
      '?origin=original&platform=mobile',
  )
  const counts = [...(original?.querySelectorAll('.variants-chip-count') ?? [])]
  expect(counts.map((count) => count.textContent)).toEqual(['60', '300'])
  expect(
    original
      ?.querySelector('.variants-chip-widest')
      ?.getAttribute('aria-hidden'),
  ).toBe('true')
})
