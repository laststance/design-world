import { expect, test } from '@playwright/test'

import { touchDrag } from './touch-gesture.ts'

// A phone's window with a touch screen, as the drag tests of the specimens open
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

/**
 * A page tall enough to scroll, with one box that follows a finger by its pointer events: the box writes how far the
 * pointer has moved since it went down (`data-moved`, in px down the screen) and how many `pointercancel` events it got
 * (`data-cancels`). A cancel is the browser saying that it took the touch for a pan of the page.
 *
 * @param touchAction - The box's `touch-action`: `none` gives every touch to the box, `auto` leaves a pan to the page.
 * @returns The page's HTML.
 */
function pageWithBox(touchAction: string): string {
  return `<!doctype html>
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <body style="margin: 0; height: 3000px">
      <div id="box" data-moved="0" data-cancels="0" style="position: absolute; top: 200px; left: 50px; width: 120px; height: 120px; background: #357; touch-action: ${touchAction}"></div>
      <script>
        const box = document.getElementById('box')
        let start = null
        box.addEventListener('pointerdown', (event) => {
          start = event.clientY
          box.setPointerCapture(event.pointerId)
        })
        box.addEventListener('pointermove', (event) => {
          if (start !== null) box.dataset.moved = String(Math.round(event.clientY - start))
        })
        box.addEventListener('pointerup', () => {
          start = null
        })
        box.addEventListener('pointercancel', () => {
          start = null
          box.dataset.cancels = String(Number(box.dataset.cancels) + 1)
        })
      </script>
    </body>`
}

// protects=the finger of the drag tests moves a drag target that takes the touch, in every project; fails_when=the helper
// sends nothing the page's pointer handlers see, or moves the box by another distance than the finger; no_claim=how the
// browser decides a pan (the next test, in Chromium)
test('a finger dragged 150 px up a box that takes every touch (touch-action: none) moves the box 150 px, with no cancel', async ({
  page,
}) => {
  // Arrange
  await page.setContent(pageWithBox('none'))
  const box = page.locator('#box')

  // Act
  await touchDrag(page, { x: 110, y: 260 }, { x: 110, y: 110 }, 10)

  // Assert
  await expect(box).toHaveAttribute('data-moved', '-150')
  await expect(box).toHaveAttribute('data-cancels', '0')
})

// protects=in Chromium the drag tests' finger is the browser's own touch input, so a drag target that lost touch-action:
// none fails them (the page pans instead, as it does under a person's finger); fails_when=the helper dispatches events
// from the page's script, which the browser never takes for a pan, so the box follows the whole way with no cancel;
// no_claim=WebKit and Firefox, whose finger in Playwright is script events (they leave this test out)
test(
  'in Chromium a finger dragged 150 px up a box that leaves the pan to the page is taken by the browser: the box gets a cancel, moves less than half the way and the page scrolls',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setContent(pageWithBox('auto'))
    const box = page.locator('#box')

    // Act
    await touchDrag(page, { x: 110, y: 260 }, { x: 110, y: 110 }, 10)

    // Assert
    await expect(box).toHaveAttribute('data-cancels', '1')
    expect(Math.abs(Number(await box.getAttribute('data-moved')))).toBeLessThan(
      75,
    )
    await expect
      .poll(async () => page.evaluate(() => scrollY))
      .toBeGreaterThan(0)
  },
)
