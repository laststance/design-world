import { readFileSync } from 'node:fs'

import { expect, test } from '@playwright/test'

import {
  BOXED_ELEMENTS,
  fingerprintOf,
  LOOK_PROPERTIES,
  readLook,
  STILL_BROWSER_ARGS,
} from '../../lib/still-styles.ts'

import { recordedVariants, stillRecordings } from './recorded-variants.ts'

/**
 * The share of a still's pixels that may differ from the specimen: the edges of letters, which the machine that
 * compares draws a little differently from the machine that recorded (both without LCD text, as
 * {@link STILL_BROWSER_ARGS} says; the still that differs most, the narrow one of sans-serif-typeface, differs by
 * 2.14%). What such a tolerance hides shows in the look, compared
 * exactly, where it is a computed style, size or place the look reads from an element (a corner, a border, an icon's
 * fill, a panel's size or place), never from a pseudo-element; a difference outside those is not seen.
 */
const LETTER_EDGES_SHARE = 0.035

/** The fingerprints of the stills' looks, by the stills' paths, as `pnpm specimens:record` wrote them. */
const LOOKS: unknown = JSON.parse(
  readFileSync(new URL('still-looks.json', import.meta.url), 'utf8'),
)

/** Every still of every variant that has a file. */
const STILLS = recordedVariants().flatMap(stillRecordings)

// Letters drawn in grey, without the coloured edges an LCD setting adds, as the recording takes them
test.use({
  launchOptions: { args: [...STILL_BROWSER_ARGS] },
})

test('there are stills to compare', () => {
  // Arrange
  const stills = STILLS

  // Act
  const count = stills.length

  // Assert
  expect(count).toBeGreaterThan(0)
})

// One test per still, named after its file, so that a failure says which one to look at and record again
for (const still of STILLS) {
  test(`the still ${still.path}.png pictures its specimen as it is now (else run pnpm specimens:record and look at it)`, async ({
    baseURL,
    browser,
  }) => {
    // Arrange
    // The page is opened as the recording opens it: a laptop's window with a mouse for a variant's own still, a phone
    // with a touch screen for the still of a phone's stage (its controls have a finger's 44px there)
    const context = await browser.newContext({
      ...still.context,
      baseURL,
      reducedMotion: 'reduce',
    })
    const page = await context.newPage()

    try {
      // Act
      await page.goto(still.address)
      await expect(page.locator('html')).toHaveAttribute(
        'data-specimen-ready',
        '',
      )
      // The stage frames the specimen inert, so nothing in it has focus: neither does the still
      await page.evaluate(() => {
        // An element that holds focus lets it go, as nothing does in the stage's frame
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur()
        }
      })

      const look = fingerprintOf(
        await page.evaluate(readLook, {
          properties: LOOK_PROPERTIES,
          boxed: BOXED_ELEMENTS,
        }),
      )

      // Assert
      // The styles, sizes and places exactly, on every machine; the picture with the tolerance that letters need
      expect(LOOKS).toHaveProperty([`${still.path}.png`], look)
      await expect(page).toHaveScreenshot(
        `${still.path.replace('variants/', '')}.png`.split('/'),
        { maxDiffPixelRatio: LETTER_EDGES_SHARE, threshold: 0.05 },
      )
    } finally {
      await context.close()
    }
  })
}
