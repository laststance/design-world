import { expect, test } from 'vitest'

import { liveAreas, loadCatalog, shownVariants } from './catalog.ts'
import type { Catalog } from './catalog.ts'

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

// The marks are read from the real variant files: a wrong mark is a fault of the content, which no unit test of a
// made-up catalog could see.

test('every live area has exactly one variant marked areaCover, so that the Atlas tile of an area never takes the fallback rule’s picture and never has two to choose from', () => {
  // Arrange
  const catalog = catalogOnce()
  const marked = shownVariants(catalog).filter(
    ({ variant }) => variant.areaCover === true,
  )

  // Act
  const marksOfEachLiveArea = liveAreas(catalog).map((area) => ({
    area: area.id,
    marks: marked
      .filter(({ entry }) => entry.area === area.id)
      .map(({ variant }) => variant.id),
  }))
  const areasWithOtherThanOneMark = marksOfEachLiveArea.filter(
    ({ marks }) => marks.length !== 1,
  )

  // Assert
  // A catalog that read no live area would pass on nothing
  expect(marksOfEachLiveArea.length).toBeGreaterThanOrEqual(13)
  expect(areasWithOtherThanOneMark).toEqual([])
})

test('a mark stands only on a published variant of a live area that has a wide still, so that no mark is passed over by the Atlas', () => {
  // Arrange
  const catalog = catalogOnce()
  const liveAreaIds = new Set(liveAreas(catalog).map((area) => area.id))
  const publishedIds = new Set(
    shownVariants(catalog).map(({ variant }) => variant.id),
  )

  // Act
  const marksThatCannotCover = catalog.variants
    .filter((variant) => variant.areaCover === true)
    .flatMap((variant) => {
      const entry = catalog.entries.find(
        (candidate) => candidate.id === variant.entry,
      )
      // The reasons a mark would be passed over, one for each that holds
      return [
        ...(publishedIds.has(variant.id) ? [] : ['is not published']),
        ...(variant.hasStill ? [] : ['has no still']),
        ...(variant.platform === 'mobile' ? ['is a phone’s variant'] : []),
        ...(entry !== undefined && liveAreaIds.has(entry.area)
          ? []
          : ['stands in an area that is not live']),
      ].map((reason) => `${variant.id} ${reason}`)
    })

  // Assert
  // The marks exist: a catalog without one would pass on nothing
  expect(
    catalog.variants.filter((variant) => variant.areaCover === true).length,
  ).toBeGreaterThanOrEqual(13)
  expect(marksThatCannotCover).toEqual([])
})
