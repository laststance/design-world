import { expect, test } from '@playwright/test'

import { openSpecimen } from './specimen-feedback.ts'

/**
 * The progress bar's cell "With label" says where its number stands (the design review of the pull request of #1038,
 * #1039, #1041 and #1045, #1057): its note said the number sat beside the bar, and "38%" stands at the end of the
 * label's line, over the bar's end.
 */

/** The specimen page of the progress bar's states. */
const PROGRESS_STATES = '/specimens/progress-bar--states'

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
    const number = await cell.getByText('38%', { exact: true }).boundingBox()
    const bar = await cell.locator('progress').boundingBox()

    // Assert
    await expect(
      cell.getByText(
        "The label says what is moving and how far. The number stands at the end of the label's line, over the bar's end.",
      ),
    ).toBeVisible()
    // The number stands above the bar, its foot at or over the bar's top
    expect((number?.y ?? 0) + (number?.height ?? 0)).toBeLessThanOrEqual(
      bar?.y ?? 0,
    )
    // Its right edge is the bar's right edge, within a pixel
    expect(
      Math.abs(
        (number?.x ?? 0) +
          (number?.width ?? 0) -
          ((bar?.x ?? 0) + (bar?.width ?? 0)),
      ),
    ).toBeLessThanOrEqual(1)
  })
}
