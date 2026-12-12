import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { luminanceOf, paintedPictureOf } from './painted-picture.ts'
import type { PaintedPicture } from './painted-picture.ts'
import { openSpecimen } from './specimen-feedback.ts'

/**
 * The translucent rail of the visual effect material, where the third round of visual reviews (2026-12-12, #878) read
 * clear glass in Firefox and WebKit under a cell that says the material blurs the picture behind it. Its cause is the
 * pictures and not the page: a lone box with `backdrop-filter: blur(28px)` over a drawn disc, with no ancestor at all,
 * is blurred in Chromium's screenshot and sharp in Firefox's and WebKit's, while `filter: blur(28px)` on the same disc is
 * blurred in all three. Firefox draws a screenshot through a path that leaves WebRender, which draws the backdrop, out
 * (Mozilla bug 1657997), and WebKit paints its snapshot without the compositor's backdrop layers; both draw the blur on
 * the screen. So the blur is read from Chromium's pixels, and what the other two engines' pictures do hold (the picture
 * showing through the material, and not through the flat one) is read in all three.
 */

const VARIANT = '/specimens/visual-effect-material--translucent-rail'

/** How many pixels apart the two pixels of a step stand: about the width of the picture's own soft edges. */
const STEP_SPAN_PX = 8

/**
 * Reads the largest change of luminance between two pixels {@link STEP_SPAN_PX} apart, across and down, inside a
 * picture's edges. The disc and the hill of the desktop picture fade out over about 8px of their own, so across that
 * span a sharp edge changes by much of its contrast, and an edge that a blur of 28px spreads over some 60px by a little.
 *
 * @param picture - The picture of the material.
 * @param inset - How many pixels at each edge to leave out: the material's rounded corners and its own border.
 * @returns The largest change, in levels of 255.
 */
function largestChangeIn(picture: PaintedPicture, inset: number): number {
  const levelAt = (x: number, y: number): number => {
    const at = (y * picture.width + x) * 4
    return (
      luminanceOf([
        picture.channels[at] ?? 0,
        picture.channels[at + 1] ?? 0,
        picture.channels[at + 2] ?? 0,
      ]) * 255
    )
  }
  let largest = 0
  // Every pixel inside the edges, with the pixels a span to its right and below it
  for (let y = inset; y < picture.height - inset - STEP_SPAN_PX; y += 1) {
    // Each pixel of the row
    for (let x = inset; x < picture.width - inset - STEP_SPAN_PX; x += 1) {
      const here = levelAt(x, y)
      largest = Math.max(
        largest,
        Math.abs(levelAt(x + STEP_SPAN_PX, y) - here),
        Math.abs(levelAt(x, y + STEP_SPAN_PX) - here),
      )
    }
  }
  return Math.round(largest)
}

/**
 * Takes two pictures of a material with what stands on it hidden: as the page draws it, and with its backdrop filter off,
 * so that a test reads both the blur and the sharp edges it blurs.
 *
 * @param page - The page.
 * @param material - The material: the live window's or a sample's.
 * @param onIt - The selector of what stands on the material, hidden while the pictures are taken.
 * @param inset - How many pixels at each edge to leave out.
 * @returns The largest step of luminance in each picture: drawn, then with the filter off.
 */
async function stepsWithAndWithoutTheFilter(
  page: Page,
  material: Locator,
  onIt: string,
  inset: number,
): Promise<{ readonly drawn: number; readonly unfiltered: number }> {
  const hidden = `${onIt} { visibility: hidden !important }`
  const drawn = await paintedPictureOf(page, material, hidden)
  const unfiltered = await paintedPictureOf(
    page,
    material,
    `${hidden} .vm-material, .vm-sheet { backdrop-filter: none !important }`,
  )
  return {
    drawn: largestChangeIn(drawn, inset),
    unfiltered: largestChangeIn(unfiltered, inset),
  }
}

/**
 * Reads how far the luminance of a picture ranges inside its edges: a material that lets the picture behind it show
 * through ranges over the picture's colours, blurred or not, and a flat one is one colour.
 *
 * @param picture - The picture of the material.
 * @param inset - How many pixels at each edge to leave out.
 * @returns The brightest level less the darkest, in levels of 255.
 */
function luminanceRangeIn(picture: PaintedPicture, inset: number): number {
  const levels: number[] = []
  // Every pixel inside the edges
  for (let y = inset; y < picture.height - inset; y += 1) {
    // Each pixel of the row
    for (let x = inset; x < picture.width - inset; x += 1) {
      const at = (y * picture.width + x) * 4
      levels.push(
        luminanceOf([
          picture.channels[at] ?? 0,
          picture.channels[at + 1] ?? 0,
          picture.channels[at + 2] ?? 0,
        ]) * 255,
      )
    }
  }
  return Math.round(Math.max(...levels) - Math.min(...levels))
}

