import { chromium, expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { hitAreaOf, measureHitAreas } from './hit-area.ts'
import { filmOfTransitionsWhile } from './transition-film.ts'

/**
 * The tests that hold the closing of the findings FC1 to FC12 of the visual review of set F (#213 and #223: the
 * confirmation pages and the developer tools): the diff's gutters and counter, the mouse targets, the log that wraps, the
 * press that moves nothing, the zoom and the fold that move, the concentric corners and the digits of one width. It also
 * holds the closing of six findings of the reviews of #245 and #218 (sets G and H1) that stand on variants of this group:
 * a failed press that keeps its button where it was (pr245-mi-1), the machine's monospace face in three specimens
 * (pr245-vl-1), the dialog buttons' 40px with a mouse (pr218-mi-3) and the subtitle of the applied-filters card that
 * leaves no word alone (pr218-wd-3).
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

// A window of the iPhone and of the iPad has a coarse pointer whatever its width, and its plus button is 44px there: the
// layout for a mouse is read in the desktop projects, and the touch screen's own by the test above
test('with a mouse each plus button of the diff is a target of 40px each way in a row of 40px @desktop', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, DIFF_PAGE)

  // Act
  const pluses = page.locator('.dt .add')
  const plusCount = await pluses.count()
  const plusButtons = []
  // Each plus button is measured where a press lands on it
  for (let index = 0; index < plusCount; index += 1) {
    const area = await hitAreaOf(pluses.nth(index))
    plusButtons.push({
      isEnough:
        (area?.hit.width ?? 0) >= MOUSE_PX &&
        (area?.hit.height ?? 0) >= MOUSE_PX,
    })
  }
  const rowHeights = await page
    .locator('.dt tbody tr:not(.hunk)')
    .evaluateAll((trs) => trs.map((row) => row.getBoundingClientRect().height))

  // Assert
  expect(plusButtons.length).toBe(8)
  expect(plusButtons.filter(({ isEnough }) => !isEnough)).toEqual([])
  expect(rowHeights).toEqual([40, 40, 40, 40, 40, 40, 40, 40])
})

test('pressing the plus buttons of the diff changes the count that the comment box shows, and a second press puts it back', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, DIFF_PAGE)
  const count = page.locator('.picked')
  const plus = (line: string) =>
    page.getByRole('button', {
      name: `Comment on added line ${line}`,
      exact: true,
    })
  // The comment box opens with the first pick: take its picture there, so that the count is the one thing that differs
  await plus('14').click()
  const withOne = await count.screenshot()

  // Act
  await plus('15').click()
  const withTwo = await count.screenshot()
  await plus('15').click()
  const withOneAgain = await count.screenshot()

  // Assert
  expect(withTwo.equals(withOne)).toBe(false)
  expect(withOneAgain.equals(withOne)).toBe(true)
})

// Post comment and Cancel each reset the review's form, and the specimen's host closes the picks with it (#1039)
for (const action of ['Post comment', 'Cancel']) {
  test(`${action} clears every picked line of the diff and its count, so that the next pick counts one`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, DIFF_PAGE)
    const count = page.locator('.picked')
    const plus = (line: string) =>
      page.getByRole('button', {
        name: `Comment on added line ${line}`,
        exact: true,
      })
    await plus('14').click()
    const withOne = await count.screenshot()
    await plus('15').click()
    await plus('16').click()

    // Act
    await page.getByRole('button', { name: action, exact: true }).click()
    const isBoxGone = await count.isHidden()
    await plus('16').click()
    const afterTheNextPick = await count.screenshot()

    // Assert
    expect(isBoxGone).toBe(true)
    expect(afterTheNextPick.equals(withOne)).toBe(true)
  })
}

// A brace that closed no block made the browser drop the rule of the diff's table: its code stood in the page's own face
// and its rows stopped 176px short of the box at 1280px (design review of #1039)
test("the diff's code is drawn in Geist Mono and its rows reach the right edge of its box at 1280px", async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, DIFF_PAGE)

  // Act
  const codeFamily = await page
    .locator('.dt .cd code')
    .first()
    .evaluate((code) =>
      (getComputedStyle(code).fontFamily.split(',')[0] ?? '')
        .replaceAll('"', '')
        .trim(),
    )
  const gapAtTheRight = await page
    .locator('.diff')
    .evaluate((box) =>
      Math.round(
        box.getBoundingClientRect().right -
          (box.querySelector('table')?.getBoundingClientRect().right ?? 0),
      ),
    )

  // Assert
  expect(codeFamily).toBe('Geist Mono')
  // The box's own border of 1px stands between its edge and the rows
  expect(gapAtTheRight).toBe(1)
})

// FC2 and FC3: the log

test('with a mouse every line number of the log is a link of 40px each way', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, LOG_PAGE)

  // Act
  const areas = await measureHitAreas(
    page.getByRole('region', { name: /^Output of the step Run the checks/u }),
    { minimum: MOUSE_PX },
  )
  const lineLinks = areas.filter(({ target }) => target.includes('ln'))

  // Assert
  expect(lineLinks.length).toBe(14)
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
  { page: RETURN_PAGE, name: 'Return to Flaxquoll' },
] as const

/**
 * The most that a word's place on the page, read as a rectangle's top plus the scroll, differs between two reads of a word
 * that did not move, in px. Firefox hands both numbers out in single precision, which is spaced at most 2^-12 px (0.00024)
 * between 1024 and 4096 px, so their sum is off by under 0.001. Measured on "View order details" at 390px: a word at
 * 1790.5 read 1790.5 at rest and 1343.5999755859375 + 446.8999938964844 = 1790.4999694824219 once the page had scrolled to
 * the link, which a rounding to whole pixels made 1791 and 1790.
 */
const SAME_PLACE_PX = 0.001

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
      // The page's own words, in document order, that are drawn and are no status line: their tops are kept as they are, to the thousandth of a pixel
      await page.evaluate(() => {
        const words = [
          ...document.querySelectorAll(
            'h1, h2, h3, p, li, dt, dd, a, span, button',
          ),
        ].filter((element) => {
          // A word in a fixed or sticky box stays with the window while the page scrolls, so its place on the page is no measure
          let box: Element | null = element
          // Each box round the word, up to the page
          while (box !== null) {
            const { position } = getComputedStyle(box)
            // A fixed or sticky box leaves the whole word out
            if (position === 'fixed' || position === 'sticky') {
              return false
            }
            box = box.parentElement
          }
          return (
            element.children.length === 0 &&
            (element.textContent ?? '').trim() !== '' &&
            element.closest('[role="status"], [aria-hidden="true"]') === null
          )
        })
        const probe = window as unknown as { __words: Element[] }
        probe.__words = words
      })
      const topsOfWords = async (): Promise<number[]> =>
        page.evaluate(() => {
          const probe = window as unknown as { __words: Element[] }
          return probe.__words.map(
            (word) => word.getBoundingClientRect().top + window.scrollY,
          )
        })
      const before = await topsOfWords()

      // Act
      await page.getByRole('link', { name: press.name }).first().click()
      await expect(page.getByRole('status').first()).toBeVisible()
      const after = await topsOfWords()

      // Assert
      const moved = before.flatMap((top, index) =>
        Math.abs((after[index] ?? Number.NaN) - top) > SAME_PLACE_PX
          ? [{ index, before: top, after: after[index] }]
          : [],
      )
      expect(before.length).toBeGreaterThan(5)
      expect(after).toHaveLength(before.length)
      expect(moved).toEqual([])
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
  // The sentence comes by a transition of its visibility, so it shows on the frame after the press
  await expect(page.getByRole('status').filter({ visible: true })).toHaveText([
    "A real shop opens the phone's share sheet here.",
  ])
  await page.getByRole('link', { name: 'Copy link' }).click()

  // Assert
  await expect(page.getByRole('status').filter({ visible: true })).toHaveText([
    'A real shop puts the link on the clipboard here.',
  ])
  await expect(
    page.getByRole('heading', { name: 'After a press' }),
  ).toBeVisible()
})

