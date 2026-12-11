import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { loadCatalog } from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'
import { findingsWithoutCoverage } from '../../lib/findings-without-coverage.ts'
import { encodePng } from '../../lib/png-pixels.ts'

import { coverCropProblems } from './area-cover-scan.ts'
import { SYSTEMS_COVER_VARIANT_ID } from './atlas-view.ts'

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

/**
 * Lists the stills the Atlas shows a crop of: the cover of each area (`areaCover`) and the Systems tile's
 * ({@link SYSTEMS_COVER_VARIANT_ID}), which carries no mark since its entry's area has a cover of its own.
 *
 * @returns The variants, from the catalog read once.
 */
function atlasCovers(): Catalog['variants'] {
  return catalogOnce().variants.filter(
    (variant) =>
      variant.areaCover === true || variant.id === SYSTEMS_COVER_VARIANT_ID,
  )
}

// The crops are read from the real variant files and their stills: a crop that cuts a word is a fault of the content, which
// no unit test of a made-up still could see (`lib/area-covers.test.ts` holds the marks themselves).

test('every cover carries an areaCrop that lies inside its still and whose four edges cross no word, shape or border, so that each Atlas tile shows whole things, the Systems tile’s too', async () => {
  // Arrange
  const covers = atlasCovers()

  // Act
  // The stills are read in a worker thread, where the coverage of the test's own thread does not slow their rows
  const problems = await findingsWithoutCoverage(
    new URL('./area-cover-scan.ts', import.meta.url),
    'coverCropProblems',
    [
      covers.map((cover) => ({
        id: cover.id,
        still: readFileSync(
          new URL(
            `../../variants/${cover.entry}/${cover.id}.png`,
            import.meta.url,
          ),
        ),
        areaCrop: cover.areaCrop,
      })),
    ],
  )

  // Assert
  // A catalog that read no cover would pass on nothing; the Systems tile's cover is one of them
  expect(covers.length).toBeGreaterThanOrEqual(14)
  expect(covers.map(({ id }) => id)).toContain('color-token--accent')
  expect(problems).toEqual([])
})

test('a cover’s crop is 304 to 608px wide, so that a tile at 1280px enlarges it a quarter at most and one at 390px draws it at 0.55 or more', () => {
  // Arrange
  const covers = atlasCovers()

  // Act
  const widths = covers.map((cover) => [cover.id, cover.areaCrop?.width ?? 0])
  const outside = widths.filter(([, width]) => {
    const cropWidth = Number(width)
    return cropWidth < 304 || cropWidth > 608
  })

  // Assert
  expect(widths.length).toBeGreaterThanOrEqual(14)
  expect(outside).toEqual([])
})

test('the scan of the covers names a cover with no crop, a crop that reaches past its still and the one edge that crosses a shape, and passes a crop on flat ground, in a worker thread as in the test’s own', async () => {
  // Arrange
  // A still of 64 by 36 on a dark ground, with a light bar across rows 10 to 13 from column 0 to 31: the crop across the
  // bar crosses it with its left edge alone, and its other three edges run along the ground
  const width = 64
  const height = 36
  const data = new Uint8Array(width * height * 3).fill(16)
  // Each pixel of the bar
  for (let row = 10; row < 14; row += 1) {
    data.fill(240, row * width * 3, (row * width + 32) * 3)
  }
  const still = encodePng({ width, height, channels: 3, data })
  const covers = [
    { id: 'no-crop', still, areaCrop: undefined },
    {
      id: 'past-the-still',
      still,
      areaCrop: { x: 32, y: 0, width: 48 },
    },
    {
      id: 'across-the-bar',
      still,
      areaCrop: { x: 16, y: 4, width: 32 },
    },
    {
      id: 'on-the-ground',
      still,
      areaCrop: { x: 36, y: 16, width: 16 },
    },
  ]

  // Act
  const problems = coverCropProblems(covers)
  const problemsInTheThread = await findingsWithoutCoverage(
    new URL('./area-cover-scan.ts', import.meta.url),
    'coverCropProblems',
    [covers],
  )

  // Assert
  expect(problems).toEqual([
    'no-crop has no areaCrop',
    'past-the-still: the crop reaches past its still',
    "across-the-bar: the crop's left edge crosses something",
  ])
  expect(problemsInTheThread).toEqual(problems)
})
