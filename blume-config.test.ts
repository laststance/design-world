import { expect, onTestFinished, test, vi } from 'vitest'

import type * as CatalogModule from './lib/catalog.ts'
import { SOURCE_USE } from './lib/schemas.ts'

/** The time a test here may take: each loads Blume's whole configuration, which takes seconds on a busy machine. */
const LOADING_THE_CONFIGURATION_TIMEOUT_MS = 30_000

vi.setConfig({ testTimeout: LOADING_THE_CONFIGURATION_TIMEOUT_MS })

/** The build's moment that the environment carried each time the configuration had the catalog read the content. */
const momentsWhenTheContentWasRead = vi.hoisted(
  (): (string | undefined)[] => [],
)

// The catalog of a fixture's content in place of the checkout's, so that nothing the owner writes in the real files (a
// lastSeen later than the test's clock) stops the configuration before the test's assertions; it notes the moment the
// environment carries each time the configuration has the content read and checked
vi.mock('./lib/catalog.ts', async (importOriginal) => {
  const catalog = await importOriginal<typeof CatalogModule>()
  return {
    ...catalog,
    loadCatalog: () => {
      momentsWhenTheContentWasRead.push(process.env.DESIGN_WORLD_BUILD_MOMENT)
      return catalog.buildCatalog({
        contentFiles: [
          { path: 'content/index.mdx', frontmatter: { title: 'Design World' } },
        ],
        variantFiles: [],
        showDrafts: false,
      })
    },
  }
})

/** A use of a source the owner opened on the day after tomorrow of the moment the commands below start at. */
const SOURCE_SEEN_ON_DECEMBER_2 = {
  source: 'm3-side-sheets-overview',
  lookFor: 'the two kinds of side sheet',
  lastSeen: '2026-12-02',
  reviewHash:
    '9be1f1f9400f979066147032f1e392712621b58fbee8bfb02b5b7c48e76c27b2',
}

test("takes the command's moment before it has the content checked, so that a lastSeen is judged from the moment the pages are", async () => {
  // Arrange
  const commandLine = process.argv
  process.argv = ['node', '/project/node_modules/blume/bin/blume.mjs', 'build']
  vi.stubEnv('DESIGN_WORLD_BUILD_MOMENT', undefined)
  vi.useFakeTimers({
    toFake: ['Date'],
    now: new Date('2026-11-30T23:59:59.000Z'),
  })
  momentsWhenTheContentWasRead.splice(0)
  vi.resetModules()
  onTestFinished(() => {
    process.argv = commandLine
    vi.useRealTimers()
    vi.unstubAllEnvs()
  })

  // Act
  await import('./blume.config.ts')

  // Assert
  expect(momentsWhenTheContentWasRead).toEqual(['2026-11-30T23:59:59.000Z'])
})

test('a dev server started a day and a half ago (UTC) takes a lastSeen of today, judging each check of the content from the clock', async () => {
  // Arrange
  const commandLine = process.argv
  process.argv = ['node', '/project/node_modules/blume/bin/blume.mjs', 'dev']
  vi.stubEnv('DESIGN_WORLD_BUILD_MOMENT', undefined)
  vi.useFakeTimers({
    toFake: ['Date'],
    now: new Date('2026-11-30T23:00:00.000Z'),
  })
  vi.resetModules()
  onTestFinished(() => {
    process.argv = commandLine
    vi.useRealTimers()
    vi.unstubAllEnvs()
  })
  await import('./blume.config.ts')
  vi.setSystemTime(new Date('2026-12-02T11:00:00.000Z'))

  // Act
  const isTaken = SOURCE_USE.safeParse(SOURCE_SEEN_ON_DECEMBER_2).success

  // Assert
  expect([isTaken, process.env.DESIGN_WORLD_BUILD_MOMENT]).toEqual([
    true,
    undefined,
  ])
})

test('a build started a day and a half ago (UTC) judges a lastSeen from the moment it started, and refuses one of the day after tomorrow', async () => {
  // Arrange
  const commandLine = process.argv
  process.argv = ['node', '/project/node_modules/blume/bin/blume.mjs', 'build']
  vi.stubEnv('DESIGN_WORLD_BUILD_MOMENT', undefined)
  vi.useFakeTimers({
    toFake: ['Date'],
    now: new Date('2026-11-30T23:00:00.000Z'),
  })
  vi.resetModules()
  onTestFinished(() => {
    process.argv = commandLine
    vi.useRealTimers()
    vi.unstubAllEnvs()
  })
  await import('./blume.config.ts')
  vi.setSystemTime(new Date('2026-12-02T11:00:00.000Z'))

  // Act
  const isTaken = SOURCE_USE.safeParse(SOURCE_SEEN_ON_DECEMBER_2).success

  // Assert
  expect([isTaken, process.env.DESIGN_WORLD_BUILD_MOMENT]).toEqual([
    false,
    '2026-11-30T23:00:00.000Z',
  ])
})

test('a dev server given a moment judges a lastSeen from that moment, as a build does, whatever the clock says later', async () => {
  // Arrange
  const commandLine = process.argv
  process.argv = ['node', '/project/node_modules/blume/bin/blume.mjs', 'dev']
  vi.stubEnv('DESIGN_WORLD_BUILD_MOMENT', '2026-11-30T23:00:00.000Z')
  vi.useFakeTimers({
    toFake: ['Date'],
    now: new Date('2026-11-30T23:00:00.000Z'),
  })
  vi.resetModules()
  onTestFinished(() => {
    process.argv = commandLine
    vi.useRealTimers()
    vi.unstubAllEnvs()
  })
  await import('./blume.config.ts')
  vi.setSystemTime(new Date('2026-12-02T11:00:00.000Z'))

  // Act
  const isTaken = SOURCE_USE.safeParse(SOURCE_SEEN_ON_DECEMBER_2).success

  // Assert
  expect(isTaken).toBe(false)
})

test('Blume checks an entry’s frontmatter with the schemas the catalog parses it with: the configuration gives the page type "term" the nine keys of an entry, each the very schema the catalog’s own holds', async () => {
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
    'describedAs',
    'notTheSameAs',
    'prompt',
    'checks',
    'read',
    'see',
    'siteKinds',
  ])
  expect(keysTheCatalogParsesOtherwise).toEqual([])
})
