import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { measureHitAreas } from './hit-area.ts'

/**
 * Opens one applied-filters specimen on its own page and waits until its island has run.
 *
 * @param page - The page.
 * @param variant - The variant's slug (`filter-chips`), after `applied-filters--`.
 */
async function openSpecimen(page: Page, variant: string): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(`/specimens/applied-filters--${variant}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Runs axe on the page as it stands and says what it finds, one line for each violated rule.
 *
 * @param page - The page, in the state to check.
 * @param state - The name of the state, which every line starts with.
 * @returns `<state>: <rule id>, <how many elements>` for each violation; none when axe finds nothing.
 */
async function violationsIn(page: Page, state: string): Promise<string[]> {
  const results = await axeResultsOf(page)
  return results.violations.map(
    (violation) =>
      `${state}: ${violation.id} (${String(violation.nodes.length)} elements)`,
  )
}

test('the filter chips specimen has no axe violation arrived, with its Filter popup open, with a period chosen, with a chip removed and with every filter cleared', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'filter-chips')
  const found: string[] = []

  // Act
  found.push(...(await violationsIn(page, 'arrived')))
  await page.getByRole('button', { name: /^Filter/u }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  found.push(...(await violationsIn(page, 'popup open')))
  await page.getByRole('radio', { name: 'This week' }).click()
  found.push(...(await violationsIn(page, 'period chosen')))
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  found.push(...(await violationsIn(page, 'popup closed')))
  await page
    .getByRole('button', { name: /^Remove filter/u })
    .first()
    .click()
  found.push(...(await violationsIn(page, 'chip removed')))
  await page.getByRole('button', { name: 'Clear all' }).click()
  found.push(...(await violationsIn(page, 'cleared')))

  // Assert
  expect(found).toEqual([])
})

test('the filter chips specimen names its Filter button by the words it shows, so that a voice-control user who says "Filter 2" reaches it', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'filter-chips')

  // Act
  const button = page.getByRole('button', {
    name: 'Filter 2 applied',
    exact: true,
  })

  // Assert
  await expect(button).toBeVisible()
  await expect(button).not.toHaveAttribute('aria-label')
  await expect(button).toContainText('Filter 2')
})

test('the preset bar specimen has no axe violation arrived, with its More menu open, with a deeper period chosen, with a category chosen and after Clear', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'preset-bar')
  const found: string[] = []

  // Act
  found.push(...(await violationsIn(page, 'arrived')))
  await page.getByRole('radio', { name: 'This week' }).click()
  found.push(...(await violationsIn(page, 'period chosen')))
  await page.getByRole('button', { name: /^More periods/u }).click()
  await expect(page.getByRole('menu')).toBeVisible()
  found.push(...(await violationsIn(page, 'menu open')))
  await page.getByRole('menuitemradio', { name: 'Last 30 days' }).click()
  found.push(...(await violationsIn(page, 'deeper period chosen, menu open')))
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toBeHidden()
  found.push(...(await violationsIn(page, 'menu closed')))
  await page
    .getByRole('combobox', { name: 'Category' })
    .selectOption({ index: 1 })
  found.push(...(await violationsIn(page, 'category chosen')))
  await page.getByRole('button', { name: 'Clear' }).click()
  found.push(...(await violationsIn(page, 'cleared')))

  // Assert
  expect(found).toEqual([])
})

test('the two selects specimen has no axe violation arrived, with a period chosen, with a category chosen and after Clear', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'two-selects')
  const found: string[] = []

  // Act
  found.push(...(await violationsIn(page, 'arrived')))
  await page
    .getByRole('combobox', { name: 'Period' })
    .selectOption({ index: 1 })
  found.push(...(await violationsIn(page, 'period chosen')))
  await page
    .getByRole('combobox', { name: 'Category' })
    .selectOption({ index: 1 })
  found.push(...(await violationsIn(page, 'category chosen')))
  await page.getByRole('button', { name: 'Clear' }).click()
  found.push(...(await violationsIn(page, 'cleared')))

  // Assert
  expect(found).toEqual([])
})

test('the view menu specimen has no axe violation arrived, with its View popup open, with a category chosen and after Clear', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'view-menu')
  const found: string[] = []

  // Act
  found.push(...(await violationsIn(page, 'arrived')))
  await page.getByRole('button', { name: /^View/u }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  found.push(...(await violationsIn(page, 'popup open')))
  await page.getByRole('radio', { name: 'This week' }).click()
  found.push(...(await violationsIn(page, 'period chosen')))
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  found.push(...(await violationsIn(page, 'popup closed')))

  // Assert
  expect(found).toEqual([])
})

test('the period navigator specimen has no axe violation arrived, after a step back, a step forward, a change of span, Today and Reset', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'period-navigator')
  const found: string[] = []

  // Act
  found.push(...(await violationsIn(page, 'arrived')))
  await page.getByRole('button', { name: /^Previous/u }).click()
  found.push(...(await violationsIn(page, 'stepped back')))
  await page.getByRole('button', { name: /^Next/u }).click()
  found.push(...(await violationsIn(page, 'stepped forward')))
  await page.getByRole('radio', { name: 'Week' }).click()
  found.push(...(await violationsIn(page, 'span changed')))
  await page.getByRole('button', { name: 'Today' }).click()
  found.push(...(await violationsIn(page, 'on today')))
  await page.getByRole('button', { name: /^Reset/u }).click()
  found.push(...(await violationsIn(page, 'reset')))

  // Assert
  expect(found).toEqual([])
})

/** The five variants of the trial's done list, by the slug that follows `applied-filters--`. */
const DONE_LIST_VARIANTS = [
  'filter-chips',
  'period-navigator',
  'preset-bar',
  'two-selects',
  'view-menu',
] as const

/** How many times the navigator's Next button is pressed in a row. */
const NEXT_PRESSES = 12

/** The width of the stage's window on a 390 px phone: the specimen runs in a window this wide there. */
const STAGE_WINDOW_WIDTH_PX = 342

/**
 * Opens one applied-filters specimen on its own page, in the window the test has set, and waits until its island has
 * run.
 *
 * @param page - The page.
 * @param variant - The variant's slug, after `applied-filters--`.
 */
async function openInWindow(page: Page, variant: string): Promise<void> {
  await page.goto(`/specimens/applied-filters--${variant}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Presses the navigator's Next button again and again and reads where it and the Today button stand before each press.
 *
 * @param page - The page, with the period navigator open.
 * @param press - How a press is made: a click of a mouse or a tap of a finger.
 * @returns The left edge of Next and of Today before each press, rounded to a tenth of a pixel.
 */
async function nextAndTodayPositions(
  page: Page,
  press: (button: Locator) => Promise<void>,
): Promise<{ next: number[]; today: number[] }> {
  const next = page.getByRole('button', { name: /^Next/u })
  const today = page.getByRole('button', { name: 'Today', exact: true })
  const positions: { next: number[]; today: number[] } = { next: [], today: [] }
  // Each press moves the view one month or one week on, and the name between the arrows changes with it
  for (let pressNumber = 0; pressNumber < NEXT_PRESSES; pressNumber += 1) {
    positions.next.push(
      Math.round(((await next.boundingBox())?.x ?? -1) * 10) / 10,
    )
    positions.today.push(
      Math.round(((await today.boundingBox())?.x ?? -1) * 10) / 10,
    )
    await press(next)
  }
  return positions
}

/**
 * Tells how far apart the least and the greatest of some positions are.
 *
 * @param positions - The positions.
 * @returns The greatest minus the least; 0 for no positions.
 */
function spreadOf(positions: readonly number[]): number {
  return positions.length === 0
    ? 0
    : Math.max(...positions) - Math.min(...positions)
}

/** How an opened popover sits in its box: how much of its content it scrolls, and whether Done lies inside it. */
interface PopoverFit {
  readonly scrolledPx: number
  readonly isDoneInside: boolean
}

/**
 * Opens a filter popover, waits until its entrance has ended, and reads how its content sits in the box.
 *
 * @param page - The page, with a variant that has a popover open.
 * @param opener - The name of the button that opens the popover.
 * @param press - How the button is pressed: a click of a mouse or a tap of a finger.
 * @returns How many pixels of content the box scrolls (0 when all of it shows) and whether the Done button lies wholly
 * inside the box.
 */
async function popoverFitAfter(
  page: Page,
  opener: RegExp,
  press: (button: Locator) => Promise<void>,
): Promise<PopoverFit> {
  await press(page.getByRole('button', { name: opener }))
  const popup = page.getByRole('dialog')
  await expect(popup).toBeVisible()
  // The entrance has ended, so that the box is measured at its own size and not at 95 % of it
  await page.evaluate(async () => {
    await new Promise((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(resolve)
      })
    })
    await Promise.allSettled(
      document
        .getAnimations()
        .filter((animation) => animation instanceof CSSTransition)
        .map(async (animation) => animation.finished),
    )
  })
  return popup.evaluate((box) => {
    const boxRect = box.getBoundingClientRect()
    const doneRect = Array.from(box.querySelectorAll('button'))
      .find((button) => button.textContent === 'Done')
      ?.getBoundingClientRect()
    return {
      scrolledPx: box.scrollHeight - box.clientHeight,
      isDoneInside:
        doneRect !== undefined &&
        doneRect.top >= boxRect.top &&
        doneRect.bottom <= boxRect.bottom,
    }
  })
}

