import { expect, test } from 'vitest'

import {
  countLine,
  facetCounts,
  filtersOfSearch,
  isFiltered,
  keptTiles,
  NO_FILTERS,
  searchOfFilters,
  withFilter,
} from './variants-filters.ts'
import type { FacetOptions, TileFacets } from './variants-filters.ts'

/** The values the page offers: two origins, two platforms and two areas. */
const OPTIONS: FacetOptions = {
  origin: [
    { value: 'trial', label: 'Trial' },
    { value: 'original', label: 'Original' },
  ],
  platform: [
    { value: 'web', label: 'Web' },
    { value: 'mobile', label: 'Mobile' },
  ],
  area: [
    { value: 'components', label: 'Components' },
    { value: 'layout', label: 'Layout' },
  ],
}

/** Four variants: each differs from the next in one facet or more. */
const TILES: readonly TileFacets[] = [
  { origin: 'trial', platform: 'web', area: 'components' },
  { origin: 'original', platform: 'web', area: 'components' },
  { origin: 'original', platform: 'mobile', area: 'layout' },
  { origin: 'original', platform: 'web', area: 'layout' },
]

test('reads the filters an address asks for, in any order and with or without the question mark', () => {
  // Arrange
  const searches = ['?area=layout&origin=trial', 'platform=mobile']

  // Act
  const filters = searches.map((search) => filtersOfSearch(search, OPTIONS))

  // Assert
  expect(filters).toEqual([
    { origin: 'trial', platform: null, area: 'layout' },
    { origin: null, platform: 'mobile', area: null },
  ])
})

test('leaves out a filter whose value the page does not offer, so a mistyped link shows every variant instead of a filter with no control', () => {
  // Arrange
  const search = '?origin=found&platform=web&area=nowhere&unrelated=1'

  // Act
  const filters = filtersOfSearch(search, OPTIONS)

  // Assert
  expect(filters).toEqual({ origin: null, platform: 'web', area: null })
})

test('writes the chosen filters as the address’s query in a fixed order, and nothing while none is chosen', () => {
  // Arrange
  const chosen = { origin: 'trial', platform: null, area: 'layout' }

  // Act
  const searches = [searchOfFilters(chosen), searchOfFilters(NO_FILTERS)]

  // Assert
  expect(searches).toEqual(['?origin=trial&area=layout', ''])
})

test('changes one facet and leaves the others as they are, and clears a facet with null', () => {
  // Arrange
  const chosen = { origin: 'trial', platform: 'web', area: null }

  // Act
  const changed = withFilter(chosen, 'platform', 'mobile')
  const cleared = withFilter(chosen, 'origin', null)

  // Assert
  expect([changed, cleared]).toEqual([
    { origin: 'trial', platform: 'mobile', area: null },
    { origin: null, platform: 'web', area: null },
  ])
})

test('says the reader has chosen something as soon as one facet has a value', () => {
  // Arrange
  const none = NO_FILTERS
  const one = withFilter(NO_FILTERS, 'area', 'layout')

  // Act
  const answers = [isFiltered(none), isFiltered(one)]

  // Assert
  expect(answers).toEqual([false, true])
})

test('keeps a variant that matches every chosen facet, and every variant while nothing is chosen', () => {
  // Arrange
  const chosen = { origin: 'original', platform: 'web', area: null }

  // Act
  const kept = keptTiles(TILES, chosen)
  const keptWithNothingChosen = keptTiles(TILES, NO_FILTERS)

  // Assert
  expect([kept, keptWithNothingChosen]).toEqual([
    [false, true, false, true],
    [true, true, true, true],
  ])
})

test('counts the variants each value would show with the other facets as chosen, and ignores the facet’s own choice', () => {
  // Arrange
  const chosen = { origin: 'original', platform: null, area: 'layout' }

  // Act
  const byPlatform = facetCounts(TILES, chosen, 'platform')
  const byOrigin = facetCounts(TILES, chosen, 'origin')

  // Assert
  expect([[...byPlatform], [...byOrigin]]).toEqual([
    [
      ['mobile', 1],
      ['web', 1],
    ],
    [['original', 2]],
  ])
})

test('says how many variants of how many entries while nothing is chosen, and how many of the whole once something is', () => {
  // Arrange
  const unfiltered = countLine(150, 150, 117, false)
  const filtered = countLine(12, 150, 117, true)
  const none = countLine(0, 150, 117, true)
  const one = countLine(1, 1, 1, false)

  // Act
  const lines = [unfiltered, filtered, none, one]

  // Assert
  expect(lines).toEqual([
    '150 variants of 117 entries',
    '12 variants of 150',
    '0 variants of 150',
    '1 variant of 1 entry',
  ])
})
