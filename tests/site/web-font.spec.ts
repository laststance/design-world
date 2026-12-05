import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/** The page of the Web font specimen, which the tests open on its own. */
const WEB_FONT_PAGE = '/specimens/web-font--states'

/**
 * Opens the page at a width and waits until its document is ready.
 *
 * @param page - The page.
 * @param width - The window's width.
 */
async function openWebFont(page: Page, width: number): Promise<void> {
  await page.setViewportSize({ width, height: 1400 })
  await page.goto(WEB_FONT_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

// One test for each width the specimen has to hold at, and each face the paragraph can be set in
for (const width of [390, 768, 1280]) {
  // Each face the paragraph can be set in
  for (const face of [
    'web font (serif stands in)',
    'fallback (sans stands in)',
  ]) {
    test(`at ${String(width)} px the paragraph of "Try it: swap the font" is shown whole, with no line cut, in the ${face}`, async ({
      page,
    }) => {
      // Arrange
      await openWebFont(page, width)
      await page.getByText(face).click()

      // Act
      const paragraph = await page.locator('p.wfp').evaluate((element) => {
        const words = document.createRange()
        words.selectNodeContents(element)
        const box = element.getBoundingClientRect()
        return {
          // What the paragraph's own box holds back from view
          overflowY: getComputedStyle(element).overflowY,
          hiddenPx: element.scrollHeight - element.clientHeight,
          // How far the last line of words stands below the bottom of the box
          lastLineBelowBoxPx: Math.max(
            0,
            words.getBoundingClientRect().bottom - box.bottom,
          ),
        }
      })

      // Assert
      expect(paragraph).toEqual({
        overflowY: 'visible',
        hiddenPx: 0,
        lastLineBelowBoxPx: 0,
      })
    })
  }
}