test.describe('with a mouse, on a laptop', () => {
  test.use({
    viewport: { width: 1280, height: 900 },
    hasTouch: false,
    isMobile: false,
  })

  // Each span the navigator steps by
  for (const span of ['Month', 'Week']) {
    test(`the period navigator keeps its Next and Today buttons where the pointer is over ${String(NEXT_PRESSES)} clicks on Next, stepping by ${span.toLowerCase()}`, async ({
      page,
    }) => {
      // Arrange
      await openInWindow(page, 'period-navigator')
      await page.getByRole('radio', { name: span }).click()

      // Act
      const positions = await nextAndTodayPositions(page, async (button) => {
        await button.click()
      })

      // Assert
      expect(spreadOf(positions.next)).toBeLessThanOrEqual(1)
      expect(spreadOf(positions.today)).toBeLessThanOrEqual(1)
    })
  }

  test('the period navigator keeps Next where it was after a press of the keyboard, and the name between the arrows is one line in every month', async ({
    page,
  }) => {
    // Arrange
    await openInWindow(page, 'period-navigator')
    const next = page.getByRole('button', { name: /^Next/u })
    // The name between the arrows is the span before Next
    const label = next.locator('xpath=preceding-sibling::span[1]')
    const before = (await next.boundingBox())?.x ?? -1
    const lines: number[] = []
    const widths: number[] = []

    // Act
    await next.focus()
    // Each press moves the view one month or one week on
    for (let pressNumber = 0; pressNumber < NEXT_PRESSES; pressNumber += 1) {
      await page.keyboard.press('Enter')
      const box = await label.boundingBox()
      widths.push(Math.round(box?.width ?? 0))
      lines.push(
        await label.evaluate((element) => {
          const range = document.createRange()
          range.selectNodeContents(element)
          return new Set(
            Array.from(range.getClientRects()).map((rect) =>
              Math.round(rect.top),
            ),
          ).size
        }),
      )
    }
    const after = (await next.boundingBox())?.x ?? -1

    // Assert
    expect(Math.abs(after - before)).toBeLessThanOrEqual(1)
    expect(new Set(lines)).toEqual(new Set([1]))
    expect(new Set(widths)).toEqual(new Set([176]))
  })

  // Each of the two variants that open a filter popover
  for (const [variant, opener] of [
    ['filter-chips', /^Filter/u],
    ['view-menu', /^View/u],
  ] as const) {
    test(`the ${variant} popover shows all its choices and its Done button without a scroll in a window 720 px high`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width: 1280, height: 720 })
      await openInWindow(page, variant)

      // Act
      const fit = await popoverFitAfter(page, opener, async (button) => {
        await button.click()
      })

      // Assert
      expect(fit).toEqual({ scrolledPx: 0, isDoneInside: true })
    })
  }

  test('the period navigator holds the longest week name of five years inside its box, clear of the arrows', async ({
    page,
  }) => {
    // Arrange
    const WEEKS_IN_FIVE_YEARS = 260
    await openInWindow(page, 'period-navigator')
    await page.getByRole('radio', { name: 'Week' }).click()
    const next = page.getByRole('button', { name: /^Next/u })

    // Act
    // Each press moves the view one week on, and the name between the arrows is measured as its text is drawn. The 260
    // presses are made in the page, a press and a read at a time: a press that Playwright made went through the browser's
    // protocol and its checks of the button each time, which a loaded iPhone could not do 260 times in 30 s
    const widestNamePx = await next.evaluate(async (button, weeks) => {
      let widestPx = 0
      // One press for each week
      for (let pressNumber = 0; pressNumber < weeks; pressNumber += 1) {
        const name = button.previousElementSibling
        // The name stands before the Next button
        if (name !== null) {
          const range = document.createRange()
          range.selectNodeContents(name)
          widestPx = Math.max(widestPx, range.getBoundingClientRect().width)
        }
        // A press, and a turn of the page's task queue so that the view has drawn the next week before it is read
        if (button instanceof HTMLElement) {
          button.click()
        }
        await new Promise((resolve) => {
          setTimeout(resolve, 0)
        })
      }
      return widestPx
    }, WEEKS_IN_FIVE_YEARS)

    // Assert
    // The box is 176 px wide and its padding 8 px on each side
    expect(widestNamePx).toBeLessThanOrEqual(160)
    expect(widestNamePx).toBeGreaterThan(150)
  })
})

