import { renderToString } from 'react-dom/server'
import { expect, test } from 'vitest'

import { VariantFilters } from './VariantFilters.tsx'
import type { VariantFiltersProps } from './VariantFilters.tsx'

/** Four variants of two origins, two platforms and two areas, as the page hands them to the island. */
const PROPS: VariantFiltersProps = {
  entryCount: 3,
  indexPath: '/variants',
  facets: [
    { origin: 'trial', platform: 'web', area: 'components' },
    { origin: 'original', platform: 'web', area: 'components' },
    { origin: 'original', platform: 'mobile', area: 'layout' },
    { origin: 'original', platform: 'web', area: 'layout' },
  ],
  options: {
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
  },
}

// protects=the server's chips each carry the address their filter asks for, which the page's inline line reads to keep a
// press made before the island has come (#882), and the room of the widest count each can show (#1037);
// fails_when=a chip loses its count, its pressed state, its address or its room;
// no_claim=the line that reads them, which variants-filter-line.test.ts holds
test('renders a pressed "All" toggle with the number of variants for each facet, as the server sends it, each toggle with the query of the address it asks for', () => {
  // Arrange
  const props = PROPS

  // Act
  const html = renderToString(<VariantFilters {...props} />).replaceAll(
    '<!-- -->',
    '',
  )

  // Assert
  expect(html).toContain(
    '<button aria-pressed="true" class="pill variants-chip" data-filter-search="" type="button"><span class="variants-chip-room"><span class="variants-chip-label">All <span class="variants-chip-count">4</span></span><span aria-hidden="true" class="variants-chip-label variants-chip-widest">All <span class="variants-chip-count">4</span></span></span></button>',
  )
  expect(html).toContain(
    '<button aria-pressed="false" class="pill variants-chip" data-filter-search="?origin=trial" type="button"><span class="variants-chip-room"><span class="variants-chip-label">Trial <span class="variants-chip-count">1</span></span><span aria-hidden="true" class="variants-chip-label variants-chip-widest">Trial <span class="variants-chip-count">1</span></span></span></button>',
  )
  expect(html).toContain(
    '<button aria-pressed="false" class="pill variants-chip" data-filter-search="?platform=mobile" type="button"><span class="variants-chip-room"><span class="variants-chip-label">Mobile <span class="variants-chip-count">1</span></span><span aria-hidden="true" class="variants-chip-label variants-chip-widest">Mobile <span class="variants-chip-count">1</span></span></span></button>',
  )
})

test('renders the areas as a list to pick from, "All areas" chosen, each area with its number of variants and the query of the address it asks for', () => {
  // Arrange
  const props = PROPS

  // Act
  const html = renderToString(<VariantFilters {...props} />).replaceAll(
    '<!-- -->',
    '',
  )

  // Assert
  expect(html).toContain(
    '<label class="variants-facet-label" for="variants-area">Area</label>',
  )
  expect(html).toContain(
    '<option data-filter-search="" value="" selected="">All areas (4)</option>',
  )
  expect(html).toContain(
    '<option data-filter-search="?area=components" value="components">Components (2)</option>',
  )
  expect(html).toContain(
    '<option data-filter-search="?area=layout" value="layout">Layout (2)</option>',
  )
})

test('says how many variants of how many entries, and offers no "Clear filters" while nothing is chosen', () => {
  // Arrange
  const props = PROPS

  // Act
  const html = renderToString(<VariantFilters {...props} />).replaceAll(
    '<!-- -->',
    '',
  )

  // Assert
  expect(html).toContain('4 variants of 3 entries')
  expect(html).not.toContain('Clear filters')
  expect(html).not.toContain('No variant matches these filters.')
})

test('carries the words that say the controls do not answer, which the page shows only where its script did not come', () => {
  // Arrange
  const props = PROPS

  // Act
  const html = renderToString(<VariantFilters {...props} />).replaceAll(
    '<!-- -->',
    '',
  )

  // Assert
  expect(html).toContain(
    '<p class="island-failed" role="status">Part of this page did not load: the filters may not answer. Load the page again.</p>',
  )
})
