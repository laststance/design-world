import { expect, test } from '@playwright/test'
import type { Locator } from '@playwright/test'

/** The window height for the width checks; any height shows the same sideways overflow. */
const WINDOW_HEIGHT_PX = 900

test('no page scrolls sideways at 320, 360, 390, 720, 1280 and 1440 px wide', async ({
  page,
}) => {
  // Arrange
  const paths = [
    '/',
    '/atlas/components',
    '/atlas/components/drawer',
    '/decisions/drawer-over-or-beside',
    '/licence',
    '/systems',
    '/systems/astryx',
    '/systems/primer',
    '/systems/airbnb',
  ]
  const windowWidthsPx = [320, 360, 390, 720, 1280, 1440]
  const sidewaysOverflowPx: Record<string, number> = {}

  // Act
  // Measure each page at each width: how far its content reaches past the window's right edge
  for (const path of paths) {
    // A window of each width a reader may use, from a small phone's to a wide screen's
    for (const windowWidthPx of windowWidthsPx) {
      await page.setViewportSize({
        width: windowWidthPx,
        height: WINDOW_HEIGHT_PX,
      })
      await page.goto(path)
      sidewaysOverflowPx[`${path} at ${windowWidthPx}`] = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      )
    }
  }

  // Assert
  expect(sidewaysOverflowPx).toEqual({
    '/ at 320': 0,
    '/ at 360': 0,
    '/ at 390': 0,
    '/ at 720': 0,
    '/ at 1280': 0,
    '/ at 1440': 0,
    '/atlas/components at 320': 0,
    '/atlas/components at 360': 0,
    '/atlas/components at 390': 0,
    '/atlas/components at 720': 0,
    '/atlas/components at 1280': 0,
    '/atlas/components at 1440': 0,
    '/atlas/components/drawer at 320': 0,
    '/atlas/components/drawer at 360': 0,
    '/atlas/components/drawer at 390': 0,
    '/atlas/components/drawer at 720': 0,
    '/atlas/components/drawer at 1280': 0,
    '/atlas/components/drawer at 1440': 0,
    '/decisions/drawer-over-or-beside at 320': 0,
    '/decisions/drawer-over-or-beside at 360': 0,
    '/decisions/drawer-over-or-beside at 390': 0,
    '/decisions/drawer-over-or-beside at 720': 0,
    '/decisions/drawer-over-or-beside at 1280': 0,
    '/decisions/drawer-over-or-beside at 1440': 0,
    '/licence at 320': 0,
    '/licence at 360': 0,
    '/licence at 390': 0,
    '/licence at 720': 0,
    '/licence at 1280': 0,
    '/licence at 1440': 0,
    '/systems at 320': 0,
    '/systems at 360': 0,
    '/systems at 390': 0,
    '/systems at 720': 0,
    '/systems at 1280': 0,
    '/systems at 1440': 0,
    '/systems/astryx at 320': 0,
    '/systems/astryx at 360': 0,
    '/systems/astryx at 390': 0,
    '/systems/astryx at 720': 0,
    '/systems/astryx at 1280': 0,
    '/systems/astryx at 1440': 0,
    '/systems/primer at 320': 0,
    '/systems/primer at 360': 0,
    '/systems/primer at 390': 0,
    '/systems/primer at 720': 0,
    '/systems/primer at 1280': 0,
    '/systems/primer at 1440': 0,
    '/systems/airbnb at 320': 0,
    '/systems/airbnb at 360': 0,
    '/systems/airbnb at 390': 0,
    '/systems/airbnb at 720': 0,
    '/systems/airbnb at 1280': 0,
    '/systems/airbnb at 1440': 0,
  })
})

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

    // Assert
    await expect(row('[href="/atlas/components"]')).toHaveCSS(
      'color',
      'rgb(255, 255, 255)',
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
