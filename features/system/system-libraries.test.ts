import { expect, test } from 'vitest'

import { entryById, loadCatalog } from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'
import { proseRunsOf } from '../../lib/code-spans.ts'
import { cssNamesIn, readCssNames } from '../../lib/css-names.ts'

import { SYSTEM_LIBRARIES } from './system-libraries.ts'

/** The catalog, read once for the whole file: a read of all the content takes over a second under coverage in CI. */
let catalogOfTheFile: Catalog | undefined

/**
 * Reads the catalog the first time a test of the file asks for it, and hands the same one to every test after.
 *
 * @returns The catalog.
 *
 * @example
 * ```ts
 * catalogOnce().systems.length // => 8
 * ```
 */
function catalogOnce(): Catalog {
  catalogOfTheFile ??= loadCatalog()
  return catalogOfTheFile
}

test('every screen a library section names is a published variant with a still, so that the Material Design page shows all four', () => {
  // Arrange
  const catalog = catalogOnce()

  // Act
  const screens = Object.entries(SYSTEM_LIBRARIES).flatMap(
    ([systemId, library]) =>
      (library?.screenVariantIds ?? []).map((variantId) => {
        const variant = catalog.variants.find(
          (candidate) => candidate.id === variantId,
        )
        return [
          systemId,
          variantId,
          variant !== undefined &&
            variant.hasStill &&
            entryById(catalog, variant.entry) !== undefined,
        ]
      }),
  )

  // Assert
  expect(screens).toEqual([
    ['material-design', 'dashboard-grid--admin-page', true],
    ['material-design', 'landing-page--phone', true],
    ['material-design', 'checkout-page--saved-payments', true],
    ['material-design', 'feed-layout--social-timeline', true],
  ])
})

test('every library section stands on a system of the catalog, and its own pages are among that system’s official pages', () => {
  // Arrange
  const catalog = catalogOnce()

  // Act
  const libraries = Object.entries(SYSTEM_LIBRARIES).map(
    ([systemId, library]) => {
      const system = catalog.systems.find(
        (candidate) => candidate.id === systemId,
      )
      return [
        systemId,
        library?.name,
        system?.read.filter((source) => source.publisher === library?.publisher)
          .length,
      ]
    },
  )

  // Assert
  expect(libraries).toEqual([['material-design', 'MUI', 4]])
})

test("every CSS name of a library's sentences stands as code, as the page draws them, so that no line breaks it at its hyphen (#1072)", () => {
  // Arrange
  const sentences = Object.values(SYSTEM_LIBRARIES).flatMap((library) =>
    library === undefined
      ? []
      : [library.theming, ...library.ideas.map((idea) => idea.says)],
  )

  // Act
  const namesAsWords = sentences.flatMap((sentence) =>
    proseRunsOf(sentence)
      .filter((run) => !run.isCode)
      .flatMap((run) => cssNamesIn(run.text, sentence, readCssNames())),
  )

  // Assert
  // A read of no sentence would pass on nothing
  expect(sentences.length).toBeGreaterThan(3)
  expect(namesAsWords).toEqual([])
})
