import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { afterEach, expect, test } from 'vitest'

import {
  changesWhatAPageShows,
  libImportsOf,
  pageRenderingLibFiles,
} from './pull-request-qa.ts'

/** The folders the tests built, removed after each test. */
const folders: string[] = []

afterEach(() => {
  // Each folder the test built goes, so that none is left in the temporary folder
  for (const folder of folders.splice(0)) {
    rmSync(folder, { recursive: true })
  }
})

/**
 * Builds a folder that holds the given files.
 *
 * @param files - Each file's path from the folder, and its text.
 * @returns The folder's path.
 */
function folderWith(files: Readonly<Record<string, string>>): string {
  const folder = mkdtempSync(join(tmpdir(), 'design-world-pr-qa-'))
  folders.push(folder)
  // Each file is written under its folders
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, path)), { recursive: true })
    writeFileSync(join(folder, path), text)
  }
  return folder
}

test('counts a change to the theme, a component, a feature, a specimen, a page, the content or a variant as a change of what a page shows', () => {
  // Arrange
  const changes = [
    ['theme.css'],
    ['components/SiteHeader.astro'],
    ['features/entry/EntryPage.astro'],
    ['specimens/drawer/Push.tsx'],
    ['pages/404.astro'],
    ['content/atlas/components/drawer.mdx'],
    ['variants/drawer/drawer--push.png'],
  ]

  // Act
  const shown = changes.map((files) =>
    changesWhatAPageShows(files, new Set<string>()),
  )

  // Assert
  expect(shown).toEqual([true, true, true, true, true, true, true])
})

test('asks for the design review of a change to a patch of Blume, Astro, its React renderer or Base UI, which change the search dialog, the page tree, the social cards and the hover of every page (#545)', () => {
  // Arrange
  const changes = [
    ['scripts/patches/blume@2.3.2.patch'],
    ['scripts/patches/astro@7.4.13.patch'],
    ['scripts/patches/@astrojs__react-renderer@0.1.3.patch'],
    ['scripts/patches/@base-ui__react@1.9.0.patch'],
  ]

  // Act
  const shown = changes.map((files) =>
    changesWhatAPageShows(files, new Set<string>()),
  )

  // Assert
  expect(shown).toEqual([true, true, true, true])
})

test('counts a change to a file of lib/ that a page is rendered from, and not one to a file of lib/ that no page reads', () => {
  // Arrange
  const rendering = new Set(['lib/catalog.ts'])

  // Act
  const catalogChanged = changesWhatAPageShows(['lib/catalog.ts'], rendering)
  const inventoryChanged = changesWhatAPageShows(
    ['lib/inventory.json'],
    rendering,
  )

  // Assert
  expect(catalogChanged).toBe(true)
  expect(inventoryChanged).toBe(false)
})

test('counts no change to a document, a script, a workflow or a unit test as a change of what a page shows, wherever the test stands', () => {
  // Arrange
  const changes = [
    ['README.md', 'CONTRIBUTING.md', 'DESIGN.md'],
    ['scripts/qa/page-qa.ts'],
    ['.github/workflows/page-qa.yml'],
    ['features/entry/entry-view.test.ts', 'lib/catalog.test.ts'],
    ['specimens/specimen-styles.test.ts'],
  ]

  // Act
  const shown = changes.map((files) =>
    changesWhatAPageShows(files, new Set(['lib/catalog.ts'])),
  )

  // Assert
  expect(shown).toEqual([false, false, false, false, false])
})

test('counts the site’s configuration and the registry of its tags as files that shape a page', () => {
  // Arrange
  const configuration = ['blume.config.ts']
  const registry = ['components.ts']

  // Act
  const shownByConfiguration = changesWhatAPageShows(
    configuration,
    new Set<string>(),
  )
  const shownByRegistry = changesWhatAPageShows(registry, new Set<string>())

  // Assert
  expect(shownByConfiguration).toBe(true)
  expect(shownByRegistry).toBe(true)
})

test('reads the files of lib/ that a module imports, however it imports them, and nothing else', () => {
  // Arrange
  const text = [
    "import { a } from '../../lib/catalog.ts'",
    "import '../../lib/side-effect.ts'",
    "const later = await import('../../lib/lazy.ts')",
    "import { b } from '../../lib/helper.js'",
    "import { c } from '../shared/other.ts'",
    "import { d } from '../../lib/catalog.test.ts'",
    "import { e } from '../../lib/missing.ts'",
    "import { f } from '../../lib/data.json'",
    "import { g } from 'zod'",
  ].join('\n')
  const exists = (path: string): boolean => path !== 'lib/missing.ts'

  // Act
  const imports = libImportsOf('features/entry/EntryPage.astro', text, exists)

  // Assert
  expect(imports).toEqual([
    'lib/catalog.ts',
    'lib/side-effect.ts',
    'lib/lazy.ts',
    'lib/helper.ts',
  ])
})

test('finds the files of lib/ that a page is rendered from by following imports through lib/, once each, also round a cycle', () => {
  // Arrange
  const project = folderWith({
    'components/Header.astro': "---\nimport { a } from '../lib/a.ts'\n---\n",
    'features/entry/entry-view.test.ts': "import { e } from '../../lib/e.ts'\n",
    'features/entry/entry-view.ts': "import { f } from '../../lib/f.ts'\n",
    'specimens/drawer/Push.tsx': "import { g } from '../../lib/g.ts'\n",
    'pages/404.astro': "---\nimport { a } from '../lib/a.ts'\n---\n",
    'blume.config.ts': "import { h } from './lib/h.ts'\n",
    'scripts/check.ts': "import { d } from '../lib/d.ts'\n",
    'lib/a.ts': "import { b } from './b.ts'\n",
    'lib/b.ts': "import { a } from './a.ts'\nimport { c } from './c.ts'\n",
    'lib/c.ts': 'export const c = 1\n',
    'lib/d.ts': 'export const d = 1\n',
    'lib/e.ts': 'export const e = 1\n',
    'lib/f.ts': 'export const f = 1\n',
    'lib/g.ts': 'export const g = 1\n',
    'lib/h.ts': 'export const h = 1\n',
    'lib/unused.ts': 'export const unused = 1\n',
  })

  // Act
  const found = pageRenderingLibFiles(project)

  // Assert
  expect([...found].toSorted()).toEqual([
    'lib/a.ts',
    'lib/b.ts',
    'lib/c.ts',
    'lib/f.ts',
    'lib/g.ts',
    'lib/h.ts',
  ])
})

test('finds no file of lib/ in a project that has none of the folders a page is made from', () => {
  // Arrange
  const project = folderWith({ 'lib/a.ts': 'export const a = 1\n' })

  // Act
  const found = pageRenderingLibFiles(project)

  // Assert
  expect([...found]).toEqual([])
})
