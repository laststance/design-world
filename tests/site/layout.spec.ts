import { expect, test } from '@playwright/test'
import type { Locator } from '@playwright/test'

/** The window height for the width checks; any height shows the same sideways overflow. */
const WINDOW_HEIGHT_PX = 900

// One test for each page, so that the page that overflows names itself and a slow browser has time for its six windows
for (const path of [
  '/',
  '/atlas/components',
  '/atlas/components/drawer',
  '/decisions/drawer-over-or-beside',
  '/licence',
  '/systems',
  '/systems/astryx',
  '/systems/primer',
  '/systems/airbnb',
]) {
  test(`${path} does not scroll sideways at 320, 360, 390, 720, 1280 and 1440 px wide`, async ({
    page,
  }) => {
    // Arrange
    const sidewaysOverflowPx: Record<number, number> = {}

    // Act
    // A window of each width a reader may use, from a small phone's to a wide screen's
    for (const windowWidthPx of [320, 360, 390, 720, 1280, 1440]) {
      await page.setViewportSize({
        width: windowWidthPx,
        height: WINDOW_HEIGHT_PX,
      })
      await page.goto(path)
      // How far the content reaches past the window's right edge
      sidewaysOverflowPx[windowWidthPx] = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      )
    }

    // Assert
    expect(sidewaysOverflowPx).toEqual({
      320: 0,
      360: 0,
      390: 0,
      720: 0,
      1280: 0,
      1440: 0,
    })
  })
}

test('no text on the Drawer page is set smaller than the smallest label, 13 px', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1440, height: WINDOW_HEIGHT_PX })
  await page.goto('/atlas/components/drawer')

  // Act
  const smallTexts = await page.evaluate(() => {
    const found: string[] = []
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
    )
    // Every visible run of text, with the size it is set at
    while (walker.nextNode()) {
      const element = walker.currentNode.parentElement
      const text = walker.currentNode.textContent?.trim() ?? ''
      // Only text a reader can see has a size to judge: the walker also meets empty runs and hidden ones
      if (element && text !== '' && element.checkVisibility()) {
        const fontSizePx = Number.parseFloat(getComputedStyle(element).fontSize)
        // A text under 13 px, the smallest label, is set smaller than the site allows
        if (fontSizePx < 13) {
          found.push(`${fontSizePx}px: ${text}`)
        }
      }
    }
    return found
  })

  // Assert
  expect(smallTexts).toEqual([])
})

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false })

  test('the sidebar is the dark page\'s: its groups, its rows and "you are here" can be read', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1440, height: WINDOW_HEIGHT_PX })

    // Act
    await page.goto('/atlas/components/drawer')
    const row = (link: string): Locator =>
      page
        .locator(`[data-blume-nav-tree] a${link}`)
        .locator('visible=true')
        .first()

    // The area is a group, whose summary is the control that opens it ("The page tree" of DESIGN.md)
    const areaGroup = page
      .locator('[data-blume-nav-tree] summary')
      .filter({ hasText: /^Components$/u })
      .locator('visible=true')
      .first()

    // Assert
    await expect(areaGroup).toHaveCSS('color', 'rgb(255, 255, 255)')
    // The group's own page is the first row inside it, a row like the entries': the second grey
    await expect(row('[href="/atlas/components"]')).toHaveCSS(
      'color',
      'rgb(182, 182, 182)',
    )
    await expect(row('[aria-current="page"]')).toHaveCSS(
      'color',
      'rgb(255, 255, 255)',
    )
    await expect(row('[href="/atlas/components/modal"]')).toHaveCSS(
      'color',
      'rgb(182, 182, 182)',
    )
    await expect(page.locator('body')).toHaveCSS(
      'background-color',
      'rgb(0, 0, 0)',
    )
  })
})
