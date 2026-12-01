import { expect, onTestFinished, test, vi } from 'vitest'

import type * as CatalogModule from './lib/catalog.ts'
import { SOURCE } from './lib/schemas.ts'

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

/** A source the owner opened on the day after tomorrow of the moment the commands below start at. */
const SOURCE_SEEN_ON_DECEMBER_2 = {
  title: 'Side sheets',
  url: 'https://m3.material.io/components/side-sheets/overview',
  publisher: 'Material Design 3',
  kind: 'Guidelines',
  lookFor: 'the two kinds of side sheet',
  lastSeen: '2026-12-02',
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
  const isTaken = SOURCE.safeParse(SOURCE_SEEN_ON_DECEMBER_2).success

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
  const isTaken = SOURCE.safeParse(SOURCE_SEEN_ON_DECEMBER_2).success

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
  const isTaken = SOURCE.safeParse(SOURCE_SEEN_ON_DECEMBER_2).success

  // Assert
  expect(isTaken).toBe(false)
})
