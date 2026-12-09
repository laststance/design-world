import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/** The specimen page for Flexbox layout states and playground. */
const FLEXBOX_PAGE = '/specimens/flexbox-layout--states'

/**
 * Opens the Flexbox layout specimen at a given viewport width and waits until it is ready.
 *
 * @param page - The Playwright page.
 * @param width - The viewport width in CSS pixels.
 */
async function openFlexbox(page: Page, width: number): Promise<void> {
  await page.setViewportSize({ width, height: 1200 })
  await page.goto(FLEXBOX_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

// Measure across phone, tablet and laptop widths so Column never spills over the status line
for (const width of [390, 768, 1280]) {
  test(`at ${String(width)} px Direction Column keeps all four items inside the amber container and Center and Space-between move them vertically`, async ({
    page,
  }) => {
    // Arrange
    await openFlexbox(page, width)
    await page.getByLabel('Column').click()

    /** Reads the container bounds and the top/bottom of each playground item. */
    const readBoxes = async (): Promise<{
      containerTop: number
      containerBottom: number
      noteTop: number
      tops: number[]
      bottoms: number[]
    }> =>
      page.evaluate(() => {
        const container = document.querySelector('.sp .fxl')
        const items = Array.from(document.querySelectorAll('.sp .fxl .fi'))
        // A missing playground container or wrong item count is a fault of the page
        if (container === null || items.length !== 4) {
          throw new Error(
            'The flexbox playground is missing its expected parts.',
          )
        }
        const note = container.nextElementSibling
        // The status sentence sits directly under the playground container
        if (note === null) {
          throw new Error('The flexbox playground is missing its status line.')
        }
        const box = container.getBoundingClientRect()
        return {
          containerTop: box.top,
          containerBottom: box.bottom,
          noteTop: note.getBoundingClientRect().top,
          tops: items.map((item) => item.getBoundingClientRect().top),
          bottoms: items.map((item) => item.getBoundingClientRect().bottom),
        }
      })

    // Act
    const start = await readBoxes()
    await page.getByLabel('Center').click()
    const center = await readBoxes()
    await page.getByLabel('Space-between').click()
    const between = await readBoxes()

    // Assert
    // All four items stay strictly inside the amber container in every justification mode
    for (const mode of [start, center, between]) {
      expect(mode.tops[0]).toBeGreaterThanOrEqual(mode.containerTop + 8)
      expect(mode.bottoms[3]).toBeLessThanOrEqual(mode.containerBottom - 8)
      expect(mode.bottoms[3]).toBeLessThan(mode.noteTop)
    }
    // Center shifts A down from Start, and Space-between spreads D down toward the bottom border (measured relative to the container so scrolling when clicking a radio does not shift the baseline)
    expect((center.tops[0] ?? 0) - center.containerTop).toBeGreaterThan(
      (start.tops[0] ?? 0) - start.containerTop + 15,
    )
    expect((between.bottoms[3] ?? 0) - between.containerTop).toBeGreaterThan(
      (start.bottoms[3] ?? 0) - start.containerTop + 30,
    )
  })
}
