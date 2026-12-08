import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/** The longest one row of the tree is high: a row is 40px with a mouse (`--hit-mouse`), and a pixel or two more at the ends. */
const ROW_HEIGHT_MAX_PX = 48

/** How far a row may differ from the place it stood, to allow for the half pixel of a scroll position. */
const SAME_PLACE_TOLERANCE_PX = 1

/**
 * How far the footer has pushed the sidebar up out of its place under the top bar, in pixels, when the window is scrolled
 * to the pager: the panel's top is this far above the window's top. The sidebar's row of Drawer, which stands 348px below
 * the panel's top, is then still in view, as it is when the reader has scrolled just far enough to see the pager. The
 * engines scroll a few pixels apart, so a test takes any push between {@link PUSHED_UP_LEAST_PX} and
 * {@link PUSHED_UP_MOST_PX}.
 */
const PANEL_PUSHED_UP_TO_PX = -150

/** The least the footer pushes the panel up for a test to stand in the state of the fault. */
const PUSHED_UP_LEAST_PX = -200

/** The most the footer pushes the panel up for a test to stand in the state of the fault. */
const PUSHED_UP_MOST_PX = -100

/** What the sidebar's tree looks like at one moment of a change of page. */
interface TreeMoment {
  /** The rows of the tree that are drawn: where each stands in the window, and whether it is "you are here". */
  readonly rows: readonly {
    readonly href: string
    readonly y: number
    readonly isCurrent: boolean
  }[]
  /** How many drawn rows of the tree carry the name that "you are here" is drawn under. */
  readonly names: number
  /** How far the panel that scrolls the tree has scrolled. */
  readonly scrollTop: number
  /** Where the panel stands in the window: negative when the footer has pushed it up out of its place. */
  readonly top: number
}

/**
 * Puts a probe into the page that reads the sidebar's tree at the two moments of a change of page, and returns it.
 *
 * The probe notes the rows of the tree, and how many carry the view-transition name of "you are here", as the router
 * is about to swap the page and again as it has swapped it (the router's own events, which a listener added here
 * hears after the site's own scripts have run), and it holds the picture of "you are here" that the view transition
 * draws so that its place can be read at any moment of its 480ms. Nothing in it waits on the clock.
 *
 * @param page - The page that is about to change.
 * @returns The probe's handle.
 */
async function probeOfTree(page: Page) {
  return page.evaluateHandle(() => {
    const treeLinks = (): Element[] => [
      ...document.querySelectorAll('[data-blume-nav-tree] a[href]'),
    ]
    const moment = (): TreeMoment => {
      const panel = document.querySelector('[data-blume-nav-drawer]')
      // The menu's copy of the tree is not drawn at this width, and a row that is not drawn is no picture
      const drawn = treeLinks().filter(
        (link) => link.getClientRects().length > 0,
      )
      return {
        rows: drawn.map((link) => ({
          href: link.getAttribute('href') ?? '',
          y: link.getBoundingClientRect().y,
          isCurrent: link.getAttribute('aria-current') === 'page',
        })),
        names: drawn.filter(
          (link) =>
            getComputedStyle(link, '::before').getPropertyValue(
              'view-transition-name',
            ) === 'site-nav-current' &&
            getComputedStyle(link).getPropertyValue('view-transition-name') ===
              'none',
        ).length,
        scrollTop: panel?.scrollTop ?? NaN,
        top: panel?.getBoundingClientRect().top ?? NaN,
      }
    }
    const noted: { before: TreeMoment | null; after: TreeMoment | null } = {
      before: null,
      after: null,
    }
    // The router's events: the old page is still on screen at the first, the new one is in at the second. These listeners
    // come after the site's own, so the second sees the tree as the site's scripts leave it for the browser to draw
    document.addEventListener('astro:before-swap', () => {
      noted.before = moment()
    })
    document.addEventListener('astro:after-swap', () => {
      noted.after = moment()
    })
    /** The animation that moves the picture of "you are here", held once the view transition has started it. */
    const held: Animation[] = []
    const hold = (): void => {
      // The view transition starts the picture's animation on the frame after the swap: it is paused at once, and its time is the test's
      for (const animation of document.getAnimations()) {
        // The animation of the picture of "you are here", not yet held
        if (
          animation.effect instanceof KeyframeEffect &&
          animation.effect.pseudoElement ===
            '::view-transition-group(site-nav-current)' &&
          !held.includes(animation)
        ) {
          animation.pause()
          held.push(animation)
        }
      }
      requestAnimationFrame(hold)
    }
    requestAnimationFrame(hold)
    return {
      noted,
      /** Whether the view transition has started the picture's animation. */
      isPictureHeld: (): boolean => held.length > 0,
      /** Where the picture of "you are here" stands in the window, `ms` into its animation, and how long that animation lasts. */
      pictureAt: (ms: number): { y: number; durationMs: number } => {
        const [animation] = held
        // The picture's animation is held by the time a test asks
        if (animation) {
          animation.currentTime = ms
        }
        const matrix = new DOMMatrixReadOnly(
          getComputedStyle(
            document.documentElement,
            '::view-transition-group(site-nav-current)',
          ).transform,
        )
        return {
          y: matrix.m42,
          durationMs: Number(animation?.effect?.getComputedTiming().duration),
        }
      },
      /** Lets the change of page go on as it would have. */
      release: (): void => {
        // Each held animation runs on to its end
        for (const animation of held) {
          animation.finish()
        }
      },
    }
  })
}

