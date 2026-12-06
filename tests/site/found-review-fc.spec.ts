import { chromium, expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { hitAreaOf, measureHitAreas } from './hit-area.ts'

/**
 * The tests that hold the closing of the findings FC1 to FC12 of the visual review of set F (#213 and #223: the
 * confirmation pages and the developer tools): the diff's gutters and counter, the mouse targets, the log that wraps, the
 * press that moves nothing, the zoom and the fold that move, the concentric corners and the digits of one width.
 */

const DIFF_PAGE = '/specimens/diff-viewer--unified-diff-gutters'
const LOG_PAGE = '/specimens/code-block--job-log-with-digest'
const SCHEDULER_PAGE = '/specimens/scheduler--week-grid-with-suggestion'
const STATUS_BAR_PAGE = '/specimens/status-bar--engine-and-resource-status-bar'
const TRACE_PAGE = '/specimens/trace-viewer--async-lanes'
const CHECKOUT_PAGE = '/specimens/express-checkout--wallet-first-payment-modal'
const INSPECTOR_PAGE = '/specimens/inspector--token-aware-property-inspector'
const CHAT_PAGE = '/specimens/chat-launcher--labelled-tile-launcher'
const ERROR_PAGE = '/specimens/error-page--timeout-mascot-links'
const CORNER_PAGE = '/specimens/fixed-positioning--corner-link-mark'
const TILT_PAGE = '/specimens/three-d-tilt--keepsake-card-tilt'
const RETURN_PAGE = '/specimens/confirmation-page--authorization-return-button'
const STARTS_PAGE = '/specimens/confirmation-page--download-starts-by-itself'
const SHARE_PAGE = '/specimens/confirmation-page--order-confirmation-with-share'
const STEPS_PAGE = '/specimens/confirmation-page--post-download-steps'
const RECEIPT_PAGE =
  '/specimens/confirmation-page--printed-receipt-confirmation'

/** The Blink settings that make a browser's one pointer a touch screen: `(any-pointer: coarse)` and no hover. */
const TOUCH_SCREEN = {
  args: [
    '--blink-settings=primaryPointerType=2,availablePointerTypes=2,primaryHoverType=1,availableHoverTypes=1',
  ],
}

/** The smallest a target is with a mouse, each way, in CSS pixels (`--hit-mouse`, `DESIGN.md`, "Hit areas"). */
const MOUSE_PX = 40

/** The smallest a target is with a finger, each way, in CSS pixels. */
const FINGER_PX = 44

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
 * Runs a test on a touch screen: a Chromium whose one pointer is a finger, in a phone's window. It launches a browser of
 * its own, because those settings belong to a launch and not to a context.
 *
 * @param baseURL - Where the suite's server answers, which the config gives every test.
 * @param address - The specimen page's address.
 * @param body - What the test does with the page.
 */
async function onTouchScreen(
  baseURL: string | undefined,
  address: string,
  body: (page: Page) => Promise<void>,
): Promise<void> {
  const browser = await chromium.launch(TOUCH_SCREEN)
  try {
    const context = await browser.newContext({
      baseURL,
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    })
    const page = await context.newPage()
    await openSpecimen(page, address)
    await body(page)
  } finally {
    await browser.close()
  }
}

// FC1: the diff

test('on a phone every row of the diff shows its new line number, with its plus button to the right of the numbers and 44px each way @chromium', async ({
  baseURL,
}) => {
  await onTouchScreen(baseURL, DIFF_PAGE, async (page) => {
    // Arrange
    const rows = page.locator('.dt tbody tr:not(.hunk)')

    // Act
    // What lies on top at the middle of each new number: the number's own cell, or the plus button
    const onTopOfNumbers = await rows.evaluateAll((trs) =>
      trs.flatMap((row) => {
        const cell = row.querySelector('.nn')
        const label = (cell?.textContent ?? '').trim()
        // A removed row has no new number to cover
        if (cell === null || !/^\d+$/u.test(label)) {
          return []
        }
        const range = document.createRange()
        range.selectNodeContents(cell)
        const box = range.getBoundingClientRect()
        const top = document.elementFromPoint(
          (box.left + box.right) / 2,
          (box.top + box.bottom) / 2,
        )
        return [
          `${label}: ${top?.closest('.add') === null ? 'number' : 'plus button'}`,
        ]
      }),
    )
    const firstPlus = await hitAreaOf(page.locator('.add').first())

    // Assert
    expect(onTopOfNumbers).toEqual([
      '12: number',
      '13: number',
      '14: number',
      '15: number',
      '16: number',
      '17: number',
    ])
    expect(firstPlus?.hit.width).toBeGreaterThanOrEqual(FINGER_PX)
    expect(firstPlus?.hit.height).toBeGreaterThanOrEqual(FINGER_PX)
  })
})

test('with a mouse each plus button of the diff is a target of 40px each way in a row of 40px', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, DIFF_PAGE)

  // Act
  const areas = await measureHitAreas(page.locator('.dt'), {
    minimum: MOUSE_PX,
  })
  const plusButtons = areas.filter(({ target }) => target.includes('add'))
  const rowHeights = await page
    .locator('.dt tbody tr:not(.hunk)')
    .evaluateAll((trs) => trs.map((row) => row.getBoundingClientRect().height))

  // Assert
  expect(plusButtons.length).toBe(8)
  expect(plusButtons.filter(({ isEnough }) => !isEnough)).toEqual([])
  expect(rowHeights).toEqual([40, 40, 40, 40, 40, 40, 40, 40])
})