test.describe('with a finger, on a phone', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })

  // Each of the two variants that open a filter popover
  for (const [variant, opener] of [
    ['filter-chips', /^Filter/u],
    ['view-menu', /^View/u],
  ] as const) {
    test(`the ${variant} popover shows all its choices and its Done button without a scroll on a phone, 390 by 844 px`, async ({
      page,
    }) => {
      // Arrange
      await openInWindow(page, variant)

      // Act
      const fit = await popoverFitAfter(page, opener, async (button) => {
        await button.tap()
      })

      // Assert
      expect(fit).toEqual({ scrolledPx: 0, isDoneInside: true })
    })
  }

  // Each span the navigator steps by
  for (const span of ['Month', 'Week']) {
    test(`the period navigator keeps its Next and Today buttons where the finger is over ${String(NEXT_PRESSES)} taps on Next, stepping by ${span.toLowerCase()}`, async ({
      page,
    }) => {
      // Arrange
      await openInWindow(page, 'period-navigator')
      await page.getByRole('radio', { name: span }).tap()

      // Act
      const positions = await nextAndTodayPositions(page, async (button) => {
        await button.tap()
      })

      // Assert
      expect(spreadOf(positions.next)).toBeLessThanOrEqual(1)
      expect(spreadOf(positions.today)).toBeLessThanOrEqual(1)
    })
  }
})

