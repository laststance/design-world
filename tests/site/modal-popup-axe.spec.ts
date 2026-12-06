import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'

/**
 * A modal Base UI popup has focus guards that are `aria-hidden` and focusable by design. Axe excuses them while a modal is
 * open, and tells that a modal is open by reading five points of the window (an eighth in from each corner, and the
 * middle): the popup's backdrop must lie under all five. Base UI cuts a hole in the backdrop where the trigger is, so a
 * trigger that covers one of the five points makes axe report `aria-hidden-focus` (serious) on the guards. The production
 * QA found it on the palette menu of the donut chart at 390px (a phone's trigger is 44px tall and stood at the first
 * point), and `found-search.spec.ts` on the iPhone and the iPad.
 */

/** The page whose menu was open on arrival and whose trigger stood at the first of the five points: it arrives shut now (`?state=open` asks for the open menu). */
const DONUT_PAGE = '/specimens/donut-chart--palette-menu-with-ramps'

/** The windows a page is read in: the stage's phone, a phone, a tablet and a laptop. */
const WINDOWS = [
  { width: 342, height: 844 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 720 },
] as const

/**
 * Opens the donut page and waits until its specimen runs.
 *
 * @param page - The browser's page.
 * @param query - The address's query: `?state=closed` for the page with its menu shut.
 */
async function openDonut(page: Page, query: string): Promise<void> {
  await page.goto(`${DONUT_PAGE}${query}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Asks axe about the page as it stands and gives the ids of what it found.
 *
 * @param page - The page.
 * @returns The ids of the violations, none when the page is clean.
 */
async function violationsOf(page: Page): Promise<string[]> {
  const results = await axeResultsOf(page)
  return results.violations.map((violation) => violation.id)
}

// Each window in turn, in every project: a mouse in the desktop engines, a finger in the iPhone and the iPad
for (const size of WINDOWS) {
  test(`the palette menu of the donut chart has no accessibility violation with its menu open from the address (?state=open), and after the palette button is pressed, at ${String(size.width)}px`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize(size)
    await openDonut(page, '?state=open')

    // Act
    const onArrival = await violationsOf(page)
    await openDonut(page, '?state=closed')
    await page.getByRole('button', { name: /^Palette:/u }).click()
    await expect(page.getByRole('menu')).toBeVisible()
    const withMenuOpen = await violationsOf(page)

    // Assert
    expect(onArrival).toEqual([])
    expect(withMenuOpen).toEqual([])
  })
}

test(
  'the palette menu of the donut chart has no accessibility violation on a phone with a touch screen, as the production QA opens it, with the menu open from the address and after a tap on the palette button',
  { tag: '@chromium' },
  async ({ browser }) => {
    // Arrange
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 3,
    })
    const page = await context.newPage()
    await openDonut(page, '?state=open')

    // Act
    const onArrival = await violationsOf(page)
    await openDonut(page, '?state=closed')
    await page.getByRole('button', { name: /^Palette:/u }).tap()
    await expect(page.getByRole('menu')).toBeVisible()
    const withMenuOpen = await violationsOf(page)
    await context.close()

    // Assert
    expect(onArrival).toEqual([])
    expect(withMenuOpen).toEqual([])
  },
)
