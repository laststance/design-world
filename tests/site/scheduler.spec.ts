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
 * Scrolls the app screen to its end and names each heading and sentence of the key that the suggestion card covers.
 *
 * @param page - The page, with the card standing.
 * @returns The words the card lies over, each as the key writes it.
 */
async function wordsUnderTheCard(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const scroller = document.querySelector('main')
    const card = document.querySelector('[data-suggestion]')
    // A page with no scroller or no card is a mistake of the test
    if (scroller === null || card === null) {
      return ['no scroller or no card']
    }
    scroller.scrollTop = scroller.scrollHeight
    const cardBox = card.getBoundingClientRect()
    const words = [...document.querySelectorAll('li h3, li h3 + p')].filter(
      (element) => !card.contains(element),
    )
    return words
      .filter((element) => {
        const box = element.getBoundingClientRect()
        return (
          box.right > cardBox.left &&
          box.left < cardBox.right &&
          box.bottom > cardBox.top &&
          box.top < cardBox.bottom
        )
      })
      .map((element) => element.textContent.trim())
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
    const covered = await wordsUnderTheCard(page)

    // Assert
    expect(covered).toEqual([])
  })
}
