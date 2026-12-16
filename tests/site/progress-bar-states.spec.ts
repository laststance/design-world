import { expect, test } from '@playwright/test'
import type { Locator } from '@playwright/test'

import { openSpecimen } from './specimen-feedback.ts'

/**
 * The progress bar's cell "With label" says where its number stands (the design review of the pull request of #1038,
 * #1039, #1041 and #1045, #1057): its note said the number sat beside the bar, and "38%" stands at the end of the
 * label's line, over the bar's end.
 */

/** The specimen page of the progress bar's states. */
const PROGRESS_STATES = '/specimens/progress-bar--states'

/** An element's edges and size in the window, in px. */
interface Edges {
  readonly left: number
  readonly right: number
  readonly top: number
  readonly bottom: number
  readonly width: number
  readonly height: number
}

/**
 * Reads an element's edges and size in the window.
 *
 * @param locator - The element.
 * @returns Its edges, its width and its height.
 */
async function edgesOf(locator: Locator): Promise<Edges> {
  return locator.evaluate((element) => {
    const box = element.getBoundingClientRect()
    return {
      left: box.left,
      right: box.right,
      top: box.top,
      bottom: box.bottom,
      width: box.width,
      height: box.height,
    }
  })
}

// A phone's stage, a phone, a tablet and a laptop
for (const width of [342, 390, 768, 1280]) {
  test(`the progress bar's With label note says the number stands over the bar's end, where 38% is drawn, at ${String(width)}px (#1057)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 900 })
    await openSpecimen(page, PROGRESS_STATES)
    const cell = page
      .locator('section.cell')
      .filter({ has: page.getByRole('heading', { name: 'With label' }) })

    // Act
    const number = await edgesOf(cell.getByText('38%', { exact: true }))
    const bar = await edgesOf(cell.locator('progress'))

    // Assert
    await expect(
      cell.getByText(
        "The label says what is moving and how far. The number stands at the end of the label's line, over the bar's end.",
      ),
    ).toBeVisible()
    // The number stands above the bar, its foot at or over the bar's top
    expect(number.bottom).toBeLessThanOrEqual(bar.top)
    // Its right edge is the bar's right edge, within a pixel
    expect(Math.abs(number.right - bar.right)).toBeLessThanOrEqual(1)
  })
}
