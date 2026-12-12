import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'

/** The page of the top shelf specimen, whose first card is a television that a reader moves the focus along. */
const TOP_SHELF_PAGE = '/specimens/top-shelf--home-screen-band'

/** What each app of the row supplies to the band, in the order of the row. */
const BAND_OF_EACH_APP = [
  { app: 'Films', band: 'New this week Play' },
  { app: 'Music', band: 'Fresh mixes Listen' },
  { app: 'Cook', band: 'No content supplied' },
  { app: 'Sport', band: 'Match day' },
  { app: 'Kids', band: 'Continue Part 1 Part 2 Part 3' },
] as const

/**
 * Opens the top shelf specimen and waits until it has run. Motion is reduced, so that a band that comes shows at once
 * and no read stands in the middle of a cross-fade.
 *
 * @param page - The page.
 * @param width - The window's width in CSS px.
 */
async function openSpecimen(page: Page, width: number): Promise<void> {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const current = page.viewportSize()
  // Skip resizing when the context already holds the requested window: Firefox hangs on setViewportSize under isMobile
  if (current?.width !== width || current.height !== 900) {
    await page.setViewportSize({ width, height: 900 })
  }
  await page.goto(TOP_SHELF_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Reads the words of the band that the television shows.
 *
 * @param page - The page with the specimen open.
 * @returns The words of each band that is visible: one, the focused app's.
 */
async function shownBands(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll('.live .bands > .shelf')]
      .filter((band) => getComputedStyle(band).visibility === 'visible')
      .map((band) => band.textContent.trim().replace(/\s+/gu, ' ')),
  )
}

// Each window gets its tests: the stage's phone window, a phone, a tablet and a laptop
for (const width of [342, 390, 768, 1280]) {
  test.describe(`at ${String(width)} px`, () => {
    // protects=the band changes with the focused app by a press; fails_when=a press on an app leaves the band as it was, or shows two bands at once
    test('a press on each app of the row brings the whole band that app supplies', async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, width)
      const shown: string[][] = []

      // Act
      for (const { app } of BAND_OF_EACH_APP) {
        await page.locator('.live label.app', { hasText: app }).click()
        shown.push(await shownBands(page))
      }

      // Assert
      expect(shown).toEqual(BAND_OF_EACH_APP.map(({ band }) => [band]))
    })

    // protects=a reader with a keyboard moves the focus along the row and the band follows; fails_when=the row is no Tab stop, or an arrow key moves the ring and leaves the band
    test('Tab reaches the row once and the arrow keys move the focus and the band along it', async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, width)
      const stops = await page.evaluate(
        () =>
          [
            ...document.querySelectorAll(
              'input, button, a[href], select, textarea, summary, [tabindex]',
            ),
          ].filter((element) => element.closest('[inert]') === null).length,
      )
      await page.locator('.live input[value="films"]').focus()

      // Act
      await page.keyboard.press('ArrowRight')
      const afterOne = await shownBands(page)
      await page.keyboard.press('ArrowRight')
      const afterTwo = await shownBands(page)
      await page.keyboard.press('ArrowLeft')
      const afterBack = await shownBands(page)

      // Assert
      // The specimen's five and the link to its entry that ends the page opened on its own (#492)
      expect(stops).toBe(6)
      expect(afterOne).toEqual(['Fresh mixes Listen'])
      expect(afterTwo).toEqual(['No content supplied'])
      expect(afterBack).toEqual(['Fresh mixes Listen'])
    })

    // protects=a finger lands on a tile of the row; fails_when=a tile is under 44px each way, where the five tiles stand in 258px
    test('each app of the row is a target of 44px each way', async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, width)

      // Act
      const sizes = await page
        .locator('.live label.app')
        .evaluateAll((labels) =>
          labels.map((label) => {
            const box = label.getBoundingClientRect()
            return {
              wideEnough: box.width >= 44,
              tallEnough: box.height >= 44,
            }
          }),
        )

      // Assert
      expect(sizes).toEqual(
        BAND_OF_EACH_APP.map(() => ({ wideEnough: true, tallEnough: true })),
      )
    })
  })
}

test.describe('on a phone with a touch screen', () => {
  test.use({
    viewport: { width: 390, height: 900 },
    hasTouch: true,
    isMobile: true,
  })

  // protects=a tap moves the focus as a press does; fails_when=a tap on an app leaves the band as it was
  test('a tap on an app brings its band', async ({ page }) => {
    // Arrange
    await openSpecimen(page, 390)

    // Act
    await page.locator('.live label.app', { hasText: 'Sport' }).tap()

    // Assert
    expect(await shownBands(page)).toEqual(['Match day'])
  })
})

test('axe finds nothing on the page for any app that holds the focus', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 1280)
  const found: string[] = []

  // Act
  for (const { app } of BAND_OF_EACH_APP) {
    await page.locator('.live label.app', { hasText: app }).click()
    const results = await axeResultsOf(page)
    found.push(...results.violations.map(({ id }) => `${app}: ${id}`))
  }

  // Assert
  expect(found).toEqual([])
})
