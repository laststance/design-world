import { chromium, expect, test } from '@playwright/test'
import type { Browser, Page } from '@playwright/test'

import { measureHitAreas } from './hit-area.ts'
import { holdThePageClock, turnThePageClock } from './page-clock.ts'
import { pressTab } from './tab-key.ts'

/** The three specimens of the devtools group that need script: their pages. */
const TRACE_PAGE = '/specimens/trace-viewer--async-lanes'
const ENGINE_PAGE = '/specimens/status-bar--engine-and-resource-status-bar'
const INSPECTOR_PAGE = '/specimens/inspector--token-aware-property-inspector'

/** The windows the specimens must hold in without a sideways scroll: the stage's narrowest, a phone, a tablet and a laptop. */
const WIDTHS = [
  { width: 342, height: 844 },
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

/** A touch screen as a test uses it: its page, which the test closes with {@link TouchScreen.close}. */
interface TouchScreen {
  /** The page, open on the specimen. */
  readonly page: Page
  /** Closes the browser. */
  readonly close: () => Promise<void>
}

/**
 * Opens a specimen and waits until its island has run.
 *
 * @param page - The page.
 * @param address - The specimen page's address.
 */
async function openSpecimen(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Opens a specimen on a touch screen: a Chromium whose one pointer is a finger, in a mobile window of the given width.
 * It launches a browser of its own, because those settings belong to a launch, not to a context.
 *
 * @param baseURL - Where the suite's server answers, which the config gives every test.
 * @param address - The specimen page's address.
 * @param size - The window's width and height.
 * @returns The touch screen.
 */
async function openOnTouchScreen(
  baseURL: string | undefined,
  address: string,
  size: { readonly width: number; readonly height: number },
): Promise<TouchScreen> {
  const browser: Browser = await chromium.launch(TOUCH_SCREEN)
  const context = await browser.newContext({
    baseURL,
    viewport: size,
    hasTouch: true,
    isMobile: true,
  })
  const page = await context.newPage()
  await openSpecimen(page, address)
  return {
    page,
    close: async (): Promise<void> => {
      await browser.close()
    },
  }
}

/**
 * Reads how far the page and its scrolling main reach beyond their window, sideways.
 *
 * @param page - The page.
 * @returns The overflow in pixels; zero or less means none.
 */
async function sidewaysOverflow(page: Page): Promise<number> {
  return page.evaluate(() => {
    const scroller = document.querySelector('main')
    return Math.max(
      document.documentElement.scrollWidth - window.innerWidth,
      (scroller?.scrollWidth ?? 0) - (scroller?.clientWidth ?? 0),
    )
  })
}

// Each page holds in each window without a sideways scroll
for (const address of [TRACE_PAGE, ENGINE_PAGE, INSPECTOR_PAGE]) {
  // Each of the four windows gets a test of its own
  for (const size of WIDTHS) {
    test(`${address} fits a ${String(size.width)} px window without a sideways scroll`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize(size)

      // Act
      await openSpecimen(page, address)
      const overflowPx = await sidewaysOverflow(page)

      // Assert
      expect(overflowPx).toBeLessThanOrEqual(0)
    })
  }
}

// Every control of each page takes a press of a finger over 44 by 44 px, on a phone and on a tablet
for (const address of [TRACE_PAGE, ENGINE_PAGE, INSPECTOR_PAGE]) {
  // The phone and the tablet each get a test of their own
  for (const size of [WIDTHS[1], WIDTHS[2]]) {
    test(
      `${address} offers a hit area of 44 by 44 px for every control on a touch screen ${String(size.width)} px wide`,
      { tag: '@chromium' },
      async ({ baseURL }) => {
        // Arrange
        const screen = await openOnTouchScreen(baseURL, address, size)

        // Act
        const areas = await measureHitAreas(screen.page.locator('html'))
        await screen.close()

        // Assert
        expect(areas.length).toBeGreaterThan(0)
        expect(
          areas.filter(({ isEnough }) => !isEnough).map(({ target }) => target),
        ).toEqual([])
      },
    )
  }
}

test('the lanes of the trace are one Tab stop, and the arrow keys move the choice between boxes with its line boxed in the source', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, TRACE_PAGE)
  const status = page.getByRole('status').first()
  const lanes = page.getByRole('group', { name: /^Boxes by lane and step/u })

  // Act
  // Tab until the focus is on a box of the lanes
  for (let presses = 0; presses < 20; presses += 1) {
    await pressTab(page)
    const isOnBox = await page.evaluate(
      () => document.activeElement?.closest('[data-zoom]') !== null,
    )
    // The first box that takes the focus ends the walk
    if (isOnBox) {
      break
    }
  }
  const firstStop = await page.evaluate(
    () => document.activeElement?.textContent,
  )
  await page.keyboard.press('ArrowDown')
  const afterDown = await status.textContent()
  await page.keyboard.press('ArrowRight')
  const afterRight = await status.textContent()
  await pressTab(page)
  const isStillInLanes = await page.evaluate(
    () => document.activeElement?.closest('[data-zoom]') !== null,
  )

  // Assert
  expect(firstStop).toContain('resize')
  expect(afterDown).toBe('Chosen: cache, line 7, ran 3 times, lane 2.')
  expect(afterRight).toBe('Chosen: trim, line 8, ran 2 times, lane 3.')
  expect(isStillInLanes).toBe(false)
  await expect(page.locator('[data-chosen]')).toHaveCount(1)
  await expect(page.locator('[data-boxed]')).toHaveText('trim')
  await expect(lanes.locator('[aria-pressed="true"]')).toHaveCount(1)
})