// FC8: motion

test('zooming out the trace and folding a chain move the diagram through heights between its two ends, and under reduced motion at once', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, TRACE_PAGE)
  /**
   * Presses a button and films the transitions it starts, one picture for each 40 ms of their own length, so that a
   * machine that draws few frames (the iPhone's WebKit on the runner drew two heights between the ends) cannot lose a
   * height the transition passes through.
   *
   * @param button - The start of the pressed button's text.
   * @param read - Selects the element whose height is read; the first it matches is read.
   * @returns That element's height in each picture of the film: before the press, along the transition, after it.
   */
  const heightsAfterPressing = async (
    button: string,
    read: string,
  ): Promise<number[]> => {
    const pictures = await filmOfTransitionsWhile(page, read, async () => {
      await page
        .locator('button')
        .filter({ hasText: new RegExp(`^${button}`, 'u') })
        .first()
        .click()
    })
    return pictures.map((looks) => looks[0]?.heightPx ?? 0)
  }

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

// Sets G and H1: pr245-mi-1, pr245-vl-1, pr218-mi-3 and pr218-wd-3

const ONE_THING_PAGE = '/specimens/one-thing-per-page--full-screen-question'
/** The providers dialog asked open: the page arrives with it shut (`v1-scan-S04-1`), and the address gives the open dialog. */
const PROVIDERS_PAGE =
  '/specimens/social-login--providers-above-email?state=open'
