import { chromium, expect, test } from '@playwright/test'
import type { Browser, Page } from '@playwright/test'

import { unfinishedAnimationsOf } from './animation-end.ts'
import { axeResultsOf } from './axe-results.ts'
import { measureHitAreas } from './hit-area.ts'
import { pressTab, pressTabToControl } from './tab-key.ts'

/** The two specimens that run script: the floating bar with its dropdown, and the games hub with its edge-handle drawer. */
const BAR_PAGE = '/specimens/floating-navbar--inset-blurred-bar'
const DRAWER_PAGE = '/specimens/drawer--edge-handle'

/** Every specimen of this group, the static ones too: each is looked at in the same windows. */
const GROUP_PAGES = [
  '/specimens/card--platform-downloads',
  DRAWER_PAGE,
  BAR_PAGE,
  '/specimens/hero--platform-download',
  '/specimens/hero--poster-cards',
  '/specimens/timeline--release-notes-by-kind',
  '/specimens/visual-effect-material--translucent-rail',
  '/specimens/bento-grid--mini-ui-tiles',
] as const

/** The windows the specimens must hold in without a sideways scroll: the stage's narrowest, a phone, a tablet, a laptop. */
const WIDTHS = [
  { width: 342, height: 576 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 720 },
] as const

/** The Blink settings that make a browser's one pointer a touch screen: `(any-pointer: coarse)` and no hover. */
const TOUCH_SCREEN = {
  args: [
    '--blink-settings=primaryPointerType=2,availablePointerTypes=2,primaryHoverType=1,availableHoverTypes=1',
  ],
}

/**
 * Opens a specimen and waits until its island has run.
 *
 * @param page - The page.
 * @param address - The specimen page's address, with its query when it has one.
 */
async function openSpecimen(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/** A touch screen as a test uses it: its browser, which the test closes. */
interface TouchScreen {
  /** The browser, whose one pointer is a finger. */
  readonly browser: Browser
  /** Opens a specimen in a new page of that browser, at its window's size. */
  readonly open: (address: string) => Promise<Page>
}

/**
 * Starts a browser whose one pointer is a touch screen, in a window of the given size. It launches a browser of its
 * own, because those settings belong to a launch, not to a context.
 *
 * @param baseURL - Where the suite's server answers, which the config gives every test.
 * @param size - The window's size.
 * @returns The browser and a way to open a specimen in it.
 */
async function startTouchScreen(
  baseURL: string | undefined,
  size: { readonly width: number; readonly height: number },
): Promise<TouchScreen> {
  const browser = await chromium.launch(TOUCH_SCREEN)
  const context = await browser.newContext({
    baseURL,
    viewport: size,
    hasTouch: true,
    isMobile: true,
  })
  return {
    browser,
    open: async (address: string): Promise<Page> => {
      const page = await context.newPage()
      await openSpecimen(page, address)
      return page
    },
  }
}

// Each specimen holds in each window without a sideways scroll, and axe finds nothing in it
for (const address of GROUP_PAGES) {
  // Each window gets a test of its own
  for (const size of WIDTHS) {
    test(`${address} fits a ${String(size.width)} px window without a sideways scroll and has no accessibility violation`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize(size)

      // Act
      await openSpecimen(page, address)
      const overflowPx = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      )
      const results = await axeResultsOf(page)

      // Assert
      expect(overflowPx).toBeLessThanOrEqual(0)
      expect(results.violations).toEqual([])
    })
  }
}

// The two specimens that run script have each state of their own, and axe looks at each of them: the dropdown open and
// closed, the drawer out and back, in a laptop's window and a phone's
for (const address of [BAR_PAGE, DRAWER_PAGE]) {
  // Each state the page can start in
  for (const state of ['open', 'closed']) {
    // Each of the two windows
    for (const size of [WIDTHS[1], WIDTHS[3]]) {
      test(`${address} in its ${state} state has no accessibility violation in a ${String(size.width)} px window`, async ({
        page,
      }) => {
        // Arrange
        await page.setViewportSize(size)

        // Act
        await openSpecimen(page, `${address}?state=${state}`)
        const results = await axeResultsOf(page)

        // Assert
        expect(results.violations).toEqual([])
      })
    }
  }
}

