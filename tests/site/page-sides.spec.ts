import { expect, test } from '@playwright/test'

/**
 * The pages of every kind the site has: the home page, an index, an entry, a decision, the licence and the 404. A rule
 * of the page's sides holds for each frame (beside the page tree and at the whole width) and each kind of block.
 */
const PAGES = [
  '/',
  '/atlas',
  '/atlas/layout',
  '/atlas/components/drawer',
  '/decisions/drawer-over-or-beside',
  '/licence',
  '/no-such-page',
]

/**
 * Says whether a page stands in the frame at the whole width, which has no page tree beside it: the home page, the Atlas
 * index, a decision's page and the 404.
 *
 * @param address - The page's address.
 * @returns Whether the page has no sidebar.
 */
function isWholeWidth(address: string): boolean {
  return (
    address === '/' ||
    address === '/atlas' ||
    /^\/(?:decisions\/|no-such-page$)/u.test(address)
  )
}

/** The windows the rule is measured at, each with the side `DESIGN.md` gives it. */
const WINDOWS = [
  { width: 360, side: 16 },
  { width: 390, side: 24 },
  { width: 768, side: 32 },
  { width: 1280, side: 32 },
]

// Each page kind in each window
for (const { width, side } of WINDOWS) {
  // Every kind of page of the site
  for (const address of PAGES) {
    test(`at ${width}px the text of the top bar, the page and the footer on ${address} starts ${side}px from the window's edge, or further in, never nearer`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width, height: 900 })

      // Act
      await page.goto(address)
      const edges = await page.evaluate(() => {
        /** The left edge of the first line of words inside an element, or null where it holds none. */
        const firstWordsLeft = (root: Element | null): number | null => {
          // An element the page does not have holds no words
          if (root === null) {
            return null
          }
          const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
          // Walk to the first text node that holds a word and has a box
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            // White space between elements is no word
            if (node.textContent?.trim() === '') {
              continue
            }
            const range = document.createRange()
            range.selectNodeContents(node)
            const boxes = [...range.getClientRects()].filter(
              (box) => box.width > 0,
            )
            // A text node with a box is where the words are
            if (boxes.length > 0) {
              return Math.min(...boxes.map((box) => box.left))
            }
          }
          return null
        }
        const content = document.querySelector('#blume-content')
        const footer = document.querySelector('[data-blume-footer]')
        // Blume draws the tree twice, one for the menu and one for the sidebar; only the one that shows has words to see
        const pageTreeLefts = [
          ...document.querySelectorAll('[data-blume-nav-tree]'),
        ]
          .filter((tree) => tree.checkVisibility({ visibilityProperty: true }))
          .map((tree) => firstWordsLeft(tree))
        return {
          bar: firstWordsLeft(document.querySelector('.site-name')),
          contentPadding:
            content === null ? null : getComputedStyle(content).paddingLeft,
          contentLeft: firstWordsLeft(
            document.querySelector('#blume-content article h1'),
          ),
          footerPadding:
            footer === null ? null : getComputedStyle(footer).paddingLeft,
          footerLeft: firstWordsLeft(footer),
          // The tree's words stand in the sidebar from 64rem; below it the menu is closed, out of sight
          treeLeft: pageTreeLefts.find((left) => left !== null) ?? null,
        }
      })

      // Assert
      expect(edges.bar).toBe(side)
      expect(edges.contentPadding).toBe(`${side}px`)
      expect(edges.footerPadding).toBe(`${side}px`)
      expect(edges.footerLeft).toBe(side)
      // A block narrower than the page (a centred column, the column beside the sidebar) stands further in
      expect(edges.contentLeft).not.toBeNull()
      expect(edges.contentLeft).toBeGreaterThanOrEqual(side)
      // The page tree's words start at the side, like the bar's name above them, where the sidebar shows them
      expect(edges.treeLeft).toBe(
        width >= 1024 && !isWholeWidth(address) ? side : null,
      )
    })
  }
}

// Where the search field of the 404 page fills the column between the page's sides: the phone windows, under 640px
for (const { width, side } of WINDOWS.filter(({ width }) => width < 640)) {
  test(`at ${width}px a block of the 404 page that fills the page, its search field, starts at the side, ${side}px, and ends ${side}px from the window's other edge`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 900 })

    // Act
    await page.goto('/no-such-page')
    const field = await page
      .locator('[data-not-found-page]')
      .getByRole('button', { name: 'Search or describe a UI' })
      .evaluate((button) => {
        const box = button.getBoundingClientRect()
        return {
          left: box.left,
          rightGap: document.documentElement.clientWidth - box.right,
        }
      })

    // Assert
    expect(field.left).toBe(side)
    expect(field.rightGap).toBe(side)
  })
}

test('keeps stable scrollbar gutter on the root element at rest so short pages and modals never shift the frame sideways', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  const pages = ['/', '/licence', '/atlas/components/drawer']
  const gutters: string[] = []

  // Act
  for (const address of pages) {
    await page.goto(address)
    gutters.push(
      await page.evaluate(
        () => getComputedStyle(document.documentElement).scrollbarGutter,
      ),
    )
  }

  // Assert
  expect(gutters).toEqual(['stable', 'stable', 'stable'])
})

// A card: protects = a reader whose scrollbars take room (#22, #511: Blume gives <html> the scrollbar's room only while
// the menu is open, so the frame moved 15px sideways when the menu opened on a short page); fails_when = the top bar's
// right edge, the GitHub pill's or the page's width changes between the menu closed and open; no_claim = overlay
// scrollbars, which take no room and move nothing either way.
test('with the browser’s own scrollbars, which take room on Linux and Windows, opening the menu on a short page moves no part of the top bar sideways: its right edge, the GitHub pill and the page keep their width', async ({
  playwright,
  browserName,
  baseURL,
}) => {
  // Arrange
  // The project's own browser with Playwright's default flags: the Chromium project's is given overlay scrollbars
  const browser = await playwright[browserName].launch()
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 768, height: 1100 },
  })
  const page = await context.newPage()
  await page.goto('/no-such-page')
  const menuButton = page.locator('[data-blume-header] [data-blume-nav-toggle]')
  await expect(menuButton).toBeVisible()
  /** The right edges the bar draws and the width the page lays out in, read in one frame. */
  const readTheBar = async (): Promise<number[]> =>
    page.evaluate(() => {
      const rightOf = (selector: string): number =>
        document.querySelector(selector)?.getBoundingClientRect().right ?? -1
      return [
        rightOf('[data-blume-header]'),
        rightOf('[data-blume-header] .github'),
        document.documentElement.clientWidth,
      ]
    })
  const isShort = await page.evaluate(
    () => document.documentElement.scrollHeight <= window.innerHeight,
  )
  const closed = await readTheBar()

  // Act
  await menuButton.click()
  await expect(menuButton).toHaveAttribute('aria-expanded', 'true')
  const open = await readTheBar()
  await browser.close()

  // Assert
  expect(isShort).toBe(true)
  expect(open).toEqual(closed)
})