const NAME_PHRASE_PAGE = '/specimens/confirmation-dialog--name-and-phrase'
const PROJECT_PAGE = '/specimens/confirmation-dialog--project-settings'
const FILTER_PAGES = [
  '/specimens/applied-filters--filter-chips',
  '/specimens/applied-filters--period-navigator',
  '/specimens/applied-filters--preset-bar',
  '/specimens/applied-filters--two-selects',
  '/specimens/applied-filters--view-menu',
] as const

// Each window a reader meets: the stage's phone, a phone and a laptop
for (const width of [342, 390, 1280]) {
  test(`a press on OK that fails keeps OK where it was and puts the error under it, in a window ${String(width)}px wide (pr245-mi-1)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 844 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openSpecimen(page, ONE_THING_PAGE)
    const ok = page.getByRole('button', { name: 'OK', exact: true })
    const before = await ok.boundingBox()

    // Act
    await ok.click()
    const error = page.getByRole('alert')
    await expect(error).toBeVisible()
    const after = await ok.boundingBox()
    const errorBox = await error.boundingBox()

    // Assert
    expect(after).toEqual(before)
    expect(errorBox?.y ?? 0).toBeGreaterThan(
      (before?.y ?? 0) + (before?.height ?? 0),
    )
  })

  test(`a press on Log in that shows two errors keeps Log in where it was, in a window ${String(width)}px wide (pr245-mi-1)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openSpecimen(page, PROVIDERS_PAGE)
    const dialog = page.getByRole('dialog', { name: 'Welcome back' })
    const logIn = dialog.getByRole('button', { name: 'Log in' })
    const before = await logIn.boundingBox()

    // Act
    await logIn.click()
    await expect(
      dialog.getByText('Error: Enter an email address.'),
    ).toBeVisible()
    await expect(
      dialog.getByText('Error: Use at least 8 characters.'),
    ).toBeVisible()
    const after = await logIn.boundingBox()

    // Assert
    expect(after).toEqual(before)
  })
}