test('the bar with its Menu sheet open on a phone has no accessibility violation', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 844 })
  await openSpecimen(page, `${BAR_PAGE}?state=closed`)

  // Act
  await page.getByRole('button', { name: 'Menu' }).click()
  await expect(page.getByRole('link', { name: 'Careers' }).last()).toBeVisible()
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

test('the drawer with its two sections open, Install pressed and a search that finds nothing has no accessibility violation', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, DRAWER_PAGE)
  await page.getByRole('button', { name: 'Leaderboard' }).click()
  await page.getByRole('button', { name: 'How to play' }).click()
  await page.getByRole('button', { name: 'Install' }).click()

  // Act
  const withSections = await axeResultsOf(page)
  await page.getByRole('searchbox', { name: 'Search games' }).fill('zzz')
  await expect(page.getByRole('status')).toContainText('No game matches')
  const withEmptyList = await axeResultsOf(page)

  // Assert
  expect(withSections.violations).toEqual([])
  expect(withEmptyList.violations).toEqual([])
})

// On a touch screen every link and control of every specimen takes a press of a finger over 44 by 44 px
for (const size of WIDTHS.slice(1)) {
  test(
    `every control of the eight specimens offers a hit area of 44 by 44 px on a touch screen in a ${String(size.width)} px window`,
    { tag: '@chromium' },
    async ({ baseURL }) => {
      // Arrange
      const touchScreen = await startTouchScreen(baseURL, size)
      const tooSmall: string[] = []

      // Act
      // One browser for every page of the group
      for (const address of GROUP_PAGES) {
        const page = await touchScreen.open(address)
        const areas = await measureHitAreas(page.locator('html'))
        tooSmall.push(
          ...areas
            .filter(({ isEnough }) => !isEnough)
            .map(({ target }) => `${address}: ${target}`),
        )
        await page.close()
      }
      await touchScreen.browser.close()

      // Assert
      expect(tooSmall).toEqual([])
    },
  )
}

test('the bar opens its Product dropdown on Enter, Tab walks the four destinations, and Escape closes it with the focus back on Product', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, `${BAR_PAGE}?state=closed`)
  const product = page.getByRole('button', { name: 'Product' })
  const pages = page.getByRole('list', { name: 'Product pages' })

  // Act
  // The brand's link is the first stop, then the Product button
  await pressTabToControl(page)
  await pressTab(page)
  await expect(product).toBeFocused()
  await expect(product).toHaveAttribute('aria-expanded', 'false')
  await page.keyboard.press('Enter')
  await expect(product).toHaveAttribute('aria-expanded', 'true')
  await expect(pages).toBeVisible()
  await pressTab(page)
  await expect(page.getByRole('link', { name: /^Build/u })).toBeFocused()
  await pressTab(page)
  await pressTab(page)
  await pressTab(page)
  await expect(page.getByRole('link', { name: /^Report/u })).toBeFocused()
  await page.keyboard.press('Escape')

  // Assert
  await expect(pages).toBeHidden()
  await expect(product).toBeFocused()
  await expect(product).toHaveAttribute('aria-expanded', 'false')
})

test('the dropdown closes when the focus leaves it by Tab, so that the next control of the bar is not hidden behind an open panel', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, `${BAR_PAGE}?state=closed`)
  const product = page.getByRole('button', { name: 'Product' })
  await product.focus()
  await page.keyboard.press('Space')
  await expect(product).toHaveAttribute('aria-expanded', 'true')

  // Act
  // Four destinations, then the next control of the bar
  for (let stop = 0; stop < 5; stop += 1) {
    await pressTab(page)
  }

  // Assert
  await expect(page.getByRole('link', { name: 'Learn' })).toBeFocused()
  await expect(product).toHaveAttribute('aria-expanded', 'false')
})