test('ticking the plus buttons of the diff changes the count that the comment box shows, and unticking puts it back', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, DIFF_PAGE)
  const count = page.locator('.picked')
  const tick = (line: string) =>
    page
      .locator('.add', { hasText: `Comment on added line ${line}` })
      .locator('input')
  // The comment box opens with the first tick: take its picture there, so that the count is the one thing that differs
  await tick('14').check({ force: true })
  const withOne = await count.screenshot()

  // Act
  await tick('15').check({ force: true })
  const withTwo = await count.screenshot()
  await tick('15').uncheck({ force: true })
  const withOneAgain = await count.screenshot()

  // Assert
  expect(withTwo.equals(withOne)).toBe(false)
  expect(withOneAgain.equals(withOne)).toBe(true)
})

// FC2 and FC3: the log

test('with a mouse every line number of the log is a link of 40px each way', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, LOG_PAGE)

  // Act
  const areas = await measureHitAreas(page.locator('.log'), {
    minimum: MOUSE_PX,
  })
  const lineLinks = areas.filter(({ target }) => target.includes('ln'))

  // Assert
  expect(lineLinks.length).toBe(17)
  expect(lineLinks.filter(({ isEnough }) => !isEnough)).toEqual([])
})

test('on a phone the lines of the log wrap inside its frame, so that no line is cut and the failures can be read @chromium', async ({
  baseURL,
}) => {
  await onTouchScreen(baseURL, LOG_PAGE, async (page) => {
    // Arrange
    await expect(page.locator('.lines .tx').first()).toBeVisible()

    // Act
    const cut = await page.evaluate(() => {
      const log = document.querySelector('.log')
      const lines = [...document.querySelectorAll('.lines .tx')]
      return {
        logOverflowPx: (log?.scrollWidth ?? 0) - (log?.clientWidth ?? 0),
        cutLines: lines
          .filter((line) => line.scrollWidth > line.clientWidth)
          .map((line) => line.textContent),
      }
    })

    // Assert
    expect(cut).toEqual({ logOverflowPx: 0, cutLines: [] })
  })
})

// FC2 and FC9: the week grid

for (const width of [768, 1280]) {
  test(`with a mouse every event of the week grid is a target of 40px each way, and no title is cut that has room, in a window ${String(width)}px wide`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 900 })
    await openSpecimen(page, SCHEDULER_PAGE)

    // Act
    const areas = await measureHitAreas(page.locator('[data-scheduler-grid]'), {
      minimum: MOUSE_PX,
    })
    const cutTitles = await page.evaluate(() =>
      [...document.querySelectorAll('button[data-event]')].flatMap((block) => {
        const title = block.querySelector('span')
        const isCut =
          title !== null &&
          (title.scrollWidth > title.clientWidth ||
            title.scrollHeight > title.clientHeight + 1)
        return isCut ? [title.textContent] : []
      }),
    )

    // Assert
    expect(areas.length).toBe(17)
    expect(areas.filter(({ isEnough }) => !isEnough)).toEqual([])
    expect(cutTitles).toEqual([])
  })
}