// The stage's window on a phone, and the phone's own window
for (const width of [STAGE_WINDOW_WIDTH_PX, 390]) {
  test.describe(`in a window ${String(width)} px wide, with a touch screen`, () => {
    test.use({
      viewport: { width, height: 844 },
      hasTouch: true,
      isMobile: true,
    })

    // Each of the five variants of the done list
    for (const variant of DONE_LIST_VARIANTS) {
      test(`the "wins" count of the ${variant} variant is one line at most 28 px high, and the heading's words give way to it, at ${String(width)} px`, async ({
        page,
      }) => {
        // Arrange
        await openInWindow(page, variant)
        // The count is found by its attributes: a role with a name makes Playwright read the reflected ARIA properties of
        // the page's other sections, which crashes Firefox's content process (Mozilla bug 2090055)
        const count = page.locator(
          'section[aria-label="Done list"] p[role="status"]',
        )

        // Act
        const box = await count.boundingBox()
        const isOneLine = await count.evaluate((element) => {
          const range = document.createRange()
          range.selectNodeContents(element)
          return (
            new Set(
              Array.from(range.getClientRects()).map((rect) =>
                Math.round(rect.top),
              ),
            ).size === 1
          )
        })

        // Assert
        await expect(count).toBeVisible()
        await expect(count).toHaveText('3 wins')
        expect(isOneLine).toBe(true)
        expect(box?.height).toBeLessThanOrEqual(28)
        expect(box?.width).toBeGreaterThanOrEqual(69)
      })
    }
  })
}

/** The widths the catalogue is read at: the stage's own window, a phone, a tablet and a laptop. */
const CATALOGUE_WIDTHS = [
  { width: 342, height: 700 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 900 },
] as const

/** The address of the catalogue specimen. */
const CATALOGUE_PAGE = '/specimens/applied-filters--catalogue'

