import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { openSpecimen } from './specimen-feedback.ts'
import { restingTop, scrollUnderBar, walkFaultsOf } from './stuck-bars.ts'
import type { StuckBar } from './stuck-bars.ts'
import { pressTab } from './tab-key.ts'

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

// protects=the inset bar's words, which say its dropdown opens on a hover, a press, a tap, Enter or Space (#1086); fails_when=a Tab onto Product opens the panel, which the words no longer name, or Enter or Space does not; no_claim=the hover, the press and the tap, which specimens/floating-navbar/BarDropdown.test.tsx holds
test(
  "a Tab onto the inset bar's Product opens nothing, and Enter and Space open its dropdown, as the variant's words say, at 1280 px",
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await openSpecimen(page, '/specimens/floating-navbar--inset-blurred-bar')
    const product = page.getByRole('button', { name: 'Product' })
    await product.focus()
    await pressTab(page, 'back')

    // Act
    await pressTab(page)
    const isProductFocusedByTab = await product.evaluate(
      (element) => element === document.activeElement,
    )
    const expandedOnTab = await product.getAttribute('aria-expanded')
    await page.keyboard.press('Enter')
    const expandedOnEnter = await product.getAttribute('aria-expanded')
    await page.keyboard.press('Escape')
    await page.keyboard.press('Space')
    const expandedOnSpace = await product.getAttribute('aria-expanded')
    await page.keyboard.press('Escape')

    // Assert
    expect(isProductFocusedByTab).toBe(true)
    expect(expandedOnTab).toBe('false')
    expect(expandedOnEnter).toBe('true')
    expect(expandedOnSpace).toBe('true')
    await expect(product).toHaveAttribute('aria-expanded', 'false')
  },
)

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

/** The inset bar, stuck over the screen's article. */
const INSET_BAR: StuckBar = {
  name: 'inset bar',
  address: '/specimens/floating-navbar--inset-blurred-bar',
  bar: 'main nav[aria-label="Main"]',
  scroller: 'main',
  keys: ['on', 'back'],
  press: null,
}

/** The pill bar, stuck over its sample page. */
const PILL_BAR: StuckBar = {
  name: 'pill bar',
  address: '/specimens/floating-navbar--pill-over-page',
  bar: '.stage:not(.small) > .fn',
  scroller: '.stage:not(.small)',
  keys: ['on', 'back'],
  press: null,
}

/** The pill bar of a narrow screen, stuck over its own, smaller sample page. */
const NARROW_PILL_BAR: StuckBar = {
  name: 'narrow pill bar',
  address: '/specimens/floating-navbar--pill-over-page',
  bar: '.stage.small > .fn',
  scroller: '.stage.small',
  keys: ['on', 'back'],
  press: null,
}

/** Every bar of the entry that is stuck over a box of its own. */
const STUCK_BARS: readonly StuckBar[] = [INSET_BAR, PILL_BAR, NARROW_PILL_BAR]

// Each stuck bar of the entry, a test of its own, so that the bar that fails names itself and no test runs near its time
// limit: the three bars in one test took 26.3 s of its 30 s in WebKit (#1061)
for (const stuck of STUCK_BARS) {
  // protects=a keyboard reader who has scrolled the page under a floating bar reaches the bar's controls and still sees the page where they left it, the bar over it (#929, v1-dr-13); fails_when=a Tab or Shift+Tab into a stuck bar scrolls the box under it (Chromium and WebKit scrolled a control of the stuck bar out of the box's 64px top padding: the inset bar's article went from 600 to 238 and 0); no_claim=a stop under the bar, which neither page holds
  test(
    `with the page scrolled under the floating ${stuck.name}, a Tab or Shift+Tab into the bar's controls leaves the page where it is, at 1280, 768 and 390 px`,
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      const faults: string[] = []

      // Act
      // A laptop's width, a tablet's and a phone's
      for (const width of [1280, 768, 390]) {
        faults.push(...(await walkFaultsOf(page, stuck, width)))
      }

      // Assert
      expect(faults).toEqual([])
    },
  )
}