/**
 * Lists the rows that stood in the window on the page that left and stand elsewhere on the page that came.
 *
 * @param before - The tree as the page was leaving.
 * @param after - The tree as the new page was swapped in.
 * @returns Each row that moved, by its address, with how far it moved in pixels; empty when every row stood still.
 */
function rowsThatMoved(
  before: TreeMoment,
  after: TreeMoment,
): { href: string; shiftPx: number }[] {
  return before.rows
    .map((row) => {
      const rowAfter = after.rows.find(({ href }) => href === row.href)
      return { href: row.href, shiftPx: (rowAfter?.y ?? NaN) - row.y }
    })
    .filter(({ shiftPx }) => !(Math.abs(shiftPx) <= SAME_PLACE_TOLERANCE_PX))
}

/**
 * Finds the row of the tree that says where the reader is.
 *
 * @param moment - The tree at one moment of a change of page.
 * @returns The row of the page on screen at that moment.
 * @throws When no drawn row of the tree is the page's own.
 */
function currentRowOf(moment: TreeMoment): TreeMoment['rows'][number] {
  const row = moment.rows.find(({ isCurrent }) => isCurrent)
  // Every page of the Atlas has its row in the tree
  if (!row) {
    throw new Error('No row of the tree is "you are here"')
  }
  return row
}

/**
 * Opens the page of Drawer in a desktop window, with the window scrolled down to the pager at the foot of the page,
 * where the footer pushes the sticky sidebar up out of its place under the top bar.
 *
 * The window is scrolled at once (`behavior: 'instant'`; Blume's `scroll-behavior: smooth` would scroll on while the test
 * reads), to the place where the panel's top is at {@link PANEL_PUSHED_UP_TO_PX}.
 *
 * @param page - The page.
 */
async function openDrawerAtItsPager(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/atlas/components/drawer')
  const panel = page.locator('[data-blume-nav-drawer]')
  // Blume's script has scrolled the long list to the row of Drawer
  await expect
    .poll(async () => panel.evaluate((element) => element.scrollTop))
    .toBeGreaterThan(1000)
  // At the very foot of the page the panel is as high as the footer pushes it; every pixel the window scrolls back lowers it by one
  await page.evaluate(() => {
    scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: 'instant',
    })
  })
  const topAtFoot = await panel.evaluate(
    (element) => element.getBoundingClientRect().top,
  )
  await page.evaluate((scrollBackPx) => {
    scrollBy({ top: -scrollBackPx, behavior: 'instant' })
  }, PANEL_PUSHED_UP_TO_PX - topAtFoot)
  await expect
    .poll(async () =>
      panel.evaluate((element) => element.getBoundingClientRect().top),
    )
    .toBeLessThan(PUSHED_UP_MOST_PX)
}

