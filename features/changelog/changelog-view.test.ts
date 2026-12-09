import { expect, test } from 'vitest'

import { loadCatalog } from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'
import { parseChangelog } from '../../lib/changelog.ts'

import { changelogView, dayLabel, plural } from './changelog-view.ts'

/** The catalog, read once for the whole file: a read of all the content takes over a second under coverage in CI. */
let catalogOfTheFile: Catalog | undefined

/**
 * Reads the catalog the first time a test of the file asks for it, and hands the same one to every test after.
 *
 * @returns The catalog.
 *
 * @example
 * ```ts
 * catalogOnce().entries.length // => 464
 * ```
 */
function catalogOnce(): Catalog {
  catalogOfTheFile ??= loadCatalog()
  return catalogOfTheFile
}

/** A version after the Baseline: one entry more, in a new area, and a name that no entry of the catalog carries. */
const V1 = `## v1 (2026-12-06)

- Commit: 1a2b3c4
- Entries: 3
- Variants: 5
- Areas: 2 of 14
- Findings:
  - /design-review: 12
  - /visual-lint: 5
  - web-designer agent: 8
  - /make-interfaces-feel-better: 1

### Entries by area

- components: 2
- layout: 1

### Names added

- layout: A name no entry carries
`

/** The Baseline, as the file holds it. */
const BASELINE = `## Baseline (2026-12-03)

- Commit: 35b1790
- Entries: 2
- Variants: 4
- Areas: 1 of 12
- Findings:
  - /design-review: not run
  - /visual-lint: not run
  - web-designer agent: not run
  - /make-interfaces-feel-better: not run

### Entries by area

- components: 2

### Names added

- components: Drawer; Modal
`

test('writes a count with its noun in the singular for one and in the plural for any other number', () => {
  // Arrange
  const counts = [0, 1, 2]

  // Act
  const written = counts.map((count) => plural(count, 'entry', 'entries'))

  // Assert
  expect(written).toEqual(['0 entries', '1 entry', '2 entries'])
})

test('writes a day as month, day and year, the same day whatever the machine’s time zone', () => {
  // Arrange
  const days = ['2026-12-03', '2026-01-31']

  // Act
  const written = days.map(dayLabel)

  // Assert
  expect(written).toEqual(['Dec 3, 2026', 'Jan 31, 2026'])
})

test('makes a row of each version, newest first, with its heading, its summary, its four reviews, its commit and its names', () => {
  // Arrange
  const changelog = parseChangelog(`${V1}\n${BASELINE}`)

  // Act
  const { rows } = changelogView(changelog, catalogOnce())

  // Assert
  expect(rows.map((row) => row.title)).toEqual([
    'v1: 3 entries',
    'Baseline: 2 entries',
  ])
  expect(rows[1]).toEqual({
    id: 'baseline',
    label: 'Baseline',
    date: '2026-12-03',
    dateLabel: 'Dec 3, 2026',
    title: 'Baseline: 2 entries',
    summary: '4 variants · 1 of 12 areas · 2 names added',
    findings: [
      { label: '/design-review', value: 'not run' },
      { label: '/visual-lint', value: 'not run' },
      { label: 'web-designer agent', value: 'not run' },
      { label: '/make-interfaces-feel-better', value: 'not run' },
    ],
    entriesByArea: [{ label: 'Components', count: 2 }],
    added: [
      {
        area: 'components',
        label: 'Components',
        names: [
          { name: 'Drawer', address: '/atlas/components/drawer' },
          { name: 'Modal', address: '/atlas/components/modal' },
        ],
      },
    ],
    addedCount: 2,
    commitLabel: 'Commit 35b1790',
    commitAddress: 'https://github.com/laststance/design-world/commit/35b1790',
  })
})

test('gives the findings of a review that ran as its number, and leaves a name that no entry carries without an address', () => {
  // Arrange
  const changelog = parseChangelog(`${V1}\n${BASELINE}`)

  // Act
  const [row] = changelogView(changelog, catalogOnce()).rows

  // Assert
  expect(row?.findings.map((review) => review.value)).toEqual([
    '12',
    '5',
    '8',
    '1',
  ])
  expect(row?.added).toEqual([
    {
      area: 'layout',
      label: 'Layout',
      names: [{ name: 'A name no entry carries', address: undefined }],
    },
  ])
})

test('offers the filter only the areas some version added a name to, in the Atlas’s order', () => {
  // Arrange
  const changelog = parseChangelog(`${V1}\n${BASELINE}`)

  // Act
  const { areaFilters } = changelogView(changelog, catalogOnce())

  // Assert
  expect(areaFilters).toEqual([
    { id: 'components', label: 'Components' },
    { id: 'layout', label: 'Layout' },
  ])
})

test('has no rows and no area to filter by for a file with no version', () => {
  // Arrange
  const changelog = parseChangelog('# Changelog\n')

  // Act
  const view = changelogView(changelog, catalogOnce())

  // Assert
  expect(view).toEqual({ rows: [], areaFilters: [] })
})
