import { expect, test } from 'vitest'

import { draftVersion, nextVersionLabel } from './changelog-draft.ts'
import { parseChangelog } from './changelog.ts'

/** The Baseline as the file holds it: the oldest version, which the first draft follows. */
const BASELINE_TEXT = `## Baseline (2026-12-03)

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

test('names the first version v1 after the Baseline, and in a file with no version', () => {
  // Arrange
  const afterBaseline = parseChangelog(BASELINE_TEXT)
  const empty = parseChangelog('# Changelog\n')

  // Act
  const labels = [nextVersionLabel(afterBaseline), nextVersionLabel(empty)]

  // Assert
  expect(labels).toEqual(['v1', 'v1'])
})

test('names the next version one above the newest numbered version', () => {
  // Arrange
  const changelog = parseChangelog(
    BASELINE_TEXT.replace('## Baseline (2026-12-03)', '## v9 (2026-12-03)'),
  )

  // Act
  const label = nextVersionLabel(changelog)

  // Assert
  expect(label).toBe('v10')
})

test('drafts the next version: entries per area in the Atlas’s order, the names added since the last tag by title, and the four reviews as not run', () => {
  // Arrange
  const changelog = parseChangelog(BASELINE_TEXT)
  const catalog = {
    entries: [
      {
        area: 'layout',
        file: 'content/atlas/layout/sidebar.mdx',
        title: 'Sidebar',
      },
      {
        area: 'components',
        file: 'content/atlas/components/drawer.mdx',
        title: 'Drawer',
      },
      {
        area: 'components',
        file: 'content/atlas/components/toast.mdx',
        title: 'Toast',
      },
      {
        area: 'components',
        file: 'content/atlas/components/badge.mdx',
        title: 'Badge',
      },
      {
        area: 'layout',
        file: 'content/atlas/layout/card-grid.mdx',
        title: 'Card grid',
      },
    ],
    variants: [{}, {}, {}, {}, {}, {}, {}],
  } as const

  // Act
  const version = draftVersion({
    catalog,
    changelog,
    addedFiles: [
      'content/atlas/layout/sidebar.mdx',
      'content/atlas/components/toast.mdx',
      'content/atlas/components/badge.mdx',
      'content/atlas/layout/card-grid.mdx',
      'content/atlas/layout/index.mdx',
    ],
    date: '2026-12-06',
    commit: '1a2b3c4',
  })

  // Assert
  expect(version).toEqual({
    label: 'v1',
    date: '2026-12-06',
    commit: '1a2b3c4',
    entryCount: 5,
    variantCount: 7,
    liveAreaCount: 2,
    areaCount: 14,
    findings: {
      'design-review': 'not run',
      'visual-lint': 'not run',
      'web-designer': 'not run',
      'make-interfaces-feel-better': 'not run',
    },
    entriesByArea: [
      { area: 'components', count: 3 },
      { area: 'layout', count: 2 },
    ],
    added: [
      { area: 'components', names: ['Badge', 'Toast'] },
      { area: 'layout', names: ['Card grid', 'Sidebar'] },
    ],
  })
})

test('drafts no names for an area that added none, and no area that holds no entry', () => {
  // Arrange
  const changelog = parseChangelog(BASELINE_TEXT)
  const catalog = {
    entries: [
      {
        area: 'components',
        file: 'content/atlas/components/drawer.mdx',
        title: 'Drawer',
      },
    ],
    variants: [{}],
  } as const

  // Act
  const version = draftVersion({
    catalog,
    changelog,
    addedFiles: [],
    date: '2026-12-06',
    commit: '1a2b3c4',
  })

  // Assert
  expect(version.entriesByArea).toEqual([{ area: 'components', count: 1 }])
  expect(version.added).toEqual([])
})