/**
 * Presses the pager's Next link of Drawer where it stands, and waits until the router has swapped the new page in.
 *
 * The press is the pointer's own, at the link's place: Playwright's `click` scrolls the window first when it judges the
 * link not in view, and Firefox's scroll moved the sidebar's panel after the state the test had arranged.
 *
 * @param page - The page.
 * @param probe - The probe of {@link probeOfTree}.
 */
async function pressNextAndWaitForTheSwap(
  page: Page,
  probe: Awaited<ReturnType<typeof probeOfTree>>,
): Promise<void> {
  const box = await page
    .getByRole('navigation', { name: 'Pagination' })
    .getByRole('link', { name: /Drill-down menu/u })
    .boundingBox()
  // A link that is drawn has a box
  if (!box) {
    throw new Error('The pager has no Next link in view')
  }
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect(page).toHaveURL('/atlas/components/drill-down-menu')
  await expect
    .poll(async () => probe.evaluate((tool) => tool.noted.after !== null))
    .toBe(true)
}

/**
 * Reads the two moments a probe noted.
 *
 * @param probe - The probe of {@link probeOfTree}, after the router has swapped the page.
 * @returns The tree as the old page was leaving and as the new page came in.
 * @throws When the router has not swapped a page yet.
 */
async function momentsOf(
  probe: Awaited<ReturnType<typeof probeOfTree>>,
): Promise<{ before: TreeMoment; after: TreeMoment }> {
  const { before, after } = await probe.evaluate((tool) => tool.noted)
  // Both events have fired once the page is swapped in
  if (!before || !after) {
    throw new Error('The router has not swapped the page yet')
  }
  return { before, after }
}

