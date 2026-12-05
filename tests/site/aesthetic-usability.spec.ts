import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { pressTab } from './tab-key.ts'

/**
 * Holds what the visual review of #133 measured on `aesthetic-usability-effect--builds` (L7 of #199): the top of Start
 * run before and after the press, which moved by 368 to 388 px while the 388 px form was put into the stage above the
 * buttons. The brief of the run (its heading and its task) stands above the buttons in every state, and what a state
 * brings (the hint, the form, the question, the result, the summary) stands under them, so Start run and Reset keep their
 * place through a whole run.
 *
 * The three columns of the States key at 1280 px belong to the shared key and are no part of this spec.
 */

/** The page of the specimen. */
const SPECIMEN_PAGE = '/specimens/aesthetic-usability-effect--builds'

/** The widths the review measured, with the stage's own window: a phone window, a phone, a tablet and a laptop. */
const WIDTHS = [342, 390, 768, 1280] as const

/** The most a button may differ from where it stood, in px: what a rounded fraction of a line gives. */
const TOLERANCE = 1

/**
 * Opens the specimen page and waits until its island has run.
 *
 * @param page - The page.
 */
async function openSpecimen(page: Page): Promise<void> {
  await page.goto(SPECIMEN_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await expect(page.getByRole('button', { name: 'Start run' })).toBeVisible()
}

/**
 * Reads where the two buttons of the run stand in the window, which is where a finger or a pointer finds them.
 *
 * @param page - The specimen page.
 * @returns The top of Start run and the top of Reset, in px from the top of the window.
 */
async function buttonTops(
  page: Page,
): Promise<{ readonly start: number; readonly reset: number }> {
  const start = await page
    .getByRole('button', { name: 'Start run', exact: true })
    .boundingBox()
  const reset = await page
    .getByRole('button', { name: 'Reset', exact: true })
    .boundingBox()
  return { start: start?.y ?? -1, reset: reset?.y ?? -1 }
}

/**
 * Reads where the two buttons of the run stand in the scrolled content of the page, which is where they stand whatever
 * the reader has scrolled to reach the form (the page scrolls in its `main`, so a button seen in the window moves when the
 * reader scrolls, and not when the layout changes).
 *
 * @param page - The specimen page.
 * @returns The top of Start run and the top of Reset, in px from the top of the content of `main`.
 */
async function buttonOffsets(
  page: Page,
): Promise<{ readonly start: number; readonly reset: number }> {
  return page.evaluate(() => {
    const main = document.querySelector('main')
    const offsetOf = (name: string): number => {
      const button = Array.from(document.querySelectorAll('button')).find(
        (candidate) => candidate.textContent === name,
      )
      return (
        (button?.getBoundingClientRect().top ?? -1) -
        (main?.getBoundingClientRect().top ?? 0) +
        (main?.scrollTop ?? 0)
      )
    }
    return { start: offsetOf('Start run'), reset: offsetOf('Reset') }
  })
}

/**
 * Tells whether a control lies whole inside the window, so that a reader sees it without scrolling.
 *
 * @param page - The specimen page.
 * @param name - The button's words.
 * @returns Whether the button's box lies inside the window.
 */
async function isInsideWindow(page: Page, name: string): Promise<boolean> {
  return page.getByRole('button', { name, exact: true }).evaluate((button) => {
    const box = button.getBoundingClientRect()
    return box.top >= 0 && box.bottom <= window.innerHeight
  })
}

// Each width the review measured gets its own window and its own two tests
for (const width of WIDTHS) {
  test.describe(`in a window ${String(width)}px wide`, () => {
    test.use({ viewport: { width, height: width < 700 ? 844 : 800 } })

    test(
      `Start run and Reset stay where they were when Start run is pressed with the mouse, and the task stays on show, at ${String(width)}px`,
      { tag: '@desktop' },
      async ({ page }) => {
        // Arrange
        await openSpecimen(page)
        const before = await buttonTops(page)

        // Act
        await page
          .getByRole('button', { name: 'Start run', exact: true })
          .click()
        await expect(
          page.getByRole('form', { name: 'Callback desk' }),
        ).toBeVisible()
        const after = await buttonTops(page)

        // Assert
        expect(
          Math.abs(after.start - before.start),
          `Start run stood at ${String(before.start)} and stands at ${String(after.start)}`,
        ).toBeLessThanOrEqual(TOLERANCE)
        expect(
          Math.abs(after.reset - before.reset),
          `Reset stood at ${String(before.reset)} and stands at ${String(after.reset)}`,
        ).toBeLessThanOrEqual(TOLERANCE)
        expect(await isInsideWindow(page, 'Start run')).toBe(true)
        await expect(page.locator('[data-aue-task]')).toBeVisible()
      },
    )

    test(
      `Start run and Reset stand in one place through four runs by keyboard, from the first Ready to the Reset after the summary, at ${String(width)}px`,
      { tag: '@desktop' },
      async ({ page }) => {
        // Arrange
        await openSpecimen(page)
        const start = page.getByRole('button', {
          name: 'Start run',
          exact: true,
        })
        await start.focus()
        const first = await buttonOffsets(page)
        const stops: {
          readonly place: string
          readonly start: number
          readonly reset: number
        }[] = []
        const note = async (place: string): Promise<void> => {
          stops.push({ place, ...(await buttonOffsets(page)) })
        }

        // Act
        // Four runs, each by keyboard from Start run to the button that leaves the result
        for (let run = 1; run <= 4; run += 1) {
          await note(`run ${String(run)} ready`)
          await page.keyboard.press('Enter')
          await expect(page.getByLabel('Your name')).toBeFocused()
          await note(`run ${String(run)} working`)
          await page.keyboard.type('Ayla Rowe')
          await pressTab(page)
          await page.keyboard.type('555 0142')
          await pressTab(page)
          await page.keyboard.type('Thu')
          await pressTab(page)
          await page.keyboard.press('Space')
          await pressTab(page)
          await expect(
            page.getByRole('button', { name: 'Send request' }),
          ).toBeFocused()
          await page.keyboard.press('Enter')
          await expect(
            page.getByRole('button', { name: '1, hard' }),
          ).toBeFocused()
          await note(`run ${String(run)} rating`)
          await pressTab(page)
          await pressTab(page)
          await page.keyboard.press('Enter')
          await expect(
            page.getByRole('button', {
              name: run < 4 ? 'Next run' : 'See the summary',
              exact: true,
            }),
          ).toBeFocused()
          await note(`run ${String(run)} revealed`)
          await page.keyboard.press('Enter')
          // The last run ends in Finished, where the focus goes to Reset and not to Start run
          if (run < 4) {
            await expect(start).toBeFocused()
          }
        }
        await expect(
          page.getByRole('button', { name: 'Reset', exact: true }),
        ).toBeFocused()
        await note('finished')
        await page.keyboard.press('Enter')
        await expect(start).toBeFocused()
        await note('reset')

        // Assert
        const moved = stops.filter(
          (stop) =>
            Math.abs(stop.start - first.start) > TOLERANCE ||
            Math.abs(stop.reset - first.reset) > TOLERANCE,
        )
        expect(
          moved,
          `the buttons stood at ${String(first.start)} and ${String(first.reset)} at the first Ready`,
        ).toEqual([])
        expect(stops.map((stop) => stop.place)).toEqual([
          'run 1 ready',
          'run 1 working',
          'run 1 rating',
          'run 1 revealed',
          'run 2 ready',
          'run 2 working',
          'run 2 rating',
          'run 2 revealed',
          'run 3 ready',
          'run 3 working',
          'run 3 rating',
          'run 3 revealed',
          'run 4 ready',
          'run 4 working',
          'run 4 rating',
          'run 4 revealed',
          'finished',
          'reset',
        ])
      },
    )
  })
}

test.describe('in a laptop window, with axe', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test(
    'no state of a run has an accessibility violation: ready, working, rating, revealed and finished',
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await openSpecimen(page)
      const violations: Record<string, string[]> = {}
      const scan = async (state: string): Promise<void> => {
        const results = await axeResultsOf(page)
        violations[state] = results.violations.map((violation) => violation.id)
      }

      // Act
      await scan('ready')
      await page.getByRole('button', { name: 'Start run', exact: true }).click()
      await expect(page.getByLabel('Your name')).toBeFocused()
      await scan('working')
      await page.getByRole('button', { name: 'Send request' }).click()
      await expect(page.getByRole('button', { name: '1, hard' })).toBeFocused()
      await scan('rating')
      await page
        .getByRole('button', { name: '3', exact: false })
        .first()
        .click()
      await expect(page.locator('[data-aue-result]')).toBeVisible()
      await scan('revealed')
      await page.getByRole('button', { name: 'Next run', exact: true }).click()
      // The three runs that follow go by without a scan: they show the same states
      for (let run = 2; run <= 4; run += 1) {
        await page
          .getByRole('button', { name: 'Start run', exact: true })
          .click()
        await page.getByRole('button', { name: 'Send request' }).click()
        await page
          .getByRole('button', { name: '3', exact: false })
          .first()
          .click()
        await page
          .getByRole('button', {
            name: run < 4 ? 'Next run' : 'See the summary',
            exact: true,
          })
          .click()
      }
      await expect(page.locator('[data-aue-summary]')).toBeVisible()
      await scan('finished')

      // Assert
      expect(violations).toEqual({
        ready: [],
        working: [],
        rating: [],
        revealed: [],
        finished: [],
      })
    },
  )
})

