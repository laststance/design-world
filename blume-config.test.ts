import { expect, onTestFinished, test, vi } from 'vitest'

import type * as CatalogModule from './lib/catalog.ts'

// Blume's `defineConfig` is `(config) => config` (`src/core/config.ts` of the package): it hands the configuration back
// unchanged. Importing `blume` for that one line loads Blume's whole core (its schemas, its GraphQL and OpenAPI readers),
// which took 1.5 s of the 1.7 s that the first test spent in CI, and these tests are about what the configuration holds,
// not about Blume's core.
vi.mock('blume', () => ({
  defineConfig: <Configuration>(configuration: Configuration) => configuration,
}))

// The catalog of a fixture's content in place of the checkout's, so that nothing in the real files stops the
// configuration before the test's assertions
vi.mock('./lib/catalog.ts', async (importOriginal) => {
  const catalog = await importOriginal<typeof CatalogModule>()
  return {
    ...catalog,
    loadCatalog: () =>
      catalog.buildCatalog({
        contentFiles: [
          { path: 'content/index.mdx', frontmatter: { title: 'Design World' } },
        ],
        variantFiles: [],
      }),
  }
})

test('Blume checks an entry’s frontmatter with the schemas the catalog parses it with: the configuration gives the page type "term" the 13 keys of an entry, each the very schema the catalog’s own holds', async () => {
  // Arrange
  const commandLine = process.argv
  process.argv = ['node', '/project/node_modules/blume/bin/blume.mjs', 'build']
  vi.resetModules()
  onTestFinished(() => {
    process.argv = commandLine
  })

  // Act
  const { default: configuration } = await import('./blume.config.ts')
  // The schemas as the configuration loaded them: the modules were reset, and a schema is compared by what it is
  const { TERM_PAGE } = await import('./lib/schemas.ts')
  const keysBlumeChecks = Object.entries(
    configuration.content?.types?.term?.frontmatter ?? {},
  )
  const keysTheCatalogParsesOtherwise = keysBlumeChecks
    .filter(([key, schema]) => Reflect.get(TERM_PAGE.shape, key) !== schema)
    .map(([key]) => key)

  // Assert
  expect(keysBlumeChecks.map(([key]) => key)).toEqual([
    'area',
    'otherNames',
    'namesJa',
    'describedAs',
    'describedAsJa',
    'notTheSameAs',
    'usedFor',
    'checks',
    'read',
    'see',
    'siteKinds',
    'platform',
    'tier',
  ])
  expect(keysTheCatalogParsesOtherwise).toEqual([])
})

test('serves the four faces of Albert Sans for text and headings from fonts/albert-sans/, the files that carry the tnum feature, with the weights and styles of DESIGN.md', async () => {
  // Arrange
  const commandLine = process.argv
  process.argv = ['node', '/project/node_modules/blume/bin/blume.mjs', 'build']
  vi.resetModules()
  onTestFinished(() => {
    process.argv = commandLine
  })

  // Act
  const { default: configuration } = await import('./blume.config.ts')
  const { body, display } = configuration.theme?.fonts ?? {}
  const facesOf = (
    font: typeof body,
  ): { src: string; weight?: number | string; style?: string }[] =>
    font !== undefined && typeof font === 'object' && 'variants' in font
      ? font.variants
      : []

  // Assert
  const albertSansFaces = [
    {
      src: 'fonts/albert-sans/albert-sans-latin-400-normal.woff2',
      weight: 400,
      style: 'normal',
    },
    {
      src: 'fonts/albert-sans/albert-sans-latin-400-italic.woff2',
      weight: 400,
      style: 'italic',
    },
    {
      src: 'fonts/albert-sans/albert-sans-latin-500-normal.woff2',
      weight: 500,
      style: 'normal',
    },
    {
      src: 'fonts/albert-sans/albert-sans-latin-600-normal.woff2',
      weight: 600,
      style: 'normal',
    },
  ]
  expect(facesOf(body)).toEqual(albertSansFaces)
  expect(facesOf(display)).toEqual(albertSansFaces)
})
