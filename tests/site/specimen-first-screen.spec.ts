import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * A phone's first screen holds some of the specimen (the visual scan of production, finding `v1-scan-S02-7`): on
 * `floating-action-button--app-screens` nine choices stood in nine full-width rows and the first screen of the three app
 * screens began below the fold, and on `css-grid-layout--columns-and-gap` fifteen rows put the first tile at 863px of an
 * 844px window.
 */

// A phone is a window 390 px wide and 844 high with a touch screen
test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
})

/** The pages and the part of each one's picture that the first screen must hold whole. */
const PAGES = [
  {
    address: '/specimens/css-grid-layout--columns-and-gap',
    subject: '.gr .t',
    words: 'the first tile of the grid',
  },
  {
    address: '/specimens/floating-action-button--app-screens',
    subject: '.ph .rows li',
    words: 'the first row of the Mail screen',
  },
] as const

/**
 * Tells whether the first element that a selector finds lies whole in the first screen.
 *
 * It runs in the browser's page, and so it uses nothing outside itself.
 *
 * @param selector - What picks out the part of the specimen's picture.
 * @returns The element's top and bottom edge from the top of the page, and the window's height; `null` when the page has none.
 */
function readFirstScreen(
  selector: string,
): { top: number; bottom: number; windowHeight: number } | null {
  const element = document.querySelector(selector)
  // A page that has lost the part has nothing to read
  if (element === null) {
    return null
  }
  const box = element.getBoundingClientRect()
  return {
    top: Math.round(box.top + window.scrollY),
    bottom: Math.round(box.bottom + window.scrollY),
    windowHeight: window.innerHeight,
  }
}

/**
 * Opens a specimen's page and waits until its specimen runs.
 *
 * @param page - The browser's page.
 * @param address - The specimen page to open.
 */
async function openSpecimen(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

// Each page in turn, a test of its own so that the one that fails names itself
for (const { address, subject, words } of PAGES) {
  test(`${address} shows ${words} whole in the first screen of a phone`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, address)

    // Act
    const box = await page.evaluate(readFirstScreen, subject)

    // Assert
    expect(box).not.toBeNull()
    expect(box?.bottom).toBeLessThanOrEqual(box?.windowHeight ?? 0)
  })
}

test('the measure puts the picture of a page whose fifteen choices stand in full-width rows below the first screen', async ({
  page,
}) => {
  // Arrange
  const rows = Array.from(
    { length: 15 },
    (_, index) =>
      `<label style="display: block; height: 44px; margin-bottom: 8px; border: 1px solid #888">Choice ${String(index + 1)}</label>`,
  ).join('')
  await page.setContent(
    `<!doctype html><meta name="viewport" content="width=device-width"><body style="margin: 0">${rows}<div class="subject" style="height: 60px"></div></body>`,
  )

  // Act
  const box = await page.evaluate(readFirstScreen, '.subject')

  // Assert
  expect(box).toEqual({ top: 810, bottom: 870, windowHeight: 844 })
})
