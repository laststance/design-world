import { expect, test } from '@playwright/test'

import { openSpecimen } from './specimen-feedback.ts'

/**
 * The dismissible banner keeps its close cross at the end of its row, beside its message (the design review of the pull
 * request of #1038, #1039, #1041 and #1045, #1060): in the stage's 342px the cross wrapped under the message onto a row
 * of its own.
 */

/** The specimen page of the banner's states. */
const BANNER_STATES = '/specimens/banner--states'

// A phone's stage, a phone, a tablet and a laptop
for (const width of [342, 390, 768, 1280]) {
  test(`the dismissible banner's close cross stands at the end of its message's row, a 44px target, at ${String(width)}px (#1060)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 900 })
    await openSpecimen(page, BANNER_STATES)
    const banner = page.locator('section.bn').filter({
      has: page.getByRole('button', { name: 'Close the banner' }),
    })

    // Act
    const strip = await banner.boundingBox()
    const message = await banner
      .getByText('Team folders are ready.')
      .boundingBox()
    const cross = await banner
      .getByRole('button', { name: 'Close the banner' })
      .boundingBox()

    // Assert
    expect(cross?.width).toBe(44)
    expect(cross?.height).toBe(44)
    // The cross's middle stands within the message's lines, top to bottom: the same row
    const crossMiddle = (cross?.y ?? 0) + (cross?.height ?? 0) / 2
    expect(crossMiddle).toBeGreaterThanOrEqual(message?.y ?? 0)
    expect(crossMiddle).toBeLessThanOrEqual(
      (message?.y ?? 0) + (message?.height ?? 0),
    )
    // It stands right of the message, at the strip's end: its 44px target stops 4px short of the strip's edge
    expect(cross?.x ?? 0).toBeGreaterThanOrEqual(
      (message?.x ?? 0) + (message?.width ?? 0),
    )
    expect(
      (strip?.x ?? 0) +
        (strip?.width ?? 0) -
        ((cross?.x ?? 0) + (cross?.width ?? 0)),
    ).toBe(4)
  })
}
