import { expect, test } from '@playwright/test'

import { openSpecimen } from './specimen-feedback.ts'

/**
 * The floating navbar's two specimens, where the reviews of 2026-12-11 found a keyboard reader and a Safari reader losing
 * the thing: ArrowDown in the open Product dropdown scrolled the page under the bar, which closes the dropdown (issue
 * #758), and in WebKit the Menu sheet of the pill bar drew no backdrop blur, so the page's headline stood sharp behind
 * its links (issue #817).
 */

// protects=a keyboard reader who opens the Product dropdown and reaches for ArrowDown lands on its first destination with the panel still open (#758); fails_when=ArrowDown scrolls the screen's page under the bar, which closes the panel, or leaves the focus on Product; no_claim=ArrowDown on the closed trigger, which is the page's
test(
  "ArrowDown in the floating navbar's open Product dropdown moves the focus to its first destination, keeps the panel open and scrolls nothing, at 1280 px",
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await openSpecimen(page, '/specimens/floating-navbar--inset-blurred-bar')
    const product = page.getByRole('button', { name: 'Product' })
    await product.focus()
    await page.keyboard.press('Enter')
    await expect(product).toHaveAttribute('aria-expanded', 'true')
    const scrollBefore = await product.evaluate(
      (element) => element.closest('main')?.scrollTop ?? -1,
    )

    // Act
    await page.keyboard.press('ArrowDown')

    // Assert
    await expect(
      page
        .getByRole('list', { name: 'Product pages' })
        .getByRole('link')
        .first(),
    ).toBeFocused()
    await expect(product).toHaveAttribute('aria-expanded', 'true')
    expect(
      await product.evaluate(
        (element) => element.closest('main')?.scrollTop ?? -1,
      ),
    ).toBe(scrollBefore)
  },
)

// protects=the pill bar's Menu sheet lies on a solid ground in every engine, so that no word of the page reads through its links where the browser draws no blur (WebKit and so Safari on every iPhone, #817); fails_when=the sheet's ground goes back to the bar's see-through 0.58, or to any ground the page's words read through; no_claim=the blur itself, which WebKit does not draw on a popover in the top layer
test("the pill bar's open Menu sheet stands on a solid ground, so that the page's headline does not read through its links, at 390 and 1280 px", async ({
  page,
}) => {
  // Arrange
  const grounds: string[] = []

  // Act
  // A phone's width and a laptop's
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 844 })
    await openSpecimen(page, '/specimens/floating-navbar--pill-over-page')
    await page.locator('button[popovertarget="fn-sheet-small"]').click()
    const sheet = page.locator('#fn-sheet-small')
    await expect(sheet).toBeVisible()
    grounds.push(
      await sheet.evaluate(
        (element) => getComputedStyle(element).backgroundColor,
      ),
    )
  }

  // Assert
  expect(grounds).toEqual(['rgb(22, 22, 22)', 'rgb(22, 22, 22)'])
})
