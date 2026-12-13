import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * Holds check 2 of the resize handle's entry on `resize-handle--states` (#945): a drag of the Rest box's grip as far as
 * the pointer goes leaves the box inside its card and the page no wider than its window, and the box stops at the
 * maximum its words name: the card's whole width, and 240 px tall. Before the fix the box and its card spilled out of a
 * 1280 px window in Chromium and WebKit, and Firefox dropped the box to its minimum.
 */

/** The specimen page. */
const SPECIMEN_PAGE = '/specimens/resize-handle--states'

/** The windows of the check: a laptop, a tablet and a phone. */
const WINDOWS = [
  { width: 1280, height: 800 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
] as const

/** How far the drag carries the grip, right and down, in CSS pixels, at most to the window's edge. */
const DRAG = { right: 600, down: 200 } as const

/**
 * Drags the Rest box's grip, its bottom right corner, by {@link DRAG} with a mouse, or as far as the window lets the
 * pointer go.
 *
 * @param page - The specimen page.
 */
async function dragTheGrip(page: Page): Promise<void> {
  const box = page.getByRole('textbox', { name: 'Message to the team' })
  await box.scrollIntoViewIfNeeded()
  const before = await box.boundingBox()
  // A box with no size on the screen is a mistake of the test, or a specimen that did not draw it
  if (before === null) {
    throw new Error('The Rest box has no box on the screen.')
  }
  const grip = {
    x: before.x + before.width - 3,
    y: before.y + before.height - 3,
  }
  await page.mouse.move(grip.x, grip.y)
  await page.mouse.down()
  // The pointer stops at the window's last pixel: past it, Playwright's Firefox makes any text box's resizer collapse the
  // box to 15 px, a bare text area too, while Chromium and WebKit go on growing it
  const viewport = page.viewportSize()
  await page.mouse.move(
    Math.min(grip.x + DRAG.right, (viewport?.width ?? 0) - 1),
    Math.min(grip.y + DRAG.down, (viewport?.height ?? 0) - 1),
    { steps: 12 },
  )
  await page.mouse.up()
}

// The same drag in each window of the check
for (const size of WINDOWS) {
  test(
    `at ${String(size.width)} px a drag of the Rest box's grip stops at the card's width and 240 px tall, and the page stays as wide as its window`,
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await page.setViewportSize(size)
      await page.goto(SPECIMEN_PAGE)
      await expect(page.locator('html')).toHaveAttribute(
        'data-specimen-ready',
        '',
      )

      // Act
      await dragTheGrip(page)
      const measured = await page.evaluate(() => {
        const box = document.querySelector<HTMLElement>('#rh-t')
        const card = box?.closest('section')
        // The box stands in its card on the page as written
        if (box === null || card === null || card === undefined) {
          return null
        }
        const cardStyle = getComputedStyle(card)
        const cardInner =
          card.getBoundingClientRect().right -
          parseFloat(cardStyle.paddingRight) -
          parseFloat(cardStyle.borderRightWidth)
        const boxRect = box.getBoundingClientRect()
        return {
          isInsideTheCard: boxRect.right <= cardInner + 0.5,
          isAsWideAsTheCard: Math.abs(boxRect.right - cardInner) <= 0.5,
          height: Math.round(boxRect.height),
          isCardInsideTheWindow:
            card.getBoundingClientRect().right <= window.innerWidth,
          isPageAsWideAsTheWindow:
            document.documentElement.scrollWidth <= window.innerWidth,
        }
      })

      // Assert
      expect(measured).toEqual({
        isInsideTheCard: true,
        isAsWideAsTheCard: true,
        height: 240,
        isCardInsideTheWindow: true,
        isPageAsWideAsTheWindow: true,
      })
    },
  )
}