test(
  'a tap on a box of the trace moves the choice to it, and the source pane shows its boxed line on a phone',
  { tag: '@chromium' },
  async ({ baseURL }) => {
    // Arrange
    const screen = await openOnTouchScreen(baseURL, TRACE_PAGE, WIDTHS[1])
    const { page } = screen
    const getNotes = page.getByRole('button', { name: /^getNotes/u })

    // Act
    await getNotes.tap()
    const status = await page.getByRole('status').first().textContent()
    await page.getByRole('radio', { name: 'Source' }).tap()
    const isLineShown = await page.locator('[data-chosen]').isVisible()
    const boxed = await page.locator('[data-boxed]').textContent()
    await screen.close()

    // Assert
    expect(status).toBe('Chosen: getNotes, line 8, ran 1 time, lane 3.')
    expect(isLineShown).toBe(true)
    expect(boxed).toBe('getNotes')
  },
)

test('stopping the engine by mouse says so in the bar and empties the figures, and starting it again passes through starting to running', async ({
  page,
}) => {
  // Arrange
  // The engine starts on a timer of 1200 ms, which the test holds from before the press: on the wall's clock a stall
  // could pass the start before the read (#1081)
  await page.clock.install()
  await openSpecimen(page, ENGINE_PAGE)
  const bar = page.getByRole('group', { name: 'Engine status' })
  await holdThePageClock(page)

  // Act
  await page.getByRole('button', { name: 'Stop engine' }).click()
  const whenStopped = await bar.textContent()
  await page.getByRole('button', { name: 'Start engine' }).click()
  const whileStarting = await bar.getByRole('status').textContent()
  await turnThePageClock(page, 1200)

  // Assert
  expect(whenStopped).toContain('Engine stopped')
  expect(whenStopped).toContain('Memory --')
  expect(whileStarting).toBe('Engine starting')
  await expect(bar.getByRole('status')).toHaveText('Engine running', {
    timeout: 5_000,
  })
  await expect(bar).toContainText('970 MB of 4.0 GB')
})

test('starting a service by keyboard raises the memory figure in the bar, and the bar stays one block on the narrowest window', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize(WIDTHS[0])
  await openSpecimen(page, ENGINE_PAGE)
  const bar = page.getByRole('group', { name: 'Engine status' })
  const start = page.getByRole('button', { name: 'Start queue-worker' })

  // Act
  await start.focus()
  await page.keyboard.press('Space')
  const barBox = await bar.boundingBox()

  // Assert
  await expect(bar).toContainText('1.7 GB of 4.0 GB')
  await expect(
    page.getByRole('button', { name: 'Stop queue-worker' }),
  ).toBeVisible()
  expect(barBox?.width).toBeLessThanOrEqual(WIDTHS[0].width)
  await expect(bar).toBeVisible()
})

test('choosing a layer by keyboard rebuilds the inspector, typing a position moves the shape and a new shade of a token changes every card bound to it', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, INSPECTOR_PAGE)
  const panel = page.locator('[aria-labelledby="inspector-title"]')
  const layer = page.getByRole('button', { name: 'Card B shape' })

  // Act
  await layer.focus()
  await page.keyboard.press('Enter')
  await expect(panel).toContainText('Card B, shape')
  const sections = await panel
    .getByRole('heading', { level: 3 })
    .allTextContents()
  await panel.getByLabel('X', { exact: true }).fill('60')
  const leftOfCardA = await page
    .locator('[data-selected]')
    .evaluate((element) =>
      element instanceof HTMLElement ? element.style.left : '',
    )
  await panel.getByRole('button', { name: 'Try another shade' }).click()

  // Assert
  expect(sections).toEqual(['Position', 'Size', 'Appearance', 'Fill'])
  expect(leftOfCardA).toBe('21.4286%')
  await expect(panel).toContainText('shade 2 of 3')
  await expect
    .poll(async () =>
      page
        .locator('div')
        .evaluateAll(
          (elements) =>
            elements.filter(
              (element) =>
                getComputedStyle(element).backgroundColor ===
                'rgb(61, 138, 112)',
            ).length,
        ),
    )
    .toBe(2)
})

test(
  'a tap on a layer of the inspector chooses it and a tap on a section header folds it on a phone',
  { tag: '@chromium' },
  async ({ baseURL }) => {
    // Arrange
    const screen = await openOnTouchScreen(baseURL, INSPECTOR_PAGE, WIDTHS[1])
    const { page } = screen
    const panel = page.locator('[aria-labelledby="inspector-title"]')

    // Act
    await page.getByRole('button', { name: 'Closing frame' }).tap()
    const heading = await panel.textContent()
    const fill = panel.getByRole('button', { name: /^Fill/u })
    await fill.tap()
    const isExpanded = await fill.getAttribute('aria-expanded')
    await screen.close()

    // Assert
    expect(heading).toContain('Closing, frame')
    expect(isExpanded).toBe('false')
  },
)