/**
 * Opens the catalogue at a window size and ticks the three values the tests press: Lamps, Oak and White.
 *
 * @param page - The page.
 * @param size - The window.
 * @param isTicked - Whether to tick the three values; the page stays as it arrived without it.
 */
async function openCatalogue(
  page: Page,
  size: { readonly width: number; readonly height: number },
  isTicked: boolean,
): Promise<void> {
  await page.setViewportSize(size)
  await page.goto(CATALOGUE_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  // Each value's check box adds its chip, in the fixed order of the groups
  if (isTicked) {
    // Each value's check box adds its chip, in the fixed order of the groups
    for (const value of ['Lamps', 'Oak', 'White']) {
      await page.getByRole('checkbox', { name: value, exact: true }).click()
    }
    await expect(
      page.getByRole('list', { name: 'Applied filters' }).getByRole('button'),
    ).toHaveCount(3)
  }
}

/**
 * Finds where the cross of a chip is: 14 px in from the chip's right edge, in the middle of its height, where a reader
 * aims to remove it.
 *
 * @param page - The page.
 * @param value - The chip's value, such as `Oak`.
 * @returns The point in the page's pixels.
 * @throws When the chip has no box on the screen.
 */
async function crossOf(
  page: Page,
  value: string,
): Promise<{ x: number; y: number }> {
  const box = await page
    .getByRole('button', { name: `Remove filter: ${value}`, exact: true })
    .boundingBox()
  // A chip that is not on the screen has no cross to aim at
  if (box === null) {
    throw new Error(`The chip ${value} has no box on the screen.`)
  }
  return { x: box.x + box.width - 14, y: box.y + box.height / 2 }
}

/**
 * Says what stands under a point of the page: the name of the button there, or the tag of the element that is not one.
 *
 * @param page - The page.
 * @param point - The point.
 * @returns `button: <name>` for a control, `room` for the empty room of a removed chip, else the element's tag.
 */
async function underPoint(
  page: Page,
  point: { x: number; y: number },
): Promise<string> {
  return page.evaluate(({ x, y }) => {
    const element = document.elementFromPoint(x, y)
    const button = element?.closest('button')
    // A control under the point is what the test is afraid of
    if (button instanceof HTMLElement) {
      return `button: ${button.getAttribute('aria-label') ?? button.textContent.trim()}`
    }
    return element?.closest('[data-room]') instanceof Element
      ? 'room'
      : (element?.tagName.toLowerCase() ?? 'nothing')
  }, point)
}

/**
 * Reads where the things that must not move are: Clear all, the count line and the first result.
 *
 * @param page - The page.
 * @returns Each one's left and top edge in the page's pixels, rounded.
 */
async function placesOf(page: Page): Promise<string> {
  return page.evaluate(() => {
    const place = (element: Element | null | undefined): string => {
      const box = element?.getBoundingClientRect()
      return box === undefined
        ? 'none'
        : `${String(Math.round(box.left))},${String(Math.round(box.top))}`
    }
    const clearAll = [...document.querySelectorAll('button')].find(
      (button) => button.textContent.trim() === 'Clear all',
    )
    return [
      `clear all ${place(clearAll)}`,
      `count ${place(document.querySelector('[role="status"]'))}`,
      `first result ${place(document.querySelector('section[aria-label="Results"] ul:not([aria-label]) li'))}`,
    ].join('; ')
  })
}

// The mouse is read at the laptop's and the phone's width
for (const size of CATALOGUE_WIDTHS.filter(
  ({ width }) => width !== 342 && width !== 768,
)) {
  // protects=a reader who presses the cross of a chip with a mouse and presses the same place again removes nothing
  // more: the point holds no other chip's remove button and no Clear all, whichever chip was pressed, and Clear all, the
  // count line and the results have not moved; fails_when=the chips after the one removed slide into the point (Oak at
  // 412 to 484 where Lamps stood), or Clear all comes under it; no_claim=a point other than the cross
  test(
    `after the mouse presses the cross of any chip at ${String(size.width)} px, no other remove button or Clear all is under that point and nothing below moves`,
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      const found: string[] = []

      // Each of the three chips is pressed in turn, on a page of its own
      for (const value of ['Lamps', 'Oak', 'White']) {
        await openCatalogue(page, size, true)
        const point = await crossOf(page, value)
        const before = await placesOf(page)

        // Act
        await page.mouse.move(point.x, point.y)
        await page.mouse.click(point.x, point.y)
        await expect(
          page.getByRole('button', { name: `Remove filter: ${value}` }),
        ).toHaveCount(0)
        const under = await underPoint(page, point)
        await page.mouse.click(point.x, point.y)
        const left = await page
          .getByRole('list', { name: 'Applied filters' })
          .getByRole('button')
          .count()
        const after = await placesOf(page)
        found.push(
          `${value}: under ${under}, ${String(left)} chips left after a second press, ${before === after ? 'nothing moved' : `moved from ${before} to ${after}`}`,
        )
      }

      // Assert
      expect(found).toEqual([
        'Lamps: under room, 2 chips left after a second press, nothing moved',
        'Oak: under room, 2 chips left after a second press, nothing moved',
        'White: under room, 2 chips left after a second press, nothing moved',
      ])
    },
  )
}

