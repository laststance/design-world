import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

/**
 * The advanced search's applied filters keep the height they had for a pointer's removal, so that the list closing up
 * over the removed chips' rooms moves nothing below it (`DESIGN.md`, "A press holds in every state of its specimen").
 * The rooms go when a mouse leaves the list and 1.5 seconds after a finger's last removal, and WebKit also lets them go
 * for a finger when the page scrolls under the point it last touched (a `pointerleave` of a mouse). The press sweep found
 * the form's next field 108px higher when the rooms went under its tap, in WebKit on Linux and on a Mac (#914).
 */

/** The page of the advanced search specimen. */
const SEARCH_PAGE = '/specimens/property-filter--form-and-query-line'

/** The field of the form that stands right under the applied filters on a phone and on a laptop. */
const FIELD_BELOW = 'All of these words'

/**
 * Opens the specimen on its example, with its seven chips, and waits until its island has run.
 *
 * @param page - The page.
 */
async function openSearch(page: Page): Promise<void> {
  await page.goto(SEARCH_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Reads where an element stands in the window. The read lays the page out first, and it needs no frame, which the held
 * clock of the finger's test would never draw.
 *
 * @param element - The element.
 * @returns Its top, in px from the window's top.
 */
async function topOf(element: Locator): Promise<number> {
  return element.evaluate((node) => node.getBoundingClientRect().top)
}

// A finger in a phone's window, in every project
test.describe('with a finger in a phone window', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  // protects=a finger that removes every applied filter, then taps the field under them as the list lets the chips' rooms go, finds the field where it stood (#914: 108px higher in WebKit); fails_when=the applied filters grow shorter when their rooms go; no_claim=Clear all, which lets the room go from above the list
  test("a finger that removes every applied filter finds the field below where it stood when the list lets the chips' rooms go", async ({
    page,
  }) => {
    // Arrange
    await page.clock.install()
    await openSearch(page)
    // The page's timers stand still from here, so that the rooms go when the test turns the clock and not before
    await page.clock.pauseAt(Date.now() + 1_000)
    const field = page.getByLabel(FIELD_BELOW, { exact: true })
    const removes = page.locator('[data-chip-remove]')
    await expect(removes).toHaveCount(7)
    // Each tap leaves its chip's room, so the next chip's Remove stands where it was
    for (let left = 7; left > 0; left -= 1) {
      await removes.first().tap()
      await expect(removes).toHaveCount(left - 1)
    }
    await expect(page.locator('[data-room]')).toHaveCount(7)
    await expect(field).toBeInViewport()
    const fieldBefore = await topOf(field)

    // Act
    await page.clock.runFor(1_600)

    // Assert
    await expect(page.locator('[data-room]')).toHaveCount(0)
    await expect(page.getByText('No filter is applied yet.')).toBeVisible()
    expect(Math.abs((await topOf(field)) - fieldBefore)).toBeLessThanOrEqual(1)
  })
})

// A mouse in a laptop's window
test.describe('with a mouse in a laptop window', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  // protects=a mouse that removes every applied filter and goes down to the field under them finds the field where it stood as the list lets the chips' rooms go on its leaving (#914); fails_when=the applied filters grow shorter when the pointer leaves them; no_claim=Clear all, which lets the room go from above the list
  test("a mouse that removes every applied filter and goes down to the field below finds it where it stood when the list lets the chips' rooms go", async ({
    page,
  }) => {
    // Arrange
    await openSearch(page)
    const field = page.getByLabel(FIELD_BELOW, { exact: true })
    const removes = page.locator('[data-chip-remove]')
    await expect(removes).toHaveCount(7)
    // Each click leaves its chip's room while the pointer stays over the list
    for (let left = 7; left > 0; left -= 1) {
      await removes.first().click()
      await expect(removes).toHaveCount(left - 1)
    }
    await expect(page.locator('[data-room]')).toHaveCount(7)
    await expect(field).toBeInViewport()
    const fieldBefore = await topOf(field)
    const box = await field.boundingBox()

    // Act
    await page.mouse.move(
      (box?.x ?? 0) + (box?.width ?? 0) / 2,
      (box?.y ?? 0) + (box?.height ?? 0) / 2,
      { steps: 8 },
    )

    // Assert
    await expect(page.locator('[data-room]')).toHaveCount(0)
    await expect(page.getByText('No filter is applied yet.')).toBeVisible()
    expect(Math.abs((await topOf(field)) - fieldBefore)).toBeLessThanOrEqual(1)
  })
})
