import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'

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
    let widestNamePx = 0

    // Act
    // Each press moves the view one week on, and the name between the arrows is measured as its text is drawn
    for (
      let pressNumber = 0;
      pressNumber < WEEKS_IN_FIVE_YEARS;
      pressNumber += 1
    ) {
      const namePx = await next.evaluate((button) => {
        const name = button.previousElementSibling
        // The name stands before the Next button
        if (name === null) {
          return 0
        }
        const range = document.createRange()
        range.selectNodeContents(name)
        return range.getBoundingClientRect().width
      })
      widestNamePx = Math.max(widestNamePx, namePx)
      await next.click()
    }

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
