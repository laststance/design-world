import { expect, onTestFinished, test, vi } from 'vitest'

import { loadCatalog } from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'
import { parseChangelog } from '../../lib/changelog.ts'

import { changelogList, changelogMarkdown } from './changelog-markdown.ts'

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

test('writes each version as a heading, a line of what it holds with its commit, the four reviews, the entries by area, and the names added with a link to each entry', () => {
  // Arrange
  const changelog = parseChangelog(BASELINE)

  // Act
  const markdown = changelogList(
    changelog,
    catalogOnce(),
    'https://design-world.example',
  )

  // Assert
  expect(markdown).toBe(
    [
      '## Baseline (2026-12-03)',
      '',
      '2 entries, 4 variants, 1 of 12 areas. [Commit 35b1790](https://github.com/laststance/design-world/commit/35b1790).',
      '',
      'Findings of the four reviews:',
      '',
      '- /design-review: not run',
      '- /visual-lint: not run',
      '- web-designer agent: not run',
      '- /make-interfaces-feel-better: not run',
      '',
      'Entries by area:',
      '',
      '- Components: 2',
      '',
      'Names added:',
      '',
      '- Components: [Drawer](https://design-world.example/atlas/components/drawer), [Modal](https://design-world.example/atlas/components/modal)',
    ].join('\n'),
  )
})

test('writes a name that no entry carries as words, not as a link', () => {
  // Arrange
  const changelog = parseChangelog(
    BASELINE.replace('Drawer; Modal', 'Drawer; A name no entry carries'),
  )

  // Act
  const markdown = changelogList(changelog, catalogOnce())

  // Assert
  expect(markdown).toContain(
    '- Components: [Drawer](/atlas/components/drawer), A name no entry carries',
  )
})

test('says so when the file holds no version', () => {
  // Arrange
  const changelog = parseChangelog('# Changelog\n')

  // Act
  const markdown = changelogList(changelog, catalogOnce())

  // Assert
  expect(markdown).toBe('No version has been made yet.')
})

test('the serializer Blume calls writes the changelog on disk, its Baseline and the names of it linked to the site’s own addresses', () => {
  // Arrange
  vi.stubEnv('SITE_URL', 'https://design-world.example')
  onTestFinished(() => {
    vi.unstubAllEnvs()
  })

  // Act
  const markdown = changelogMarkdown()

  // Assert
  expect(markdown).toContain('## Baseline (2026-12-03)')
  expect(markdown).toContain(
    '- Components: [Drawer](https://design-world.example/atlas/components/drawer), [Modal](https://design-world.example/atlas/components/modal)',
  )
})
