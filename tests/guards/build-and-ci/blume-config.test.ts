import { expect, onTestFinished, test, vi } from 'vitest'

import type * as CatalogModule from '../../../lib/catalog.ts'

// Blume's `defineConfig` is `(config) => config` (`src/core/config.ts` of the package): it hands the configuration back
// unchanged. Importing `blume` for that one line loads Blume's whole core (its schemas, its GraphQL and OpenAPI readers),
// which took 1.5 s of the 1.7 s that the first test spent in CI, and these tests are about what the configuration holds,
// not about Blume's core.
vi.mock('blume', () => ({
  defineConfig: <Configuration>(configuration: Configuration) => configuration,
}))

// The catalog of a fixture's content in place of the checkout's, so that nothing in the real files stops the
// configuration before the test's assertions
vi.mock('../../../lib/catalog.ts', async (importOriginal) => {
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
  const { default: configuration } = await import('../../../blume.config.ts')
  // The schemas as the configuration loaded them: the modules were reset, and a schema is compared by what it is
  const { TERM_PAGE } = await import('../../../lib/schemas.ts')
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
    'kinds',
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
  const { default: configuration } = await import('../../../blume.config.ts')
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

/** Blume's code that draws a social card, with the repository's patch (`scripts/patches/`). */
const BLUME_OG_CARD = new URL(
  '../../../node_modules/blume/src/og/card.ts',
  import.meta.url,
)

/** The square at a card's top left where Blume draws its mark: 60px, inside the card's padding of 72px. */
const MARK_SQUARE = { from: 72, to: 132 }

// protects=a link to any page shows a card with nothing at its top left (the reviews' pr549-wd-101, pr549-dr-101,
// pr549-mi-101, pr564-wd-104, pr564-mi-106: a blank white tile, Blume's stand-in mark, the site's initial in white on the
// site's white accent); fails_when=the configuration leaves the card a mark; no_claim=the cards a build kept from an
// earlier build, which the cards' cache key holds (`scripts/patches/blume-patch.test.ts`)
test('a social card drawn with the configuration has nothing at its top left, where Blume drew a blank white tile', async () => {
  // Arrange
  const commandLine = process.argv
  process.argv = ['node', '/project/node_modules/blume/bin/blume.mjs', 'build']
  vi.resetModules()
  onTestFinished(() => {
    process.argv = commandLine
  })
  const { default: configuration } = await import('../../../blume.config.ts')
  const { decodePng } = await import('../../../lib/png-pixels.ts')
  const card: {
    renderOgImage: (options: {
      title: string
      brand: string
      description: string
      logo: string | false | undefined
      palette: object | undefined
    }) => Promise<Uint8Array>
  } = await import(BLUME_OG_CARD.href)

  // Act
  const picture = decodePng(
    await card.renderOgImage({
      title: 'Decisions',
      brand: 'Design World',
      description: 'Choices between variants of a pattern.',
      logo: configuration.seo?.og?.logo,
      palette: configuration.seo?.og?.palette,
    }),
  )
  const colours = new Set<string>()
  // Each pixel of the square where the mark stood
  for (let row = MARK_SQUARE.from; row < MARK_SQUARE.to; row += 1) {
    // Each pixel of the row
    for (let column = MARK_SQUARE.from; column < MARK_SQUARE.to; column += 1) {
      const at = (row * picture.width + column) * picture.channels
      colours.add(picture.data.subarray(at, at + 3).join())
    }
  }

  // Assert
  expect([...colours]).toEqual(['0,0,0'])
})