// FC9: the status bar's figures

for (const width of [768, 1280]) {
  test(`no figure of the status bar's key parts from its unit over two lines, in a window ${String(width)}px wide`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 900 })
    await openSpecimen(page, STATUS_BAR_PAGE)

    // Act
    const broken = await page.evaluate(() =>
      [...document.querySelectorAll('.tabular-nums')]
        .filter((figure) => figure.getClientRects().length > 1)
        .map((figure) => figure.textContent),
    )

    // Assert
    expect(broken).toEqual([])
  })
}

// FC5, FC6, FC7: the confirmation pages

test('the cards of the key of the return page stay inside their frame and stand one height at 1280px', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, RETURN_PAGE)

  // Act
  const cards = await page.evaluate(() =>
    [...document.querySelectorAll('.cp-state')].map((card) => {
      const cardBox = card.getBoundingClientRect()
      const sampleBox = card
        .querySelector('.cp-sample')
        ?.getBoundingClientRect()
      return {
        height: Math.round(cardBox.height),
        reachPastTheCardPx: Math.round(
          Math.max(0, (sampleBox?.right ?? 0) - cardBox.right),
        ),
      }
    }),
  )

  // Assert
  expect(cards).toEqual([
    { height: 211, reachPastTheCardPx: 0 },
    { height: 211, reachPastTheCardPx: 0 },
    { height: 211, reachPastTheCardPx: 0 },
    { height: 211, reachPastTheCardPx: 0 },
  ])
})

/** The presses that used to push the text below them down or to move the pressed control, each with the page and the control's name. */
const PRESSES = [
  { page: STARTS_PAGE, name: 'Download it by hand' },
  { page: SHARE_PAGE, name: 'View order details' },
  { page: STEPS_PAGE, name: 'Download Finchley again' },
  { page: RECEIPT_PAGE, name: 'Back to billing' },
  { page: RETURN_PAGE, name: 'Return to Tillow' },
] as const

// Each of the presses, in each window
for (const press of PRESSES) {
  // Each window gets a test of its own
  for (const width of [390, 1280]) {
    test(`a press on "${press.name}" moves no text below it, in a window ${String(width)}px wide`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width, height: 844 })
      await openSpecimen(page, press.page)
      // The page's own words, in document order, that are drawn and are no status line: their tops are kept as they are
      await page.evaluate(() => {
        const words = [
          ...document.querySelectorAll(
            'h1, h2, h3, p, li, dt, dd, a, span, button',
          ),
        ].filter(
          (element) =>
            element.children.length === 0 &&
            (element.textContent ?? '').trim() !== '' &&
            element.closest('[role="status"], [aria-hidden="true"]') === null,
        )
        const probe = window as unknown as { __words: Element[] }
        probe.__words = words
      })
      const topsOfWords = async (): Promise<number[]> =>
        page.evaluate(() => {
          const probe = window as unknown as { __words: Element[] }
          return probe.__words.map((word) =>
            Math.round(word.getBoundingClientRect().top + window.scrollY),
          )
        })
      const before = await topsOfWords()

      // Act
      await page.getByRole('link', { name: press.name }).first().click()
      await expect(page.getByRole('status').first()).toBeVisible()
      const after = await topsOfWords()

      // Assert
      expect(before.length).toBeGreaterThan(5)
      expect(after).toEqual(before)
    })
  }
}

test('"Share by message" and "Copy link" each answer with their own sentence, and the key names the state after a press', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, SHARE_PAGE)

  // Act
  await page.getByRole('link', { name: 'Share by message' }).click()
  const afterShare = await page
    .getByRole('status')
    .filter({ visible: true })
    .allTextContents()
  await page.getByRole('link', { name: 'Copy link' }).click()
  const afterCopy = await page
    .getByRole('status')
    .filter({ visible: true })
    .allTextContents()

  // Assert
  expect(afterShare).toEqual([
    "A real shop opens the phone's share sheet here.",
  ])
  expect(afterCopy).toEqual([
    'A real shop puts the link on the clipboard here.',
  ])
  await expect(
    page.getByRole('heading', { name: 'After a press' }),
  ).toBeVisible()
})

// FC8: motion

