import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { openSpecimen } from './specimen-feedback.ts'

/**
 * The five settings specimens' Saving and Error cells (#1093, #1138, #1139). The Saving row keeps its switch beside
 * its words at narrow widths (342 and 700 px as well as 390, 768 and 1280 px) by placing `Saving…` inside `.txt`;
 * and the Error frame is an `inert` picture whose note says this page saves nothing, so neither `Try again` nor the
 * `Open at login` switch takes focus or changes state (DESIGN.md, "A frame that pictures a state is a picture whole,
 * or its controls act").
 */

/** Every settings variant, by the part of its id after `settings--`. */
const VARIANTS = [
  'disclosure',
  'list-and-detail',
  'section-menu',
  'sticky-headings',
  'tabs',
] as const

/** Every width the Saving row is measured at: phone stage, phone, narrow two-column, tablet and laptop. */
const SAVING_WIDTHS = [342, 390, 700, 768, 1280] as const

/** The note every settings Error cell carries to mark its frame as a picture. */
const ERROR_PICTURE_NOTE =
  'A picture: a change that did not stick says so next to the setting and offers one way to try again. This page saves nothing.'

/**
 * Locates a state cell by its exact heading text.
 *
 * @param page - The specimen page.
 * @param heading - The state heading (`Saving` or `Error`).
 * @returns The matching `section.cell` locator.
 */
function stateCell(page: Page, heading: string): Locator {
  return page.locator('section.cell').filter({
    has: page.getByRole('heading', { name: heading, exact: true }),
  })
}

/**
 * Reads the horizontal and vertical geometry of `.txt` and `.swt` plus `Saving…` visibility at one viewport width.
 *
 * @param page - The specimen page.
 * @param width - The viewport width in CSS pixels.
 * @returns Whether the switch stands beside `.txt` and `Saving…` is visible at that width.
 */
async function readSavingRowAtWidth(
  page: Page,
  width: number,
): Promise<{
  readonly width: number
  readonly besideWords: boolean
  readonly aboveBottom: boolean
  readonly savingVisible: boolean
}> {
  await page.setViewportSize({ width, height: 900 })
  const cell = stateCell(page, 'Saving')
  const row = cell.locator('label.row')
  const place = await row.evaluate((element) => {
    const words = element.querySelector('.txt')?.getBoundingClientRect()
    const toggle = element.querySelector('.swt')?.getBoundingClientRect()
    return {
      wordsRight: words?.right ?? Number.NaN,
      wordsBottom: words?.bottom ?? Number.NaN,
      switchLeft: toggle?.left ?? Number.NaN,
      switchTop: toggle?.top ?? Number.NaN,
    }
  })
  return {
    width,
    besideWords: place.switchLeft >= place.wordsRight,
    aboveBottom: place.switchTop < place.wordsBottom,
    savingVisible: await cell.getByText('Saving…').isVisible(),
  }
}

/**
 * Finds the viewport centre of a locator after scrolling it into view.
 *
 * @param target - The locator to measure.
 * @returns The x and y coordinates of the locator's centre.
 * @throws When the locator has no rendered box.
 */
async function centerPointOf(
  target: Locator,
): Promise<{ readonly x: number; readonly y: number }> {
  await target.scrollIntoViewIfNeeded()
  const box = await target.boundingBox()
  // A missing bounding box means the element is not rendered on screen
  if (box === null) {
    throw new Error('Target element has no bounding box.')
  }
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

test.describe('the Saving row keeps its switch beside its words across all five settings specimens (#1139)', () => {
  // Each settings variant is measured across all five widths
  for (const variant of VARIANTS) {
    test(`settings--${variant} keeps the Saving switch beside its words at 342, 390, 700, 768 and 1280 px`, async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, `/specimens/settings--${variant}`)
      const savingCell = stateCell(page, 'Saving')
      const results = []

      // Act
      // Step through each width on the open specimen
      for (const width of SAVING_WIDTHS) {
        results.push(await readSavingRowAtWidth(page, width))
      }

      // Assert
      expect(results).toEqual([
        {
          width: 342,
          besideWords: true,
          aboveBottom: true,
          savingVisible: true,
        },
        {
          width: 390,
          besideWords: true,
          aboveBottom: true,
          savingVisible: true,
        },
        {
          width: 700,
          besideWords: true,
          aboveBottom: true,
          savingVisible: true,
        },
        {
          width: 768,
          besideWords: true,
          aboveBottom: true,
          savingVisible: true,
        },
        {
          width: 1280,
          besideWords: true,
          aboveBottom: true,
          savingVisible: true,
        },
      ])
      await expect(savingCell.getByText('Saving…')).toBeVisible()
    })
  }
})

