import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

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

/**
 * Opens the inset bar's specimen at 1280 px, gives Product the focus at the article's top, scrolls the article 600px
 * under the bar as a reader does, waiting for the scroll the page answers, and opens the dropdown with Enter.
 *
 * @param page - The browser's page.
 * @returns Product, its destinations and a reading of the article's scroll.
 */
async function openProductOverScrolledArticle(page: Page): Promise<{
  readonly product: Locator
  readonly destinations: Locator
  readonly articleTop: () => Promise<number>
}> {
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, '/specimens/floating-navbar--inset-blurred-bar')
  const product = page.getByRole('button', { name: 'Product' })
  const article = product.locator('xpath=ancestor::main[1]')
  // At the article's top no focus can scroll it further up
  await product.focus()
  await article.evaluate(
    async (scroller) =>
      new Promise<void>((resolve) => {
        scroller.addEventListener(
          'scroll',
          () => {
            resolve()
          },
          { once: true },
        )
        scroller.scrollTop = 600
      }),
  )
  await page.keyboard.press('Enter')
  await expect(product).toHaveAttribute('aria-expanded', 'true')
  return {
    product,
    destinations: page
      .getByRole('list', { name: 'Product pages' })
      .getByRole('link'),
    articleTop: async () => article.evaluate((scroller) => scroller.scrollTop),
  }
}

// protects=a keyboard reader who has scrolled the article under the inset bar walks the open Product dropdown down and back up to Product with the panel open and the article where they left it (#875, pr838-mi-101); fails_when=the ArrowUp that gives Product the focus back scrolls the article (the bar is sticky, and Chromium and WebKit scroll a stuck control out of the document's 64px scroll padding), which closes the panel; no_claim=the article at its top, which the ArrowDown test holds
test(
  "with the article scrolled, ArrowUp back to Product keeps the inset bar's Product dropdown open and scrolls nothing, at 1280 px",
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    const { product, destinations, articleTop } =
      await openProductOverScrolledArticle(page)
    const reads: string[] = []
    const read = async (step: string): Promise<void> => {
      const expanded = await product.getAttribute('aria-expanded')
      reads.push(
        `${step}: ${expanded === 'true' ? 'open' : 'closed'} at ${String(await articleTop())}`,
      )
    }
    await read('opened')

    // Act
    await page.keyboard.press('ArrowDown')
    await expect(destinations.nth(0)).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(destinations.nth(1)).toBeFocused()
    await page.keyboard.press('ArrowUp')
    await expect(destinations.nth(0)).toBeFocused()
    await page.keyboard.press('ArrowUp')
    await expect(product).toBeFocused()
    await read('back on Product')
    await page.keyboard.press('ArrowUp')
    await expect(product).toBeFocused()
    await read('ArrowUp on Product')

    // Assert
    expect(reads).toEqual([
      'opened: open at 600',
      'back on Product: open at 600',
      'ArrowUp on Product: open at 600',
    ])
  },
)

// protects=Escape still closes the inset bar's Product dropdown with the article scrolled, the focus back on Product and the article where the reader left it (#875); fails_when=the focus that Escape gives Product back scrolls the article; no_claim=Escape with the article at its top
test(
  "with the article scrolled, Escape from a destination closes the inset bar's Product dropdown, gives Product the focus and scrolls nothing, at 1280 px",
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    const { product, destinations, articleTop } =
      await openProductOverScrolledArticle(page)
    await page.keyboard.press('ArrowDown')
    await expect(destinations.nth(0)).toBeFocused()

    // Act
    await page.keyboard.press('Escape')

    // Assert
    await expect(product).toBeFocused()
    await expect(product).toHaveAttribute('aria-expanded', 'false')
    expect(await articleTop()).toBe(600)
  },
)

// protects=the current page's dot in the pill bar's Menu sheets stands clear of the word "Home", so that the row reads its whole name (#876, pr838-dr-101, pr838-mi-102); fails_when=a sheet's row hugs its word and the dot, 16px from the row's right edge, falls over the word's last letter; no_claim=the dot under a link of the bar itself, which stands under the word on purpose
test('in every Menu sheet of the pill bar, open and held on, the current page\'s dot stands clear of the word "Home" at 390, 768 and 1280 px', async ({
  page,
}) => {
  // Arrange
  const readings: string[] = []

  // Act
  // A phone's width, a tablet's and a laptop's
  for (const width of [390, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 })
    await openSpecimen(page, '/specimens/floating-navbar--pill-over-page')
    const sheets = [
      { name: 'live bar', menu: 'fn-sheet' },
      { name: 'narrow cell', menu: 'fn-sheet-small' },
    ]
    // Each live sheet: the bar's own and the narrow cell's
    for (const { name, menu } of sheets) {
      const button = page.locator(`button[popovertarget="${menu}"]`)
      // The live bar folds its links into Menu only where it is narrow
      if (!(await button.isVisible())) {
        continue
      }
      await button.click()
      await expect(page.locator(`#${menu}`)).toBeVisible()
      const meets = await page
        .locator(`#${menu} .lk[aria-current="page"]`)
        .evaluate(dotMeetsWord)
      readings.push(`${String(width)} ${name}: ${meets ? 'meets' : 'clear'}`)
      await page.keyboard.press('Escape')
      await expect(page.locator(`#${menu}`)).toBeHidden()
    }
    const pictured = await page
      .locator('.fn.mini .sheet .lk.cur')
      .evaluate(dotMeetsWord)
    readings.push(
      `${String(width)} held-on picture: ${pictured ? 'meets' : 'clear'}`,
    )
  }

  // Assert
  expect(readings).toEqual([
    '390 live bar: clear',
    '390 narrow cell: clear',
    '390 held-on picture: clear',
    '768 narrow cell: clear',
    '768 held-on picture: clear',
    '1280 narrow cell: clear',
    '1280 held-on picture: clear',
  ])
})

/**
 * Tells whether a sheet row's current-page dot (its `::after`, absolutely placed in the row) and the box of the row's
 * word share any pixel. Runs in the page.
 *
 * @param row - The row that carries the dot.
 * @returns Whether the dot's box and the word's box meet.
 */
function dotMeetsWord(row: Element): boolean {
  const rowBox = row.getBoundingClientRect()
  const dot = getComputedStyle(row, '::after')
  const dotLeft =
    rowBox.left +
    row.clientLeft +
    Number.parseFloat(dot.left) +
    Number.parseFloat(dot.marginLeft)
  const dotTop =
    rowBox.top +
    row.clientTop +
    Number.parseFloat(dot.top) +
    Number.parseFloat(dot.marginTop)
  const dotRight = dotLeft + Number.parseFloat(dot.width)
  const dotBottom = dotTop + Number.parseFloat(dot.height)
  const range = row.ownerDocument.createRange()
  range.selectNodeContents(row)
  const word = range.getBoundingClientRect()
  return (
    dotLeft < word.right &&
    dotRight > word.left &&
    dotTop < word.bottom &&
    dotBottom > word.top
  )
}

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
