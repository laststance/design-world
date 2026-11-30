import { expect, test } from '@playwright/test'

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
 * system draws a little differently (the stills are taken on macOS, CI runs on Linux). A flat surface is drawn alike
 * everywhere, so a changed shade, size or place still shows.
 */
const LETTER_EDGES_SHARE = 0.03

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

    // Assert
    await expect(page).toHaveScreenshot(still.file, {
      maxDiffPixelRatio: LETTER_EDGES_SHARE,
      threshold: 0.05,
    })
  })
}