test.describe('the Error frame is an inert picture across all five settings specimens on desktop (#1138)', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
  })

  // Each settings variant must hold its Error frame inert against focus, click and keys
  for (const variant of VARIANTS) {
    test(`settings--${variant} Error frame is inert so Try again and Open at login ignore focus, click, Enter and Space`, async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, `/specimens/settings--${variant}`)
      const cell = stateCell(page, 'Error')
      const frame = cell.locator('div.win[aria-label="Error"]')
      const tryAgain = frame.locator('button', { hasText: 'Try again' })
      const toggle = frame.locator('input.swt[role="switch"]')
      const beforeHtml = await frame.innerHTML()

      // Act
      await tryAgain.focus()
      const tryAgainFocused = await tryAgain.evaluate(
        (el) => el === document.activeElement,
      )
      const tryAgainPoint = await centerPointOf(tryAgain)
      await page.mouse.click(tryAgainPoint.x, tryAgainPoint.y)
      await page.keyboard.press('Enter')
      await page.keyboard.press('Space')

      await toggle.focus()
      const toggleFocused = await toggle.evaluate(
        (el) => el === document.activeElement,
      )
      const togglePoint = await centerPointOf(toggle)
      await page.mouse.click(togglePoint.x, togglePoint.y)
      await page.keyboard.press('Space')
      const note = (await cell.locator('.note').innerText())
        .replace(/\s+/gu, ' ')
        .trim()

      // Assert
      await expect(frame).toHaveAttribute('inert', '')
      expect(tryAgainFocused).toBe(false)
      expect(toggleFocused).toBe(false)
      await expect(toggle).not.toBeChecked()
      expect(await frame.innerHTML()).toBe(beforeHtml)
      await expect(
        frame.getByText('Could not save. The change was not kept.'),
      ).toBeVisible()
      expect(note).toBe(ERROR_PICTURE_NOTE)
    })
  }
})

test.describe('the Error frame ignores touch taps on a phone across all five settings specimens (#1138)', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

  // Each settings variant must hold its Error frame inert against touch taps at 390 px
  for (const variant of VARIANTS) {
    test(`settings--${variant} Error frame ignores taps on Try again and Open at login at 390 px`, async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, `/specimens/settings--${variant}`)
      const frame = stateCell(page, 'Error').locator(
        'div.win[aria-label="Error"]',
      )
      const tryAgain = frame.locator('button', { hasText: 'Try again' })
      const toggle = frame.locator('input.swt[role="switch"]')

      // Act
      const tryAgainPoint = await centerPointOf(tryAgain)
      await page.touchscreen.tap(tryAgainPoint.x, tryAgainPoint.y)
      const togglePoint = await centerPointOf(toggle)
      await page.touchscreen.tap(togglePoint.x, togglePoint.y)
      const frameContainsFocus = await frame.evaluate((el) =>
        el.contains(document.activeElement),
      )

      // Assert
      await expect(frame).toHaveAttribute('inert', '')
      expect(frameContainsFocus).toBe(false)
      await expect(toggle).not.toBeChecked()
      await expect(
        frame.getByText('Could not save. The change was not kept.'),
      ).toBeVisible()
    })
  }
})
