import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * The masonry layout's larger view of a picture (`/specimens/masonry-layout--filter-and-zoom`) shows the picture its tile
 * shows, keeps the keyboard in itself and fits a phone (issues #671 and #672). The view of Moon dust, Rain on glass and
 * Night lamps drew one dot on a dark panel, since the view covered itself with one tile of the field of dots
 * (`pr612-mi-101`); Tab from Close left the open view for the next picture under the dim (`pr607-dr-103`); and on a phone
 * a tall picture's view was 360px wide in a panel of 332px, so it scrolled 28px sideways and cut the picture's left edge
 * and the caption's first letters (`pr612-mi-102`).
 */

/** The address of the specimen. */
const ADDRESS = '/specimens/masonry-layout--filter-and-zoom'

/** The pictures of the wall, by their words, in the order they stand. */
const PICTURES = [
  'Folded paper',
  'Slow tide',
  'Moon dust',
  'Tilted arch',
  'Ribbon loop',
  'Rain on glass',
  'Stacked tiles',
  'Warm drift',
  'Night lamps',
] as const

/**
 * Opens the specimen and waits until it runs.
 *
 * @param page - The browser's page.
 * @param query - The address's query: `?framed` for the stage's look, or nothing.
 */
async function openWall(page: Page, query: string): Promise<void> {
  await page.goto(`${ADDRESS}${query}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Reads how the tile and the larger view of one picture draw it: the image and the size of each one's ground.
 *
 * It runs in the browser's page, and so it uses nothing outside itself.
 *
 * @param viewId - The id of the larger view.
 * @returns The tile's and the view's drawing, or `null` for a part the page has lost.
 */
function readDrawings(viewId: string): {
  tile: string | null
  view: string | null
} {
  const tile = document.querySelector(
    `.wallbox button[popovertarget="${viewId}"]`,
  )
  const view = document.querySelector(`#${viewId} .big`)
  /**
   * Names what an element draws on its ground.
   *
   * @param element - The element, or nothing.
   * @returns Its ground's image and size, or `null` without an element.
   */
  const drawingOf = (element: Element | null): string | null =>
    element === null
      ? null
      : `${getComputedStyle(element).backgroundImage} at ${getComputedStyle(element).backgroundSize}`
  return { tile: drawingOf(tile), view: drawingOf(view) }
}

test("each larger view draws the picture its tile draws, the fields of dots at their tiles' size of dot and gap", async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openWall(page, '')
  const unlike: string[] = []

  // Act
  // Each picture of the wall, by the id of its view
  for (const [index, words] of PICTURES.entries()) {
    const drawings = await page.evaluate(
      readDrawings,
      `sp-z${String(index + 1)}`,
    )
    // A view that draws another picture than its tile is named
    if (drawings.tile === null || drawings.tile !== drawings.view) {
      unlike.push(
        `${words}: tile ${String(drawings.tile)}, view ${String(drawings.view)}`,
      )
    }
  }

  // Assert
  expect(unlike).toEqual([])
})

test('Tab and Shift+Tab keep the focus on Close while a larger view is open, and Escape gives it back to the picture', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openWall(page, '')
  const tile = page.locator('.wallbox button[popovertarget="sp-z3"]')
  const close = page.locator('#sp-z3 .close')
  // WebKit sends Tab to links and fields only, as Safari does by default, so the keyboard starts on the picture itself
  await tile.focus()
  await page.keyboard.press('Enter')
  await expect(close).toBeFocused()

  // Act
  await page.keyboard.press('Tab')
  const afterTab = await close.evaluate(
    (element) => element === document.activeElement,
  )
  await page.keyboard.press('Shift+Tab')
  const afterShiftTab = await close.evaluate(
    (element) => element === document.activeElement,
  )
  await page.keyboard.press('Escape')

  // Assert
  expect([afterTab, afterShiftTab]).toEqual([true, true])
  await expect(page.locator('#sp-z3')).toBeHidden()
  await expect(tile).toBeFocused()
})

test.describe('the larger view on a phone', () => {
  // A phone's window: a touch screen that reads the page's meta viewport
  test.use({ hasTouch: true, isMobile: true })

  // The stage's phone window and a phone, each a test of its own
  for (const { width, height, query } of [
    { width: 342, height: 576, query: '?framed' },
    { width: 390, height: 844, query: '' },
  ] as const) {
    test(`every larger view fits its panel with no sideways scroll at ${String(width)}px, its picture and its caption whole`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width, height })
      await openWall(page, query)
      const faults: string[] = []

      // Act
      // Each picture of the wall, opened and closed in turn
      for (const [index, words] of PICTURES.entries()) {
        const view = page.locator(`#sp-z${String(index + 1)}`)
        await page
          .locator(`.wallbox button[popovertarget="sp-z${String(index + 1)}"]`)
          .tap()
        await expect(view).toBeVisible()
        const fit = await view.evaluate((panel) => {
          const box = panel.getBoundingClientRect()
          const inside = [
            panel.querySelector('.big'),
            panel.querySelector('.zt'),
          ].map((part) => part?.getBoundingClientRect())
          return {
            sideways: panel.scrollWidth - panel.clientWidth,
            isWhole: inside.every(
              (part) =>
                part !== undefined &&
                part.left >= box.left - 0.5 &&
                part.right <= box.right + 0.5,
            ),
          }
        })
        // A view that scrolls sideways or cuts its picture or its caption is named
        if (fit.sideways > 0 || !fit.isWhole) {
          faults.push(`${words}: ${String(fit.sideways)}px sideways`)
        }
        await page.keyboard.press('Escape')
        await expect(view).toBeHidden()
      }

      // Assert
      expect(faults).toEqual([])
    })
  }
})