test('zooming out the trace and folding a chain move the diagram over frames, and under reduced motion at once', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, TRACE_PAGE)
  /** Presses a button and reads a height on each frame for 400 ms, in the page, so that the test's own round trips do not spoil the frames. */
  const heightsAfterPressing = async (
    button: string,
    read: string,
  ): Promise<number[]> =>
    page.evaluate(
      async ([buttonName, readSelector]) =>
        new Promise<number[]>((resolve) => {
          const target = [...document.querySelectorAll('button')].find(
            (candidate) =>
              (candidate.textContent ?? '').startsWith(buttonName ?? ''),
          )
          const measured = document.querySelector(readSelector ?? '')
          const heights: number[] = []
          const start = performance.now()
          target?.click()
          const sample = (): void => {
            heights.push(
              Math.round(measured?.getBoundingClientRect().height ?? 0),
            )
            // The frames go on for 400 ms
            if (performance.now() - start < 400) {
              requestAnimationFrame(sample)
            } else {
              resolve(heights)
            }
          }
          sample()
        }),
      [button, read],
    )

  // Act
  const zoom = await heightsAfterPressing('Zoom out', '[data-zoom]')
  // The first fold of the tree is the open chain's
  const fold = await heightsAfterPressing('Chain from line 5', '[data-open]')

  // Assert
  // The diagram's height goes from 432 to 288 through values between, and the open chain's rows from 124 to nothing
  expect(zoom[0]).toBeGreaterThan(288)
  expect(zoom.at(-1)).toBe(288)
  expect(
    new Set(zoom.filter((height) => height > 288 && height < 432)).size,
  ).toBeGreaterThan(2)
  expect(fold[0]).toBeGreaterThan(0)
  expect(fold.at(-1)).toBe(0)
  expect(
    new Set(fold.filter((height) => height > 0 && height < 124)).size,
  ).toBeGreaterThan(2)
})

test('under reduced motion zooming out the trace is one step, and the rows of a closed chain are out of the Tab order', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, TRACE_PAGE)
  const closedChain = page.locator('#chain-from-line-8')

  // Act
  await page.getByRole('button', { name: 'Zoom out' }).click()
  const zoomedHeight = await page
    .locator('[data-zoom]')
    .evaluate((grid) => Math.round(grid.getBoundingClientRect().height))

  // Assert
  expect(zoomedHeight).toBe(288)
  await expect(closedChain).toHaveAttribute('inert', '')
  await expect(closedChain).toHaveAttribute('aria-hidden', 'true')
})

test('"See more" opens the other wallets downward: the pressed button and the sheet keep their places on every frame', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, CHECKOUT_PAGE)

  // Act
  const placesOnEachFrame = await page.evaluate(
    async () =>
      new Promise<string[]>((resolve) => {
        const button = [...document.querySelectorAll('button')].find(
          (candidate) => (candidate.textContent ?? '').includes('See more'),
        )
        const sheet = document.querySelector('[role="dialog"]')
        const places: string[] = []
        const start = performance.now()
        button?.click()
        const sample = (): void => {
          places.push(
            `${String(Math.round(button?.getBoundingClientRect().top ?? 0))} ${String(Math.round(sheet?.getBoundingClientRect().top ?? 0))}`,
          )
          // The frames go on for 400 ms
          if (performance.now() - start < 400) {
            requestAnimationFrame(sample)
          } else {
            resolve(places)
          }
        }
        sample()
      }),
  )

  // Assert
  expect(new Set(placesOnEachFrame).size).toBe(1)
  await expect(page.getByRole('button', { name: /See more/ })).toHaveAttribute(
    'aria-expanded',
    'true',
  )
})

// FC10: the one-offs of the pages

test('the timeout page has nothing under its links that reads as success', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, ERROR_PAGE)

  // Act
  const marks = await page.locator('.et-page svg').count()

  // Assert
  // The tortoise is the page's one drawing
  expect(marks).toBe(1)
})

test('the key of the launcher names the open state, with the label Close', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, CHAT_PAGE)

  // Act
  const samples = await page.locator('.samples li .cn').allTextContents()

  // Assert
  expect(samples).toEqual([
    'Default',
    'Hover',
    'Focus',
    'Pressed',
    'Unread replies',
    'Open, label Close',
  ])
  await expect(page.locator('.samples .is-open .lb')).toHaveText('Close')
})

