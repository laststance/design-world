import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { waitForArrivalToEnd } from './arrival-settled.ts'

/** The exhibition that holds the piece "Five ways to wait". */
const WAITING = '/exhibitions/five-ways-to-wait'

/** The four cards whose button starts a timed wait, by their `data-wait`, with the name their Start button carries. */
const TIMED_CARDS = [
  { wait: 'spinner', button: 'Start the spinner' },
  { wait: 'progress-bar', button: 'Start the progress bar' },
  { wait: 'skeleton-screen', button: 'Start the skeleton screen' },
  {
    wait: 'revealing-nested-content',
    button: 'Start revealing nested content',
  },
] as const

/** Two phones, a tablet and a laptop. */
const WIDTHS = [342, 390, 768, 1280] as const

/**
 * Opens the piece once the page has arrived, and sets every wait to a length, read back from the piece's own output.
 *
 * The page's arrival, whose blocks rise 28px over its first second, ends before a press is aimed (#715): on CI's runner
 * the first press of the piece left the spinner idle. The output that says the length is the piece's answer to its
 * range: a press before the piece answers changes nothing (an `astro-island` without `ssr` says only that React has the
 * work, `CLAUDE.md`, "Testing"; #710).
 *
 * @param page - The page.
 * @param seconds - The wait length to set, from 1 to 8.
 * @returns The piece.
 */
async function openFiveWays(page: Page, seconds: number): Promise<Locator> {
  await page.goto(WAITING)
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0)
  await waitForArrivalToEnd(page)
  const piece = page.locator('[data-piece="five"]')
  await piece.getByRole('slider').fill(String(seconds))
  await expect(piece.locator('output')).toHaveText(
    `${String(seconds)} ${seconds === 1 ? 'second' : 'seconds'}`,
  )
  return piece
}

/**
 * Says where a control stands in the window, in px from its top: what stands under a finger or a pointer that has not
 * moved.
 *
 * @param control - The control.
 * @returns Its top in the window, once the next frame is drawn.
 */
async function topInTheWindow(control: Locator): Promise<number> {
  return control.evaluate(
    async (element) =>
      new Promise<number>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            resolve(element.getBoundingClientRect().top)
          })
        })
      }),
  )
}

/**
 * Presses a control as the project's reader does, a finger on a touch screen and a mouse otherwise, after bringing it to
 * the window's middle, and says how far it moved in the window from just before the press to once the press's change is
 * drawn.
 *
 * @param page - The page.
 * @param control - The control to press.
 * @param hasTouch - Whether the project's screen is a touch screen.
 * @param isChanged - Says when the press's change has come, which the read waits for.
 * @returns How far the control moved, in px: 0 when it stands where it stood.
 */
async function moveOfThePress(
  page: Page,
  control: Locator,
  hasTouch: boolean,
  isChanged: () => Promise<void>,
): Promise<number> {
  const { x, y } = await control.evaluate((element) => {
    element.scrollIntoView({ block: 'center', behavior: 'instant' })
    const box = element.getBoundingClientRect()
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
  })
  // A mouse rests on the control first, as a reader's does
  if (!hasTouch) {
    await page.mouse.move(x, y)
  }
  const before = await topInTheWindow(control)
  // A finger taps; a mouse clicks where it rests
  await (hasTouch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y))
  await isChanged()
  return Math.round((await topInTheWindow(control)) - before)
}