// Each window of a still: the stage's laptop and its phone
for (const window of [
  { width: 1024, height: 576 },
  { width: 342, height: 576 },
]) {
  test(`the providers dialog, with its rooms reserved for two errors, still fits the ${String(window.width)} by ${String(window.height)}px window of its still without a scroll of its own (pr245-mi-1)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize(window)
    await page.emulateMedia({ reducedMotion: 'reduce' })

    // Act
    await openSpecimen(page, PROVIDERS_PAGE)
    const heights = await page
      .getByRole('dialog', { name: 'Welcome back' })
      .evaluate((dialog) => ({
        shown: dialog.clientHeight,
        needed: dialog.scrollHeight,
      }))

    // Assert
    expect(heights.needed).toBeLessThanOrEqual(heights.shown)
  })
}

test("the labels, the key samples and the divider word of the three specimens are drawn in Geist Mono, not in the machine's own face (pr245-vl-1)", async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  const firstFamilies = async (selector: string): Promise<string[]> =>
    page
      .locator(selector)
      .evaluateAll((elements) =>
        elements.map((element) =>
          (getComputedStyle(element).fontFamily.split(',')[0] ?? '')
            .replaceAll('"', '')
            .trim(),
        ),
      )

  // Act
  // The dialog of this specimen arrives open
  await openSpecimen(page, NAME_PHRASE_PAGE)
  await expect(page.getByRole('alertdialog')).toBeVisible()
  const labels = await firstFamilies('strong.font-mono, kbd')
  await openSpecimen(page, ONE_THING_PAGE)
  const keycap = await firstFamilies('kbd')
  await openSpecimen(page, PROVIDERS_PAGE)
  const divider = await firstFamilies('p.font-mono')

  // Assert
  expect(labels.length).toBeGreaterThan(0)
  expect(new Set(labels)).toEqual(new Set(['Geist Mono']))
  expect(new Set(keycap)).toEqual(new Set(['Geist Mono']))
  expect(new Set(divider)).toEqual(new Set(['Geist Mono']))
})

// The layout for a mouse (40px) is read in the desktop projects, and the one for a finger (44px) by the test after it
test('with a mouse the two buttons of the project dialog are 40px tall each (pr218-mi-3) @desktop', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, PROJECT_PAGE)

  // Act
  // The dialog of this specimen arrives open, on the question of deleting the project
  const dialog = page.getByRole('alertdialog')
  await expect(dialog).toBeVisible()
  const keep = await dialog
    .getByRole('button', { name: 'Keep project' })
    .boundingBox()
  const confirm = await dialog
    .getByRole('button', { name: 'Delete project' })
    .boundingBox()

  // Assert
  expect(keep?.height).toBe(40)
  expect(confirm?.height).toBe(40)
})

test('with a finger the two buttons of the project dialog are 44px tall each (pr218-mi-3) @chromium', async ({
  baseURL,
}) => {
  await onTouchScreen(baseURL, PROJECT_PAGE, async (page) => {
    // Arrange
    // The dialog of this specimen arrives open, on the question of deleting the project
    const dialog = page.getByRole('alertdialog')
    await expect(dialog).toBeVisible()

    // Act
    const keep = await dialog
      .getByRole('button', { name: 'Keep project' })
      .boundingBox()
    const confirm = await dialog
      .getByRole('button', { name: 'Delete project' })
      .boundingBox()

    // Assert
    expect(keep?.height).toBe(FINGER_PX)
    expect(confirm?.height).toBe(FINGER_PX)
  })
})

// Each of the five applied-filters variants
for (const address of FILTER_PAGES) {
  test(`in the 342px stage the subtitle of the done list ends on more than one word, on ${address} (pr218-wd-3)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 342, height: 900 })
    await openSpecimen(page, address)

    // Act
    const lastLine = await page
      .getByText('Your finished jobs, newest first')
      .evaluate((subtitle) => {
        const range = document.createRange()
        range.selectNodeContents(subtitle)
        const rows = new Map<number, string[]>()
        const words = (subtitle.textContent ?? '').trim().split(' ')
        let offset = 0
        const node = subtitle.firstChild
        // Each word is put in the row its box stands in
        for (const word of words) {
          // A subtitle that has a text node is measured word by word
          if (node !== null) {
            range.setStart(node, offset)
            range.setEnd(node, offset + word.length)
            const top = Math.round(range.getBoundingClientRect().top)
            rows.set(top, [...(rows.get(top) ?? []), word])
          }
          offset += word.length + 1
        }
        const tops = [...rows.keys()].sort((a, b) => a - b)
        return rows.get(tops.at(-1) ?? 0) ?? []
      })

    // Assert
    expect(lastLine.length).toBeGreaterThan(1)
  })
}