// protects=a mouse reader who presses a control of a floating bar over the scrolled page sees the page stay where it was (#929, the third review: Product took the inset bar's article from 600 to 238 in Chromium and WebKit); fails_when=the focus that the press gives the control scrolls the box under the bar; no_claim=what the opened dropdown or sheet shows
test(
  'with the page scrolled under a floating bar, a mouse press on a control of the bar leaves the page where it is, at 1280 px',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    const moves: string[] = []

    // Act
    // Product of the inset bar, and Menu of the narrow pill bar, the one button each shows at 1280 px
    for (const [stuck, control] of [
      [INSET_BAR, 'Product'],
      [NARROW_PILL_BAR, 'Menu'],
    ] as const) {
      await openSpecimen(page, stuck.address)
      const scroller = page.locator(stuck.scroller)
      const scrolled = await scrollUnderBar(scroller)
      await page
        .locator(stuck.bar)
        .getByRole('button', { name: control, exact: true })
        .click()
      moves.push(
        `${stuck.name} ${control}: ${String((await restingTop(scroller)) - scrolled)}px`,
      )
    }

    // Assert
    expect(moves).toEqual([
      'inset bar Product: 0px',
      'narrow pill bar Menu: 0px',
    ])
  },
)

// A finger in a phone's window, in every project
test.describe('with a finger in a phone window', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  // protects=a finger that taps Menu of a floating bar over the scrolled page sees the page stay where it was (#929, the third review: the inset bar's article went from 300 to 0 in Chromium and WebKit); fails_when=the focus that the tap gives Menu scrolls the box under the bar; no_claim=what the opened sheet shows
  test('with the page scrolled under a floating bar, a tap on its Menu leaves the page where it is, at 390 px', async ({
    page,
  }) => {
    // Arrange
    const moves: string[] = []

    // Act
    // Menu of the inset bar, and Menu of the pill bar, which both fold their links into it at 390 px
    for (const stuck of [INSET_BAR, PILL_BAR]) {
      await openSpecimen(page, stuck.address)
      const scroller = page.locator(stuck.scroller)
      const scrolled = await scrollUnderBar(scroller)
      await page
        .locator(stuck.bar)
        .getByRole('button', { name: 'Menu', exact: true })
        .tap()
      moves.push(
        `${stuck.name} Menu: ${String((await restingTop(scroller)) - scrolled)}px`,
      )
    }

    // Assert
    expect(moves).toEqual(['inset bar Menu: 0px', 'pill bar Menu: 0px'])
  })
})

/** The inset blurred bar's specimen page. */
const INSET_BAR_PAGE = '/specimens/floating-navbar--inset-blurred-bar'

// A phone, where the bar folds its links into Menu, and a laptop, where Product stands in the bar
for (const { width, named, absent } of [
  { width: 390, named: 'Menu', absent: 'Product' },
  { width: 1280, named: 'Product', absent: 'Menu' },
]) {
  // protects=a reader who follows the States line finds the control it names in the bar of their width (#1026); fails_when=the line names Product where the bar has folded it into Menu, or Menu where the bar shows Product; no_claim=the key's held samples, which picture the wide bar
  test(`the inset bar's States line names ${named}, which the bar shows, and never ${absent}, which it does not, at ${String(width)} px (v1-wd-803)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 900 })
    await openSpecimen(page, INSET_BAR_PAGE)
    const bar = page.getByRole('navigation', { name: 'Main' })

    // Act
    const line = page.locator('#states-heading + p')

    // Assert
    await expect(
      bar.getByRole('button', { name: named, exact: true }),
    ).toBeVisible()
    await expect(
      bar.getByRole('button', { name: absent, exact: true }),
    ).toBeHidden()
    await expect(line).toContainText(named)
    await expect(line).not.toContainText(absent)
  })
}