test.describe(
  'a change of page by the pager, at the foot of a long page',
  { tag: '@desktop' },
  () => {
    test('moves "you are here" from the row of Drawer to the next row of the sidebar and leaves every other row where it stood, over 480 ms', async ({
      page,
    }) => {
      // Arrange
      await openDrawerAtItsPager(page)
      const probe = await probeOfTree(page)

      // Act
      await pressNextAndWaitForTheSwap(page, probe)
      await expect
        .poll(async () => probe.evaluate((tool) => tool.isPictureHeld()))
        .toBe(true)
      const pictures = await probe.evaluate((tool) =>
        [0, 120, 240, 360, 480].map((ms) => tool.pictureAt(ms)),
      )
      await probe.evaluate((tool) => {
        tool.release()
      })
      const { before, after } = await momentsOf(probe)

      // Assert
      // The footer had pushed the sidebar up: this is the state the fault needed
      expect(before.top).toBeLessThan(PUSHED_UP_MOST_PX)
      expect(before.top).toBeGreaterThan(PUSHED_UP_LEAST_PX)
      // Every row that stood in the window before the change stands there when the new page is swapped in: the tree does not jump
      expect(before.rows.length).toBeGreaterThan(10)
      expect(rowsThatMoved(before, after)).toEqual([])
      // "You are here" is on the next row of the list: one row lower, over no other row
      const currentBefore = currentRowOf(before)
      const currentAfter = currentRowOf(after)
      expect(currentBefore.href).toBe('/atlas/components/drawer')
      expect(currentAfter.href).toBe('/atlas/components/drill-down-menu')
      expect(currentAfter.y - currentBefore.y).toBeGreaterThan(0)
      expect(currentAfter.y - currentBefore.y).toBeLessThanOrEqual(
        ROW_HEIGHT_MAX_PX,
      )
      // One row of the tree carries the name the picture is made under, on the page that leaves and on the page that comes
      expect([before.names, after.names]).toEqual([1, 1])
      // The picture moves, over 480ms, and at no moment of it is more than one row from where it started
      const pictureYs = pictures.map(({ y }) => y)
      const pictureTravelPx = Math.max(...pictureYs) - Math.min(...pictureYs)
      expect(new Set(pictures.map(({ durationMs }) => durationMs))).toEqual(
        new Set([480]),
      )
      expect(pictureTravelPx).toBeGreaterThan(0)
      expect(pictureTravelPx).toBeLessThanOrEqual(ROW_HEIGHT_MAX_PX)
    })

    test.describe('without motion', () => {
      test.use({ reducedMotion: 'reduce' })

      test('leaves every row of the sidebar where it stood when the next page is swapped in, so that the tree does not jump', async ({
        page,
      }) => {
        // Arrange
        await openDrawerAtItsPager(page)
        const probe = await probeOfTree(page)

        // Act
        await pressNextAndWaitForTheSwap(page, probe)
        const { before, after } = await momentsOf(probe)

        // Assert
        expect(before.top).toBeLessThan(PUSHED_UP_MOST_PX)
        expect(before.rows.length).toBeGreaterThan(10)
        expect(rowsThatMoved(before, after)).toEqual([])
      })
    })

    test('scrolls the sidebar once, to the row of a page that lies far down the list, and leaves it there', async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width: 1280, height: 800 })
      await page.goto('/atlas/components/accordion')
      await expect(
        page.locator('[data-blume-nav-tree] a[aria-current="page"]:visible'),
      ).toBeVisible()
      const probe = await probeOfTree(page)
      // The last row of the area: far below the window's foot, so the tree has to scroll to it
      const farHref = await page
        .locator('[data-blume-nav-tree] a[href^="/atlas/components/"]:visible')
        .last()
        .getAttribute('href')
      await page.evaluate((href) => {
        const link = document.createElement('a')
        link.href = href ?? '/'
        link.textContent = 'A far page'
        link.id = 'far-page'
        document.querySelector('[data-blume-page-end]')?.append(link)
      }, farHref)

      // Act
      await page.locator('#far-page').click()
      await expect(page).toHaveURL(farHref ?? '/')
      await expect
        .poll(async () => probe.evaluate((tool) => tool.noted.after !== null))
        .toBe(true)
      const { after } = await momentsOf(probe)
      await expect(
        page.locator('[data-blume-nav-tree] a[aria-current="page"]:visible'),
      ).toBeInViewport()
      const scrollTopAtRest = await page
        .locator('[data-blume-nav-drawer]')
        .evaluate((element) => element.scrollTop)

      // Assert
      // The tree came to the row when the page was swapped in, and nothing moved it again while the move went on
      expect(after.scrollTop).toBeGreaterThan(1000)
      expect(Math.abs(scrollTopAtRest - after.scrollTop)).toBeLessThanOrEqual(
        SAME_PLACE_TOLERANCE_PX,
      )
      expect(after.names).toBe(1)
    })

    test('keeps the sidebar scroll steady instead of jumping seven rows when moving by the pager from the very foot of Drawer', async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width: 1280, height: 800 })
      await page.goto('/atlas/components/drawer')
      const panel = page.locator('[data-blume-nav-drawer]')
      await expect
        .poll(async () => panel.evaluate((element) => element.scrollTop))
        .toBeGreaterThan(1000)
      const scrollTopBefore = await panel.evaluate(
        (element) => element.scrollTop,
      )
      await page.evaluate(() => {
        scrollTo({
          top: document.documentElement.scrollHeight,
          behavior: 'instant',
        })
      })
      const probe = await probeOfTree(page)

      // Act
      await pressNextAndWaitForTheSwap(page, probe)
      const { after } = await momentsOf(probe)
      const currentAfter = currentRowOf(after)

      // Assert
      expect(Math.abs(after.scrollTop - scrollTopBefore)).toBeLessThanOrEqual(
        SAME_PLACE_TOLERANCE_PX,
      )
      expect(currentAfter.href).toBe('/atlas/components/drill-down-menu')
      expect(currentAfter.y).toBeGreaterThan(300)
    })
  },
)
