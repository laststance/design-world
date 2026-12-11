import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * The pinned pay bar of the Choice cards' billing period bar stays off the key of states under the sheet (issue #668,
 * finding `pr608-vl-104`). The sheet shrank to the window's height in the column round it, so its lists and its bar ran
 * on over the key: at 390px the bar stood over the States heading, its sentence and the first state at every scroll, and at
 * 1280px over the first row of samples, in three engines and in the entry page's stage.
 */

/** The windows a reader gives the page: the stage's phone window (drawn as the stage frames it), a phone, a tablet and a laptop. */
const WINDOWS = [
  { width: 342, height: 576, query: '?framed' },
  { width: 390, height: 844, query: '' },
  { width: 768, height: 1024, query: '' },
  { width: 1280, height: 720, query: '' },
] as const

/** How far each step of the read scrolls the screen: shorter than any line of the key, so that no overlap falls between two steps. */
const SCROLL_STEP_PX = 16

/**
 * Opens the specimen and waits until it runs.
 *
 * @param page - The browser's page.
 * @param query - The address's query: `?framed` for the stage's look, or nothing.
 */
async function openBillingBar(page: Page, query: string): Promise<void> {
  await page.goto(`/specimens/choice-cards--billing-period-bar${query}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await page.evaluate(async () => document.fonts.ready)
}

/**
 * Scrolls the screen from its top to its end in steps and names, at each step, every part of the key of states that the
 * pay bar lies over.
 *
 * It runs in the browser's page, and so it uses nothing outside itself.
 *
 * @param stepPx - How far each step scrolls.
 * @returns One line for each part of the key under the bar, with the scroll it was read at; none when the bar is clear.
 */
function partsOfTheKeyUnderTheBar(stepPx: number): string[] {
  const bar = document.querySelector('.sticky')
  const key = document.querySelector(
    'section[aria-labelledby="states-heading"]',
  )
  const scroller = bar?.closest('main')
  // A page that has lost its bar, its key or its screen has nothing to read
  if (!bar || !key || !scroller) {
    return ['the bar, the key or the screen is missing']
  }
  const parts = [...key.querySelectorAll('h2, :scope > p, li')]
  const found: string[] = []
  // A screen that does not scroll would read the key at one place only
  if (scroller.scrollHeight <= scroller.clientHeight) {
    return ['the screen does not scroll']
  }
  // Each scroll from the top to the end of the screen
  for (let top = 0; top <= scroller.scrollHeight; top += stepPx) {
    scroller.scrollTop = top
    const barBox = bar.getBoundingClientRect()
    // Each part of the key at this scroll
    for (const [index, part] of parts.entries()) {
      const partBox = part.getBoundingClientRect()
      const across =
        Math.min(barBox.right, partBox.right) -
        Math.max(barBox.left, partBox.left)
      const down =
        Math.min(barBox.bottom, partBox.bottom) -
        Math.max(barBox.top, partBox.top)
      // A part that the bar covers in both directions lies under it
      if (across > 0.5 && down > 0.5) {
        found.push(
          `${part.tagName.toLowerCase()} ${String(index)} at a scroll of ${String(scroller.scrollTop)}px`,
        )
      }
    }
  }
  return found
}

// Each window in turn, a test of its own so that the one that fails names itself
for (const { width, height, query } of WINDOWS) {
  test(`the billing period bar never lies over the States key at any scroll, at ${String(width)}px`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height })
    await openBillingBar(page, query)

    // Act
    const underTheBar = await page.evaluate(
      partsOfTheKeyUnderTheBar,
      SCROLL_STEP_PX,
    )

    // Assert
    expect(underTheBar).toEqual([])
  })
}

test('the pay bar stays pinned at the foot of a phone screen while the lists above it scroll', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 844 })
  await openBillingBar(page, '')
  const bar = page.locator('.sticky')
  await expect(bar).toBeVisible()

  // Act
  const footAtTheTop = await bar.evaluate(
    (element) => element.getBoundingClientRect().bottom,
  )
  const scrolledBy = await page.locator('main').evaluate((screen) => {
    screen.scrollTop = 120
    return screen.scrollTop
  })
  const footScrolled = await bar.evaluate(
    (element) => element.getBoundingClientRect().bottom,
  )

  // Assert
  expect([footAtTheTop, scrolledBy, footScrolled]).toEqual([844, 120, 844])
})