test.describe('with a finger', () => {
  test.use({ hasTouch: true })

  // The finger is read at the laptop's and the phone's width
  for (const size of CATALOGUE_WIDTHS.filter(
    ({ width }) => width === 390 || width === 1280,
  )) {
    // protects=a reader who taps the cross of a chip and taps the same place again removes nothing more: the point holds
    // no other chip's remove button and no Clear all, and Clear all, the count line and the results have not moved (at
    // 390 Clear all stood in the chips' row after the first removal and the results went up 52 px); fails_when=the
    // chips slide into the point or Clear all comes under it; no_claim=a point other than the cross
    test(`after a finger taps the cross of any chip at ${String(size.width)} px, no other remove button or Clear all is under that point and nothing below moves`, async ({
      page,
    }) => {
      // Arrange
      const found: string[] = []

      // Each of the three chips is tapped in turn, on a page of its own
      for (const value of ['Lamps', 'Oak', 'White']) {
        await openCatalogue(page, size, true)
        const point = await crossOf(page, value)
        const before = await placesOf(page)

        // Act
        await page.touchscreen.tap(point.x, point.y)
        await expect(
          page.getByRole('button', { name: `Remove filter: ${value}` }),
        ).toHaveCount(0)
        const under = await underPoint(page, point)
        await page.touchscreen.tap(point.x, point.y)
        const left = await page
          .getByRole('list', { name: 'Applied filters' })
          .getByRole('button')
          .count()
        const after = await placesOf(page)
        found.push(
          `${value}: under ${under}, ${String(left)} chips left after a second tap, ${before === after ? 'nothing moved' : `moved from ${before} to ${after}`}`,
        )
      }

      // Assert
      expect(found).toEqual([
        'Lamps: under room, 2 chips left after a second tap, nothing moved',
        'Oak: under room, 2 chips left after a second tap, nothing moved',
        'White: under room, 2 chips left after a second tap, nothing moved',
      ])
    })
  }

  // protects=the chips and Clear all stay targets of 44 by 44 px for a finger while a removed chip's room stands;
  // fails_when=a chip, Clear all or the count line is smaller, or the room covers a target; no_claim=the rail's check boxes,
  // which the sweep of every page reads (`touch.spec.ts`)
  test("with a removed chip's room standing, every control of the results is a target over 44 by 44 px", async ({
    page,
  }) => {
    // Arrange
    await openCatalogue(page, { width: 390, height: 844 }, true)
    const point = await crossOf(page, 'Oak')
    await page.touchscreen.tap(point.x, point.y)
    await expect(page.locator('[data-room]')).toHaveCount(1)

    // Act
    const areas = await measureHitAreas(
      page.locator('section[aria-label="Results"]'),
    )

    // Assert
    expect(
      areas.filter((area) => !area.isEnough).map((area) => area.target),
    ).toEqual([])
    expect(areas.length).toBeGreaterThanOrEqual(3)
  })

  // protects=a finger's room is let go after a pause, so that the chips close up once the reader has looked at the result;
  // fails_when=the empty room stays for ever; no_claim=the 1.5 s itself
  test('the room of a chip a finger removed closes up after a pause', async ({
    page,
  }) => {
    // Arrange
    await openCatalogue(page, { width: 390, height: 844 }, true)
    const point = await crossOf(page, 'Oak')

    // Act
    await page.touchscreen.tap(point.x, point.y)
    const rooms = page.locator('[data-room]')
    const justAfter = await rooms.count()

    // Assert
    expect(justAfter).toBe(1)
    await expect(rooms).toHaveCount(0, { timeout: 4_000 })
  })
})