test('at 768px the canvas of the inspector is the widest part, and the properties stand in a row of their own', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 768, height: 1024 })
  await openSpecimen(page, INSPECTOR_PAGE)

  // Act
  const widths = await page.evaluate(() => {
    const widthOf = (selector: string): number =>
      Math.round(
        document.querySelector(selector)?.getBoundingClientRect().width ?? 0,
      )
    return {
      layers: widthOf('[aria-labelledby="layers-title"]'),
      canvas: widthOf('[aria-labelledby="canvas-title"]'),
      properties: widthOf('[aria-labelledby="inspector-title"]'),
    }
  })

  // Assert
  expect(widths.canvas).toBeGreaterThan(widths.layers)
  expect(widths.canvas).toBeGreaterThan(450)
  expect(widths.properties).toBeGreaterThan(widths.canvas)
})

test('the menu button of the corner link page and the phone alert page say that they open nothing', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, CORNER_PAGE)

  // Act
  const cornerNote = await page
    .getByRole('button', { name: 'Open menu' })
    .getAttribute('aria-describedby')
  const cornerWords = await page
    .locator(`#${cornerNote ?? 'none'}`)
    .textContent()
  await openSpecimen(page, '/specimens/error-page--phone-alert-box')
  const alertNote = await page
    .getByRole('button', { name: 'Menu' })
    .getAttribute('aria-describedby')
  const alertWords = await page.locator(`#${alertNote ?? 'none'}`).textContent()

  // Assert
  expect(cornerWords).toContain('a stand-in: it opens nothing here')
  expect(alertWords).toContain('opens nothing here')
})

// FC11: the readout of the tilt

test('the tilt readout keeps its width and its place as the angles take a sign and change their digits', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, TILT_PAGE)
  const readout = page.locator('[data-tilt-readout]')
  const placeOf = async (): Promise<{ left: number; width: number }> =>
    readout.evaluate((element) => {
      const box = element.getBoundingClientRect()
      return {
        left: Math.round(box.left * 10) / 10,
        width: Math.round(box.width * 10) / 10,
      }
    })
  const atRest = await placeOf()

  // Act
  await page.getByRole('button', { name: 'Face left' }).click()
  const afterLeft = await placeOf()
  await page.getByRole('button', { name: 'Face up' }).click()
  const afterUp = await placeOf()

  // Assert
  await expect(readout).not.toHaveText('rotateX 0.0° · rotateY 0.0°')
  expect(afterLeft).toEqual(atRest)
  expect(afterUp).toEqual(atRest)
})

// FC12: the corners

test('the corners of a box inside a rounded box are the outer corners less the distance between their edges, in the keys of the confirmation pages and the sheet of saved ways to pay', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  const radiusOf = async (selector: string): Promise<string> =>
    page
      .locator(selector)
      .first()
      .evaluate((element) => getComputedStyle(element).borderTopLeftRadius)

  // Act
  await openSpecimen(page, RETURN_PAGE)
  const returnPage = {
    card: await radiusOf('.cp-state'),
    sample: await radiusOf('.cp-sample'),
  }
  await openSpecimen(page, STARTS_PAGE)
  const startsPage = {
    card: await radiusOf('.cp-state'),
    sample: await radiusOf('.cp-sample'),
    link: await radiusOf('.cp-sample .cp-manual'),
  }
  await openSpecimen(page, CHECKOUT_PAGE)
  const rows = await page.evaluate(() => {
    const methods = document.querySelector('[aria-label="Saved way to pay"]')
    return methods === null
      ? null
      : {
          outer: getComputedStyle(methods).borderTopLeftRadius,
          row: getComputedStyle(methods.firstElementChild ?? methods)
            .borderTopLeftRadius,
        }
  })

  // Assert
  // The sample is 26px (10px of the tile in it and 16px between), the card 35px (26px and the 9px of padding and border)
  expect(returnPage).toEqual({ card: '35px', sample: '26px' })
  // The link has 10px corners, 8px from the sample's side; the card is the sample's 18px and 9px
  expect(startsPage).toEqual({ card: '27px', sample: '18px', link: '10px' })
  // The box of saved ways has 16px corners and its rows stand 9px in: 7px
  expect(rows).toEqual({ outer: '16px', row: '7px' })
})
