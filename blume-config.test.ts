import { expect, onTestFinished, test, vi } from 'vitest'

import type * as CatalogModule from './lib/catalog.ts'

/** The build's moment that the environment carried each time the configuration had the catalog read the content. */
const momentsWhenTheContentWasRead = vi.hoisted(
  (): (string | undefined)[] => [],
)

// The catalog as it is, noting the moment the environment carries each time it reads and checks the content
vi.mock('./lib/catalog.ts', async (importOriginal) => {
  const catalog = await importOriginal<typeof CatalogModule>()
  return {
    ...catalog,
    loadCatalog: (...args: Parameters<typeof catalog.loadCatalog>) => {
      momentsWhenTheContentWasRead.push(process.env.DESIGN_WORLD_BUILD_MOMENT)
      return catalog.loadCatalog(...args)
    },
  }
})

test("takes the command's moment before it has the content checked, so that a lastSeen is judged from the moment the pages are", async () => {
  // Arrange
  vi.stubEnv('DESIGN_WORLD_BUILD_MOMENT', undefined)
  vi.useFakeTimers({
    toFake: ['Date'],
    now: new Date('2026-11-30T23:59:59.000Z'),
  })
  onTestFinished(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
  })

  // Act
  await import('./blume.config.ts')

  // Assert
  expect(momentsWhenTheContentWasRead).toEqual(['2026-11-30T23:59:59.000Z'])
})
