import { expect, test } from '@playwright/test'
import type { Locator } from '@playwright/test'

import { openSpecimen } from './specimen-feedback.ts'

/**
 * The dismissible banner keeps its close cross at the end of its row, beside its message (the design review of the pull
 * request of #1038, #1039, #1041 and #1045, #1060): in the stage's 342px the cross wrapped under the message onto a row
 * of its own.
 */

/** The specimen page of the banner's states. */
const BANNER_STATES = '/specimens/banner--states'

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
    const strip = await edgesOf(banner)
    const message = await edgesOf(banner.getByText('Team folders are ready.'))
    const cross = await edgesOf(
      banner.getByRole('button', { name: 'Close the banner' }),
    )

    // Assert
    expect([cross.width, cross.height]).toEqual([44, 44])
    // The cross's middle stands within the message's lines, top to bottom: the same row
    const crossMiddle = (cross.top + cross.bottom) / 2
    expect(crossMiddle).toBeGreaterThanOrEqual(message.top)
    expect(crossMiddle).toBeLessThanOrEqual(message.bottom)
    // It stands right of the message, at the strip's end: its 44px target stops 4px short of the strip's edge
    expect(cross.left).toBeGreaterThanOrEqual(message.right)
    expect(strip.right - cross.right).toBe(4)
  })
}