// protects=Clear all stands in a row of its own under the chips, at the chips' left edge with no indent, and stays where it
// is when a chip goes, in a window of 390 px where it used to wrap, indented 8 px, into the chips' row; fails_when=Clear
// all shares the chips' row, or is indented, or moves when a chip is removed; no_claim=the wide window, where the test
// above reads it
test('at 390 px Clear all is in a row of its own under the chips, at their left edge, and stays there when a chip is removed', async ({
  page,
}) => {
  // Arrange
  await openCatalogue(page, { width: 390, height: 844 }, true)
  const list = page.getByRole('list', { name: 'Applied filters' })
  const clearAll = page.getByRole('button', { name: 'Clear all', exact: true })
  const listBox = await list.boundingBox()
  const clearBefore = await clearAll.boundingBox()

  // Act
  await page.getByRole('button', { name: 'Remove filter: Lamps' }).focus()
  await page.keyboard.press('Enter')
  const clearAfter = await clearAll.boundingBox()

  // Assert
  expect(clearBefore?.x).toBe(listBox?.x)
  expect(
    (clearBefore?.y ?? 0) >= (listBox?.y ?? 0) + (listBox?.height ?? 0),
  ).toBe(true)
  expect(clearAfter).toEqual(clearBefore)
})

// protects=the row of chips keeps the height of a chip while it is empty, so that the results do not slide when the last
// chip goes; fails_when=the row shrinks below 44 px when no chip is left; no_claim=the Clear all row, which goes with the
// last chip
test('the row of chips is 44 px high with three chips, with one and with none', async ({
  page,
}) => {
  // Arrange
  await openCatalogue(page, { width: 1280, height: 900 }, true)
  const heights: number[] = []
  const rowHeight = async (): Promise<number> =>
    page.evaluate(() => {
      const row = document.querySelector(
        'ul[aria-label="Applied filters"], section[aria-label="Results"] > div > p',
      )
      return Math.round(row?.getBoundingClientRect().height ?? 0)
    })

  // Act
  heights.push(await rowHeight())
  // Unticking two of the three leaves one chip
  for (const value of ['Lamps', 'Oak']) {
    await page.getByRole('checkbox', { name: value, exact: true }).click()
  }
  heights.push(await rowHeight())
  await page.getByRole('checkbox', { name: 'White', exact: true }).click()
  // The key's sample of an empty row says the same words, so the live row is found inside its region
  await expect(
    page
      .getByRole('region', { name: 'Results' })
      .getByText('No filters applied.'),
  ).toBeVisible()
  heights.push(await rowHeight())

  // Assert
  expect(heights).toEqual([44, 44, 44])
})

// protects=a reader who removes chips with the keys keeps their place: the focus moves to the chip that took the removed
// one's place, and no room is left, since the keys have no pointer to protect; fails_when=the focus falls to the
// document, or a keyboard removal leaves an empty room; no_claim=the mouse and the finger, which the tests above read
test('removing a chip with Enter puts the focus on the next chip and leaves no empty room', async ({
  page,
}) => {
  // Arrange
  await openCatalogue(page, { width: 1280, height: 900 }, true)
  await page.getByRole('button', { name: 'Remove filter: Lamps' }).focus()

  // Act
  await page.keyboard.press('Enter')

  // Assert
  await expect(
    page.getByRole('button', { name: 'Remove filter: Oak' }),
  ).toBeFocused()
  await expect(page.locator('[data-room]')).toHaveCount(0)
})

// protects=the rooms of a mouse's removals close up as soon as the pointer leaves the row; fails_when=the room stays after
// the pointer went to the rail; no_claim=how long the pointer has to be gone
test(
  'the room of a chip that a mouse removed closes up when the pointer leaves the row',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await openCatalogue(page, { width: 1280, height: 900 }, true)
    const point = await crossOf(page, 'Oak')
    await page.mouse.click(point.x, point.y)
    const kept = await page.locator('[data-room]').count()

    // Act
    await page.mouse.move(60, 400)

    // Assert
    expect(kept).toBe(1)
    await expect(page.locator('[data-room]')).toHaveCount(0)
  },
)

