import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

/**
 * Holds check 2 of the resize handle's entry on `resize-handle--states` (#945): the Rest box's grip answers a drag as the
 * browser's own text box does, and pulled as far as the window lets, the box stops at the maximum its words name (the
 * card's whole width, and 240 px tall), inside its card, the page no wider than its window. Before the fix the box and
 * its card spilled out of a 1280 px window in Chromium and WebKit, and Firefox dropped the box to its minimum.
 *
 * The two halves are two tests because a browser may draw no grip at all: WebKit on Linux, where CI runs it, grows no
 * text box under a drag of its corner, its own bare `<textarea>` neither, and draws no grip there (#1003, measured from 1
 * to 24 px in from the corner), while WebKit on a Mac grows both as Safari does. So the drag is held to what the same
 * drag does to the browser's own text box, and the maximum to the size a drag writes: a drag of the grip writes the box's
 * `width` and `height` into its `style`, in pixels, in Chromium, Firefox and WebKit alike.
 */

/** The specimen page. */
const SPECIMEN_PAGE = '/specimens/resize-handle--states'

/** The windows of the check: a laptop, a tablet and a phone. */
const WINDOWS = [
  { width: 1280, height: 800 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
] as const

/** How far the drag carries the grip, right and down, in CSS pixels: inside the window and under the box's 240 px. */
const DRAG = { right: 40, down: 40 } as const

/** The browser's own text box, with nothing of the site's: the measure of what a drag of a grip does in this browser. */
const BROWSERS_OWN_TEXT_BOX =
  '<!doctype html><html lang="en"><body><textarea aria-label="Note" rows="3" cols="30">A line of words.</textarea></body></html>'

/**
 * Drags a text box's grip, its bottom right corner, by {@link DRAG} with a mouse, from the middle of the window so that
 * the pointer stays in it, and says how many pixels taller the drag made the box.
 *
 * @param page - The page that holds the box.
 * @param box - The text box.
 * @returns How much taller the box stands after the drag, in whole CSS pixels.
 * @throws When the box has no box on the screen.
 */
async function growthUnderADragOfTheGrip(
  page: Page,
  box: Locator,
): Promise<number> {
  await box.evaluate((element) => {
    element.scrollIntoView({ block: 'center' })
  })
  const before = await box.boundingBox()
  // A box with no size on the screen is a mistake of the test, or a page that did not draw it
  if (before === null) {
    throw new Error('The text box has no box on the screen.')
  }
  const grip = {
    x: before.x + before.width - 3,
    y: before.y + before.height - 3,
  }
  await page.mouse.move(grip.x, grip.y)
  await page.mouse.down()
  await page.mouse.move(grip.x + DRAG.right, grip.y + DRAG.down, {
    steps: 12,
  })
  await page.mouse.up()
  const after = await box.boundingBox()
  return Math.round((after?.height ?? 0) - before.height)
}

/**
 * Reads where the Rest box and its card stand against the card, the window and the page. It runs in the page, so it
 * uses nothing outside itself.
 *
 * @returns Whether the box stays in its card and is as wide as it, its height, and whether the card and the page stay
 *   inside the window; `null` when the page lacks the box or its card.
 */
function placeOfTheRestBox(): {
  isInsideTheCard: boolean
  isAsWideAsTheCard: boolean
  height: number
  isCardInsideTheWindow: boolean
  isPageAsWideAsTheWindow: boolean
} | null {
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
}

/**
 * Opens the specimen page in a window and waits until its specimen runs.
 *
 * @param page - The browser's page.
 * @param size - The window.
 */
async function openTheSpecimen(
  page: Page,
  size: (typeof WINDOWS)[number],
): Promise<void> {
  await page.setViewportSize(size)
  await page.goto(SPECIMEN_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

// The same drag and the same pull in each window of the check
for (const size of WINDOWS) {
  // protects=the Rest box's grip answers a drag as the browser's own text box's grip does (#1003); fails_when=the specimen
  // covers its grip, takes the resize away or holds the box while the browser's own box grows, or the drag carries the box
  // or its card out of the card or the window; no_claim=whether this browser draws a grip at all, which is the browser's
  test(
    `at ${String(size.width)} px a drag of the Rest box's grip makes it as much taller as the same drag makes the browser's own text box, and the box stays in its card`,
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await page.setViewportSize(size)
      await page.setContent(BROWSERS_OWN_TEXT_BOX)
      const ownBoxGrowth = await growthUnderADragOfTheGrip(
        page,
        page.getByRole('textbox', { name: 'Note' }),
      )
      await openTheSpecimen(page, size)

      // Act
      const restBoxGrowth = await growthUnderADragOfTheGrip(
        page,
        page.getByRole('textbox', { name: 'Message to the team' }),
      )
      const place = await page.evaluate(placeOfTheRestBox)

      // Assert
      // A browser's own box either follows the pointer all the way or has no grip to drag
      expect([0, 40]).toContain(ownBoxGrowth)
      expect({
        restBoxGrowth,
        isInsideTheCard: place?.isInsideTheCard,
        isCardInsideTheWindow: place?.isCardInsideTheWindow,
        isPageAsWideAsTheWindow: place?.isPageAsWideAsTheWindow,
      }).toEqual({
        restBoxGrowth: ownBoxGrowth,
        isInsideTheCard: true,
        isCardInsideTheWindow: true,
        isPageAsWideAsTheWindow: true,
      })
    },
  )

  // protects=check 2's maximum: pulled as far as the window lets, the Rest box stops at the card's width and 240 px tall
  // (#945); fails_when=the box or its card grows past the card or the window, or the box stops short of either maximum;
  // no_claim=that this browser's grip writes the size, which the test above holds
  test(
    `at ${String(size.width)} px the size a drag of the Rest box's grip writes, out to the window's edge, stops at the card's width and 240 px tall, and the page stays as wide as its window`,
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await openTheSpecimen(page, size)

      // Act
      // What a drag to the window's far corner writes: no pointer can pull the box further than the window
      await page.locator('#rh-t').evaluate((box) => {
        box.style.width = `${String(window.innerWidth)}px`
        box.style.height = `${String(window.innerHeight)}px`
      })
      const place = await page.evaluate(placeOfTheRestBox)

      // Assert
      expect(place).toEqual({
        isInsideTheCard: true,
        isAsWideAsTheCard: true,
        height: 240,
        isCardInsideTheWindow: true,
        isPageAsWideAsTheWindow: true,
      })
    },
  )
}