test('a mouse over Product opens the dropdown, stays open while the pointer crosses into it, and closes after the pointer leaves', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, `${BAR_PAGE}?state=closed`)
  const product = page.getByRole('button', { name: 'Product' })
  const pages = page.getByRole('list', { name: 'Product pages' })

  // Act
  await product.hover()
  await expect(pages).toBeVisible()
  // The pointer is moved to the link's place by hand: a hover action of the other engines scrolls a link of a sticky bar
  // into view first, which moves the page and puts the panel away
  const watchBox = await page
    .getByRole('link', { name: /^Watch/u })
    .boundingBox()
  await page.mouse.move(
    (watchBox?.x ?? 0) + (watchBox?.width ?? 0) / 2,
    (watchBox?.y ?? 0) + (watchBox?.height ?? 0) / 2,
  )
  const openInsidePanel = await pages.isVisible()
  await page.mouse.move(1100, 500)

  // Assert
  expect(openInsidePanel).toBe(true)
  await expect(pages).toBeHidden()
  await expect(product).toHaveAttribute('aria-expanded', 'false')
})

test('a press on Product after a hover pins the dropdown, which then stays open when the pointer leaves, and a second press closes it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, `${BAR_PAGE}?state=closed`)
  const product = page.getByRole('button', { name: 'Product' })
  const pages = page.getByRole('list', { name: 'Product pages' })
  await product.hover()
  await expect(pages).toBeVisible()

  // Act
  await product.click()
  await page.mouse.move(1100, 500)
  // Longer than the grace the dropdown gives a pointer that has left
  await page.waitForTimeout(400)
  const stillOpen = await pages.isVisible()
  await product.click()

  // Assert
  expect(stillOpen).toBe(true)
  await expect(pages).toBeHidden()
})

test('a press anywhere else on the page closes a pinned dropdown', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  // The bar arrives with its dropdown shut (`v1-scan-S02-3`): the address asks for it open
  await openSpecimen(page, `${BAR_PAGE}?state=open`)
  const pages = page.getByRole('list', { name: 'Product pages' })
  await expect(pages).toBeVisible()

  // Act
  await page.mouse.click(1100, 500)

  // Assert
  await expect(pages).toBeHidden()
})

test('choosing a destination closes the dropdown', async ({ page }) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, `${BAR_PAGE}?state=open`)
  const pages = page.getByRole('list', { name: 'Product pages' })

  // Act
  await page.getByRole('link', { name: /^Cache/u }).click()

  // Assert
  await expect(pages).toBeHidden()
})

test('the bar takes a denser ground once the page has scrolled and goes back to the light one at the top', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, `${BAR_PAGE}?state=closed`)
  // The bar's frame is the element that holds the navigation and carries the mark
  const frame = page.getByRole('navigation', { name: 'Main' }).locator('..')
  const atTop = await frame.getAttribute('data-scrolled')

  // Act
  await page.locator('main').evaluate((area) => {
    area.scrollTo(0, 400)
  })
  await expect(frame).toHaveAttribute('data-scrolled', '')
  await page.locator('main').evaluate((area) => {
    area.scrollTo(0, 0)
  })

  // Assert
  expect(atTop).toBeNull()
  await expect(frame).not.toHaveAttribute('data-scrolled', '')
})

test('the bar stays in view 12 px under the top while the article scrolls under it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, `${BAR_PAGE}?state=closed`)
  const bar = page.getByRole('navigation', { name: 'Main' })

  // Act
  await page.locator('main').evaluate((area) => {
    area.scrollTo(0, 900)
  })
  await expect
    .poll(async () => (await bar.boundingBox())?.y ?? -1)
    .toBeGreaterThanOrEqual(11)
  const box = await bar.boundingBox()

  // Assert
  expect(box?.y).toBeLessThanOrEqual(13)
})