// Each window is a test of its own
for (const width of WIDTHS) {
  // protects=a press on a card's Start or Run again leaves the button where it stood, so that a reader who starts a way to
  // wait and starts it again presses the same button twice (#975: the status line above the button changed its length
  // and the Start button moved 12 to 36px under the finger, at 1280 and 390px); fails_when=what a run brings (its words,
  // its picture) stands above the button and changes its height; no_claim=the cards below the pressed one, which a
  // finished run may move
  test(`a press on each card’s Start and Run again in Five ways to wait leaves the button where it stood: ${String(width)}px (#975)`, async ({
    page,
  }, testInfo) => {
    // Arrange
    const hasTouch = testInfo.project.use.hasTouch === true
    await page.setViewportSize({ width, height: 844 })
    const piece = await openFiveWays(page, 1)
    const moves: string[] = []

    // Act
    for (const { wait, button } of TIMED_CARDS) {
      const card = piece.locator(`[data-wait="${wait}"]`)
      const start = card.getByRole('button', { name: button })
      const move = await moveOfThePress(page, start, hasTouch, async () => {
        await expect(card).not.toHaveAttribute('data-phase', 'idle')
      })
      moves.push(`${wait} Start ${String(move)}`)
    }
    // Each card again, once its run is over: its button says Run again
    for (const { wait, button } of TIMED_CARDS) {
      const card = piece.locator(`[data-wait="${wait}"]`)
      await expect(card).toHaveAttribute('data-phase', 'done')
      const runAgain = card.getByRole('button', { name: button })
      const move = await moveOfThePress(page, runAgain, hasTouch, async () => {
        await expect(card).not.toHaveAttribute('data-phase', 'done')
      })
      moves.push(`${wait} Run again ${String(move)}`)
    }

    // Assert
    expect(moves).toEqual([
      'spinner Start 0',
      'progress-bar Start 0',
      'skeleton-screen Start 0',
      'revealing-nested-content Start 0',
      'spinner Run again 0',
      'progress-bar Run again 0',
      'skeleton-screen Run again 0',
      'revealing-nested-content Run again 0',
    ])
  })

  // protects=a press on "Add a task" and on "Make the save fail" leaves the pressed button where it stood (#975: the new
  // task stood above the button, which went 43 to 68px down at 342 and 768px); fails_when=a new task takes a place above
  // the buttons; no_claim=the list's own order, which exhibitions.spec.ts reads
  test(`a press on Add a task and on Make the save fail in Five ways to wait leaves the button where it stood: ${String(width)}px (#975)`, async ({
    page,
  }, testInfo) => {
    // Arrange
    const hasTouch = testInfo.project.use.hasTouch === true
    await page.setViewportSize({ width, height: 844 })
    const piece = await openFiveWays(page, 1)
    const card = piece.locator('[data-wait="optimistic-update"]')
    const add = card.getByRole('button', { name: 'Add a task' })
    const fail = card.getByRole('switch', { name: 'Make the save fail' })
    const pending = card.locator('[data-pending="true"]')

    // Act
    const firstAdd = await moveOfThePress(page, add, hasTouch, async () => {
      await expect(pending).toHaveCount(1)
    })
    await expect(pending).toHaveCount(0)
    const failOn = await moveOfThePress(page, fail, hasTouch, async () => {
      await expect(fail).toHaveAttribute('aria-checked', 'true')
    })
    const failingAdd = await moveOfThePress(page, add, hasTouch, async () => {
      await expect(pending).toHaveCount(1)
    })
    await expect(pending).toHaveCount(0)
    const failOff = await moveOfThePress(page, fail, hasTouch, async () => {
      await expect(fail).toHaveAttribute('aria-checked', 'false')
    })

    // Assert
    expect([firstAdd, failOn, failingAdd, failOff]).toEqual([0, 0, 0, 0])
  })
}

// Each setting of motion is a test of its own
for (const { reducedMotion, says } of [
  {
    reducedMotion: 'no-preference',
    says: 'Waiting. The ring turns until the report is ready.',
  },
  {
    reducedMotion: 'reduce',
    says: 'Waiting. The ring stands still until the report is ready.',
  },
] as const) {
  // protects=the spinner card's words say what its ring does: it turns, and for a reader who asked for less motion it
  // stands still, as the article's "Less motion" says (#975, the reviews' v1-dr-502: under reduced motion the card said
  // "The ring turns" while the ring stood still); fails_when=the card says the ring turns while it stands still;
  // no_claim=whether the ring turns, which exhibitions.spec.ts reads
  test(`the spinner card says what its ring does while the wait lasts: motion ${reducedMotion} (#975)`, async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion })
    await page.setViewportSize({ width: 1280, height: 900 })
    const piece = await openFiveWays(page, 8)
    const card = piece.locator('[data-wait="spinner"]')

    // Act
    await card.getByRole('button', { name: 'Start the spinner' }).click()

    // Assert
    await expect(card.getByRole('status')).toHaveText(says)
  })
}
