import { readFileSync } from 'node:fs'

import { expect, test } from '@playwright/test'

import {
  fingerprintOf,
  LOOK_PROPERTIES,
  readLook,
} from '../../lib/still-styles.ts'

/** Every committed still: the specimen it pictures, the window it was taken at, and its file under `variants/`. */
const STILLS = [
  {
    variant: 'drawer--overlay',
    window: { width: 1024, height: 576 },
    file: ['drawer', 'drawer--overlay.png'],
  },
  {
    variant: 'drawer--overlay',
    window: { width: 342, height: 576 },
    file: ['drawer', 'drawer--overlay.narrow.png'],
  },
  {
    variant: 'drawer--push',
    window: { width: 1024, height: 576 },
    file: ['drawer', 'drawer--push.png'],
  },
  {
    variant: 'drawer--push',
    window: { width: 342, height: 576 },
    file: ['drawer', 'drawer--push.narrow.png'],
  },
  {
    variant: 'drawer--inline',
    window: { width: 1024, height: 576 },
    file: ['drawer', 'drawer--inline.png'],
  },
  {
    variant: 'drawer--inline',
    window: { width: 342, height: 576 },
    file: ['drawer', 'drawer--inline.narrow.png'],
  },
  {
    variant: 'modal--confirm',
    window: { width: 1024, height: 576 },
    file: ['modal', 'modal--confirm.png'],
  },
  {
    variant: 'modal--confirm',
    window: { width: 342, height: 576 },
    file: ['modal', 'modal--confirm.narrow.png'],
  },
]

/**
 * The share of a still's pixels that may differ from the specimen: the edges of letters, which another operating
 * system draws a little differently (the stills are taken on macOS, CI runs on Linux, where the still with the most
 * text to its size, Inline's narrow one, differs by 3.04%). What such a tolerance hides (a corner, a border, an icon's
 * shape) shows in the look, which is compared exactly.
 */
const LETTER_EDGES_SHARE = 0.035

/** The fingerprints of the stills' looks, by the stills' paths, as `pnpm specimens:record` wrote them. */
const LOOKS: unknown = JSON.parse(
  readFileSync(new URL('still-looks.json', import.meta.url), 'utf8'),
)

test.use({ reducedMotion: 'reduce' })

// One test per still, named after its file, so that a failure says which one to look at and record again
for (const still of STILLS) {
  test(`the still ${still.file.join('/')} pictures its specimen as it is now (else run pnpm specimens:record and look at it)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize(still.window)

    // Act
    await page.goto(`/specimens/${still.variant}?state=open`)
    await expect(page.locator('html')).toHaveAttribute(
      'data-specimen-ready',
      '',
    )
    // The stage frames the specimen inert, so nothing in it has focus: neither does the still
    await page.evaluate(() => {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur()
      }
    })

    const look = fingerprintOf(await page.evaluate(readLook, LOOK_PROPERTIES))

    // Assert
    // The styles exactly, on every machine; the picture with the tolerance that letters need
    expect(LOOKS).toHaveProperty([`variants/${still.file.join('/')}`], look)
    await expect(page).toHaveScreenshot(still.file, {
      maxDiffPixelRatio: LETTER_EDGES_SHARE,
      threshold: 0.05,
    })
  })
}
