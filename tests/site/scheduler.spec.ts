import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/*
 * The scheduler's suggestion card stands fixed in the window's lower corner, over the page. The States key stands last
 * in the app screen's scroller, and at the scroller's end the card lay over the key's last state, "Arrow at the end of
 * the week", at every width, so that a reader could not read it while the card stood (#1087).
 */

/** The window's height, a phone's, where the card and the key's end meet in every window width. */
const WINDOW_HEIGHT = 844

/**
 * Opens the scheduler's specimen page and waits until its specimen has come.
 *
 * @param page - The page.
 */
async function openScheduler(page: Page): Promise<void> {
  await page.goto('/specimens/scheduler--week-grid-with-suggestion')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Scrolls the app screen to its end and reads the key's states against the suggestion card: the name of the last state,
 * so that a page with no key fails, and the name of each state whose whole item, its picture and its words, the card
 * lies over.
 *
 * @param page - The page, with the card standing.
 * @returns The last state's name and the names of the states the card covers.
 */
async function keyUnderTheCard(
  page: Page,
): Promise<{ lastState: string | undefined; covered: string[] }> {
  return page.evaluate(() => {
    const scroller = document.querySelector('main')
    const card = document.querySelector('[data-suggestion]')
    // A page with no scroller or no card is a mistake of the test
    if (scroller === null || card === null) {
      return { lastState: 'no scroller or no card', covered: [] }
    }
    scroller.scrollTop = scroller.scrollHeight
    const cardBox = card.getBoundingClientRect()
    const nameOf = (item: Element): string =>
      item.querySelector('h3')?.textContent.trim() ?? ''
    const states = [...document.querySelectorAll('li')].filter(
      (item) => item.querySelector('h3') !== null && !card.contains(item),
    )
    const covered = states.filter((item) => {
      const box = item.getBoundingClientRect()
      return (
        box.right > cardBox.left &&
        box.left < cardBox.right &&
        box.bottom > cardBox.top &&
        box.top < cardBox.bottom
      )
    })
    return {
      lastState: states.map(nameOf).at(-1),
      covered: covered.map(nameOf),
    }
  })
}

// The document of a phone's stage (310 px, where the card's words take more lines), a phone's stage, a phone, a tablet
// and a laptop
for (const width of [310, 342, 390, 768, 1280]) {
  test(`at ${String(width)} px the suggestion card lies over no state of the key when the page is scrolled to its end (#1087)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: WINDOW_HEIGHT })
    await openScheduler(page)
    await expect(page.locator('[data-suggestion="offered"]')).toBeVisible()

    // Act
    const { lastState, covered } = await keyUnderTheCard(page)

    // Assert
    expect(lastState).toBe('Arrow at the end of the week')
    expect(covered).toEqual([])
  })
}
