import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { loadCatalog } from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'
import { decodePng } from '../../lib/png-pixels.ts'

import { cropBoxOf, crossedEdgesOf } from './cover-crop.ts'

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

// The crops are read from the real variant files and their stills: a crop that cuts a word is a fault of the content, which
// no unit test of a made-up still could see (`lib/area-covers.test.ts` holds the marks themselves).

test('every cover carries an areaCrop that lies inside its still and whose four edges cross no word, shape or border, so that each Atlas tile shows whole things', () => {
  // Arrange
  const catalog = catalogOnce()
  const covers = catalog.variants.filter(
    (variant) => variant.areaCover === true,
  )

  // Act
  const problems = covers.flatMap((cover) => {
    // A cover with no crop would be shown whole, which a marked cover never is
    if (cover.areaCrop === undefined) {
      return [`${cover.id} has no areaCrop`]
    }
    const still = decodePng(
      readFileSync(
        new URL(
          `../../variants/${cover.entry}/${cover.id}.png`,
          import.meta.url,
        ),
      ),
    )
    const box = cropBoxOf(cover.areaCrop)
    // A box that reaches past the still has nothing to show there
    if (box.x + box.width > still.width || box.y + box.height > still.height) {
      return [`${cover.id}: the crop reaches past its still`]
    }
    return crossedEdgesOf(still, cover.areaCrop).map(
      (edge) => `${cover.id}: the crop's ${edge} edge crosses something`,
    )
  })

  // Assert
  // A catalog that read no cover would pass on nothing
  expect(covers.length).toBeGreaterThanOrEqual(13)
  expect(problems).toEqual([])
})

test('a cover’s crop is 304 to 608px wide, so that a tile at 1280px enlarges it a quarter at most and one at 390px draws it at 0.55 or more', () => {
  // Arrange
  const covers = catalogOnce().variants.filter(
    (variant) => variant.areaCover === true,
  )

  // Act
  const widths = covers.map((cover) => [cover.id, cover.areaCrop?.width ?? 0])
  const outside = widths.filter(([, width]) => {
    const cropWidth = Number(width)
    return cropWidth < 304 || cropWidth > 608
  })

  // Assert
  expect(widths.length).toBeGreaterThanOrEqual(13)
  expect(outside).toEqual([])
})