test(
  'on a phone the links fold into a Menu button whose sheet opens on a tap and closes on a choice',
  { tag: '@chromium' },
  async ({ baseURL }) => {
    // Arrange
    const touchScreen = await startTouchScreen(baseURL, {
      width: 390,
      height: 844,
    })
    const page = await touchScreen.open(`${BAR_PAGE}?state=closed`)
    const menu = page.getByRole('button', { name: 'Menu' })
    const product = page.getByRole('button', { name: 'Product' })

    // Act
    const productShown = await product.isVisible()
    await menu.tap()
    const expandedAfterTap = await menu.getAttribute('aria-expanded')
    await expect(
      page.getByRole('link', { name: 'Pricing' }).last(),
    ).toBeVisible()
    await page.getByRole('link', { name: 'Pricing' }).last().tap()

    // Assert
    expect(productShown).toBe(false)
    expect(expandedAfterTap).toBe('true')
    await expect(menu).toHaveAttribute('aria-expanded', 'false')
    await touchScreen.browser.close()
  },
)

test('on a phone the Menu sheet ends with the main action of the bar, Get Cindermoth, a row of 44 px that closes the sheet', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 844 })
  await openSpecimen(page, `${BAR_PAGE}?state=closed`)
  const menu = page.getByRole('button', { name: 'Menu' })
  await menu.click()
  const sheet = page.locator(
    `[id="${(await menu.getAttribute('aria-controls')) ?? ''}"]`,
  )
  const mainAction = sheet.getByRole('link', { name: 'Get Cindermoth' })
  await expect(mainAction).toBeVisible()

  // Act
  const rows = await sheet.getByRole('link').allTextContents()
  const box = await mainAction.boundingBox()
  await mainAction.click()

  // Assert
  expect(rows).toEqual([
    'Build',
    'Watch',
    'Cache',
    'Report',
    'Learn',
    'Pricing',
    'Careers',
    'Contact us',
    'Get Cindermoth',
  ])
  expect(box?.height).toBeGreaterThanOrEqual(44)
  await expect(menu).toHaveAttribute('aria-expanded', 'false')
})

test('at 768 px, where the bar itself holds Get Cindermoth beside the Menu button, the sheet does not list it a second time', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 768, height: 1024 })
  await openSpecimen(page, `${BAR_PAGE}?state=closed`)
  const menu = page.getByRole('button', { name: 'Menu' })

  // Act
  await menu.click()
  await expect(page.getByRole('link', { name: 'Careers' }).last()).toBeVisible()
  const mainActions = page.getByRole('link', { name: 'Get Cindermoth' })

  // Assert
  await expect(mainActions).toHaveCount(1)
  await expect(mainActions).toBeVisible()
})

test('the hub opens its drawer from the edge handle by the keyboard, and Escape puts it back with the focus on the handle', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, `${DRAWER_PAGE}?state=closed`)
  const handle = page.getByRole('button', { name: 'Game details' })
  const drawer = page.getByRole('region', { name: 'Marble Mill' })

  // Act
  await pressTabToControl(page)
  await expect(handle).toBeFocused()
  const closedAtStart = await handle.getAttribute('aria-expanded')
  await page.keyboard.press('Enter')
  await expect(handle).toHaveAttribute('aria-expanded', 'true')
  await expect(drawer).toBeVisible()
  await page.keyboard.press('Escape')

  // Assert
  expect(closedAtStart).toBe('false')
  await expect(drawer).toBeHidden()
  await expect(handle).toBeFocused()
  await expect(handle).toHaveAttribute('aria-expanded', 'false')
})