// protects=the picture shows through the material of a window in front and not through the flat material of a window behind another, as the two cells of the key say, in every engine (#878); fails_when=the focused material is opaque, or the unfocused one lets the picture through; no_claim=the blur itself, which only Chromium's screenshot holds (the test below)
test("the picture shows through the translucent rail's material and the Window in front sample, and not through the unfocused material or the Window behind another sample, at 1280 px", async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, VARIANT)
  const material = page.locator('.vm-material')
  const onTheWindow =
    '.vm-window > :not(.vm-material) { visibility: hidden !important }'
  const onTheSamples = '.vm-sheet > * { visibility: hidden !important }'
  const readings: string[] = []
  const read = (name: string, range: number): void => {
    readings.push(
      `${name}: ${range >= 5 ? 'shows the picture' : range <= 1 ? 'flat' : `between (${String(range)})`}`,
    )
  }

  // Act
  read(
    'focused window',
    luminanceRangeIn(await paintedPictureOf(page, material, onTheWindow), 16),
  )
  read(
    'Window in front',
    luminanceRangeIn(
      await paintedPictureOf(
        page,
        page.locator('.vm-sheet:not(.vm-sheet-flat)').nth(3),
        onTheSamples,
      ),
      22,
    ),
  )
  read(
    'Window behind another',
    luminanceRangeIn(
      await paintedPictureOf(
        page,
        page.locator('.vm-sheet-flat'),
        onTheSamples,
      ),
      22,
    ),
  )
  await page.locator('label.vm-opt:has(#vm-unfocused)').click()
  read(
    'unfocused window',
    luminanceRangeIn(await paintedPictureOf(page, material, onTheWindow), 16),
  )

  // Assert
  expect(readings).toEqual([
    'focused window: shows the picture',
    'Window in front: shows the picture',
    'Window behind another: flat',
    'unfocused window: flat',
  ])
})

// A phone's window, a tablet's and a laptop's
for (const width of [390, 768, 1280]) {
  test(
    `at ${String(width)} px the translucent rail's material and the samples of the key that say they blur draw the picture behind them blurred, whose edges are sharp with the blur off`,
    { tag: '@chromium' },
    async ({ page }) => {
      // protects=the live window's material and the key's samples blur the desktop picture behind them, as "Window in front" says (#878, pr800-wd-101); fails_when=a material draws the disc's and the hill's edges sharp, or there is no edge behind it for the blur to soften (the picture with the filter off shows none); no_claim=Firefox and WebKit, whose screenshots leave the backdrop filter out while their screens draw it (a lone blurred box over a disc reads sharp in both pictures, Mozilla bug 1657997), so their pixels of the blur are read in Chromium alone, as glass-scroll-chart-specimens.spec.ts reads the glass panel's
      // Arrange
      await page.setViewportSize({ width, height: 900 })
      await openSpecimen(page, VARIANT)
      const readings: string[] = []

      // Act
      const live = await stepsWithAndWithoutTheFilter(
        page,
        page.locator('.vm-material'),
        '.vm-window > :not(.vm-material)',
        16,
      )
      readings.push(
        `live window: ${live.drawn <= 6 ? 'blurred' : `sharp (${String(live.drawn)})`}, ${live.unfiltered >= 12 ? 'edges behind it' : `no edge behind it (${String(live.unfiltered)})`}`,
      )
      const samples = page.locator('.vm-sheet:not(.vm-sheet-flat)')
      // Each sample of the key that shows the material in front
      for (const index of [0, 1, 2, 3]) {
        const sample = await stepsWithAndWithoutTheFilter(
          page,
          samples.nth(index),
          '.vm-sheet > *',
          22,
        )
        readings.push(
          `sample ${String(index + 1)}: ${sample.drawn <= 6 ? 'blurred' : `sharp (${String(sample.drawn)})`}, ${sample.unfiltered >= 12 ? 'edges behind it' : `no edge behind it (${String(sample.unfiltered)})`}`,
        )
      }

      // Assert
      expect(readings).toEqual([
        'live window: blurred, edges behind it',
        'sample 1: blurred, edges behind it',
        'sample 2: blurred, edges behind it',
        'sample 3: blurred, edges behind it',
        'sample 4: blurred, edges behind it',
      ])
    },
  )
}