test.describe('on a touch phone', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  })

  test('a tap on Start run leaves Start run and Reset where they were, with Start run inside the window and the task on show', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page)
    const before = await buttonTops(page)

    // Act
    await page.getByRole('button', { name: 'Start run', exact: true }).tap()
    await expect(
      page.getByRole('form', { name: 'Callback desk' }),
    ).toBeVisible()
    const after = await buttonTops(page)

    // Assert
    expect(Math.abs(after.start - before.start)).toBeLessThanOrEqual(TOLERANCE)
    expect(Math.abs(after.reset - before.reset)).toBeLessThanOrEqual(TOLERANCE)
    expect(await isInsideWindow(page, 'Start run')).toBe(true)
    await expect(page.locator('[data-aue-task]')).toBeVisible()
  })

  test('Send request, a number of the rating and Next run by finger leave Start run and Reset where they were', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page)
    const first = await buttonOffsets(page)
    const tops: number[] = []

    // Act
    await page.getByRole('button', { name: 'Start run', exact: true }).tap()
    await page.getByLabel('Your name').fill('Ayla Rowe')
    await page.getByLabel('Phone number').fill('555 0142')
    await page.getByLabel('Day').selectOption('Thursday')
    await page.getByLabel('First round').tap()
    tops.push((await buttonOffsets(page)).start)
    await page.getByRole('button', { name: 'Send request' }).tap()
    await expect(page.locator('[data-aue-rating]')).toBeVisible()
    tops.push((await buttonOffsets(page)).start)
    await page.getByRole('button', { name: '4', exact: false }).first().tap()
    await expect(page.locator('[data-aue-result]')).toBeVisible()
    tops.push((await buttonOffsets(page)).start)
    await page.getByRole('button', { name: 'Next run', exact: true }).tap()
    await expect(page.locator('[data-aue-result]')).toHaveCount(0)
    tops.push((await buttonOffsets(page)).start)

    // Assert
    expect(tops.map((top) => Math.abs(top - first.start) <= TOLERANCE)).toEqual(
      [true, true, true, true],
    )
  })

  test('the task is inside the window with Start run in every state of the first run', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page)

    // Act
    const readyTask = await page.locator('[data-aue-task]').boundingBox()
    await page.getByRole('button', { name: 'Start run', exact: true }).tap()
    await expect(
      page.getByRole('form', { name: 'Callback desk' }),
    ).toBeVisible()
    const workingTask = await page.locator('[data-aue-task]').boundingBox()

    // Assert
    expect(readyTask?.y).toBe(workingTask?.y)
    expect(workingTask?.y).toBeGreaterThanOrEqual(0)
    expect(
      (workingTask?.y ?? 0) + (workingTask?.height ?? 0),
    ).toBeLessThanOrEqual(844)
  })
})