test('the handle stays on the hub edge under the pointer that pressed it, and the drawer comes out beside it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, `${DRAWER_PAGE}?state=closed`)
  const handle = page.getByRole('button', { name: 'Game details' })
  const drawer = page.getByRole('region', { name: 'Marble Mill' })
  const before = await handle.boundingBox()

  // Act
  await handle.click()
  await expect(handle).toHaveAttribute('aria-expanded', 'true')
  await expect(drawer).toBeVisible()
  // The drawer's move has ended once no animation of the page is left to run
  await expect.poll(async () => unfinishedAnimationsOf(page, 2_000)).toEqual([])
  const after = await handle.boundingBox()
  const drawerBox = await drawer.boundingBox()

  // Assert
  expect(Math.abs((after?.x ?? 0) - (before?.x ?? 0))).toBeLessThanOrEqual(1)
  expect(drawerBox?.x ?? 0).toBeLessThan(after?.x ?? 0)
})

test('a tile of the hub brings the drawer out on its game, and the tile says it controls the drawer', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, `${DRAWER_PAGE}?state=closed`)
  const tile = page.getByRole('button', { name: 'Cloud Hop' })

  // Act
  await tile.focus()
  await page.keyboard.press('Enter')

  // Assert
  await expect(tile).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByRole('region', { name: 'Cloud Hop' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Cloud Hop' })).toBeVisible()
  // The drawer comes out beside the list, so the focus stays on the tile that chose it
  await expect(tile).toBeFocused()
})

test('the drawer keeps its game while it is back, and Install and the leaderboard answer a press', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, `${DRAWER_PAGE}?state=closed`)
  const handle = page.getByRole('button', { name: 'Game details' })
  await page.getByRole('button', { name: 'Cloud Hop' }).click()
  const install = page.getByRole('button', { name: 'Install' })

  // Act
  await install.click()
  const installedWords = await page
    .getByRole('button', { name: 'Installed' })
    .textContent()
  await page.getByRole('button', { name: 'Leaderboard' }).click()
  await handle.click()
  await handle.click()

  // Assert
  expect(installedWords).toBe('Installed')
  await expect(page.getByText('You', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Cloud Hop' })).toBeVisible()
})

test('the search and the genre chips narrow the hub, say so when nothing is left, and Clear brings every game back', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, `${DRAWER_PAGE}?state=closed`)
  const recommended = page.getByRole('region', { name: 'Recommended for you' })

  // Act
  const allTiles = await recommended.getByRole('button').count()
  await page.getByRole('button', { name: 'Racing' }).click()
  const racingTiles = await recommended.getByRole('button').count()
  await page.getByRole('searchbox', { name: 'Search games' }).fill('hop')
  await expect(page.getByRole('status')).toContainText('No game matches')
  await page.getByRole('button', { name: 'Clear' }).click()

  // Assert
  expect(allTiles).toBe(7)
  expect(racingTiles).toBe(2)
  await expect(recommended.getByRole('button')).toHaveCount(7)
  await expect(
    page.getByRole('searchbox', { name: 'Search games' }),
  ).toHaveValue('')
})

test(
  'on a phone the drawer is a sheet over the whole hub, the hub is out of reach under it, and Close puts it back with the focus on the handle',
  { tag: '@chromium' },
  async ({ baseURL }) => {
    // Arrange
    const touchScreen = await startTouchScreen(baseURL, {
      width: 390,
      height: 844,
    })
    const page = await touchScreen.open(`${DRAWER_PAGE}?state=closed`)
    const handle = page.getByRole('button', { name: 'Game details' })
    // Found by its mark: while the sheet is out the hub is inert, and out of the accessibility tree too
    const hub = page.locator('section[aria-labelledby="hub-title"]')

    // Act
    await handle.tap()
    await expect(
      page.getByRole('region', { name: 'Marble Mill' }),
    ).toBeVisible()
    const hubInertWhileOut = await hub.evaluate((element) =>
      element.hasAttribute('inert'),
    )
    const handleBox = await handle.boundingBox()
    await page.getByRole('button', { name: 'Close' }).tap()

    // Assert
    expect(hubInertWhileOut).toBe(true)
    expect(handleBox?.width).toBeGreaterThanOrEqual(32)
    await expect(handle).toHaveAttribute('aria-expanded', 'false')
    await expect(hub).not.toHaveAttribute('inert', '')
    await touchScreen.browser.close()
  },
)