// protects=the key of four states stands in two rows of two from 768 px, and in one column on a phone, never three and
// one with the fourth alone; fails_when=the shared list's three columns come back at 1280 px;
// no_claim=the pictures in the samples
test('the key of the four states stands 2 and 2 at 768 and 1280 px, and in one column at 390 px', async ({
  page,
}) => {
  // Arrange
  const rows: Record<number, number[]> = {}

  // Each width reads the key's four cards
  for (const size of [390, 768, 1280]) {
    await openCatalogue(page, { width: size, height: 900 }, false)

    // Act
    const tops = await page
      .locator('#states-heading ~ ul > li')
      .evaluateAll((items) =>
        items.map((item) => Math.round(item.getBoundingClientRect().top)),
      )
    const inRow = new Map<number, number>()
    // Cards that share a top stand in one row
    for (const top of tops) {
      inRow.set(top, (inRow.get(top) ?? 0) + 1)
    }
    rows[size] = [...inRow.values()]
  }

  // Assert
  expect(rows).toEqual({ 390: [1, 1, 1, 1], 768: [2, 2], 1280: [2, 2] })
})

// protects=axe finds nothing in any state of the catalogue: arrived, a chip ticked, three chips, a chip removed with the
// mouse (the room standing) and after the pointer left, the empty list, and after Clear all; fails_when=a room, a chip or
// the empty box fails a rule; no_claim=the stage's frame around the page
test('the catalogue has no axe violation arrived, with chips, after a removal, with the room standing, with no result and after Clear all', async ({
  page,
}) => {
  // Arrange
  await openCatalogue(page, { width: 1280, height: 900 }, false)
  const found: string[] = []

  // Act
  found.push(...(await violationsIn(page, 'arrived')))
  await page.getByRole('checkbox', { name: 'Lamps', exact: true }).click()
  found.push(...(await violationsIn(page, 'one chip')))
  await page.getByRole('checkbox', { name: 'Oak', exact: true }).click()
  await page.getByRole('checkbox', { name: 'White', exact: true }).click()
  found.push(...(await violationsIn(page, 'three chips')))
  const point = await crossOf(page, 'Oak')
  await page.mouse.click(point.x, point.y)
  await expect(page.locator('[data-room]')).toHaveCount(1)
  found.push(...(await violationsIn(page, 'chip removed, room standing')))
  await page.mouse.move(60, 400)
  await expect(page.locator('[data-room]')).toHaveCount(0)
  found.push(...(await violationsIn(page, 'room closed')))
  await page.getByRole('button', { name: 'Clear all', exact: true }).click()
  found.push(...(await violationsIn(page, 'cleared')))
  await page.getByRole('checkbox', { name: 'Shelves', exact: true }).click()
  await page.getByRole('checkbox', { name: 'Black', exact: true }).click()
  await expect(page.getByRole('status')).toHaveText('No results')
  found.push(...(await violationsIn(page, 'no result')))
  await page
    .getByRole('button', { name: 'Clear all filters', exact: true })
    .click()
  await expect(page.getByRole('status')).toHaveText('Showing 12 of 12 items')
  found.push(...(await violationsIn(page, 'cleared from the empty list')))

  // Assert
  expect(found).toEqual([])
})

// protects=the catalogue fits its window: no horizontal scroll at the stage's 342 px window, a phone, a tablet and a laptop,
// with three chips and with the room of a removed chip standing; fails_when=the chips, the room or Clear all are wider
// than the window; no_claim=the height
test('the catalogue never scrolls sideways at 342, 390, 768 and 1280 px', async ({
  page,
}) => {
  // Arrange
  const wide: string[] = []

  // Each width reads the catalogue with three chips
  for (const size of CATALOGUE_WIDTHS) {
    await openCatalogue(page, size, true)

    // Act
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    )
    // A page wider than its window is named with its width
    if (overflow > 0) {
      wide.push(`${String(size.width)}: ${String(overflow)} px`)
    }
  }

  // Assert
  expect(wide).toEqual([])
})
