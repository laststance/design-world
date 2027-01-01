import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { waitForArrivalToEnd } from './arrival-settled.ts'
import { holdThePageClock, turnThePageClock } from './page-clock.ts'
import { pressTab } from './tab-key.ts'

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
 * The page's arrival, whose blocks rise 28px over its first second, ends before a press is aimed (#715). The output that
 * says the length is the piece's answer to its range: a press before the piece answers changes nothing (an
 * `astro-island` without `ssr` says only that React has the work, `docs/end-to-end-tests.md`; #710). The range is brought
 * into the window at once before it is set: Playwright's `fill` scrolls a field into view under the page's own
 * `scroll-behavior: smooth`, and on Linux that smooth scroll went on 15 to 108px past the instant scroll that aimed the
 * first press at 342px, so the press met the card under its Start (a job of 30 runs: 8 presses on the card,
 * `document.elementFromPoint` at the point; the page at rest and a reader's wheel moved the window by nothing).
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
  const range = piece.getByRole('slider')
  await range.evaluate((element) => {
    element.scrollIntoView({ block: 'center', behavior: 'instant' })
  })
  await range.fill(String(seconds))
  await expect(piece.locator('output')).toHaveText(
    `${String(seconds)} ${seconds === 1 ? 'second' : 'seconds'}`,
  )
  return piece
}

/**
 * Says where a control stands in the window, in px from its top: what stands under a finger or a pointer that has not
 * moved.
 *
 * The tests of a press call it with the page's clock held, which fakes `requestAnimationFrame` (frames of the page come
 * only with the test's turns), so it waits for two frames of the browser's own: an animation of nothing on the
 * document's timeline, which ends as the browser draws its frames.
 *
 * @param control - The control.
 * @returns Its top in the window, once the next frame is drawn.
 */
async function topInTheWindow(control: Locator): Promise<number> {
  return control.evaluate(async (element) => {
    await element.animate([], { duration: 32 }).finished
    return element.getBoundingClientRect().top
  })
}

/**
 * Presses a control as the project's reader does, a finger on a touch screen and a mouse otherwise: it brings the
 * control to the window's middle (from 40rem the section track sticks under the top bar, where a control brought only
 * as far as the window's top lies under it) and reads its middle in the same task, presses there, and says how far the
 * control moved in the window from that read to once the press's change is drawn.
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
  const { x, y, before } = await control.evaluate((element) => {
    element.scrollIntoView({ block: 'center', behavior: 'instant' })
    const box = element.getBoundingClientRect()
    return {
      x: box.left + box.width / 2,
      y: box.top + box.height / 2,
      before: box.top,
    }
  })
  // A mouse rests on the control first, as a reader's does
  if (!hasTouch) {
    await page.mouse.move(x, y)
  }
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
    // A run lasts the 1 s of a timer of the page, which the test holds and turns: Run again's change, read by an expect
    // that retries on the wall's clock, can end before the read on a loaded runner, and the read then waits for ever
    // (#1081)
    await page.clock.install()
    const piece = await openFiveWays(page, 1)
    await holdThePageClock(page)
    const moves: string[] = []

    // Act
    // One card at a time, its run over before the next card is pressed: a run that ends changes the room of the cards
    // under it (an ended skeleton), which no press of another card may be read as (CodeRabbit's review of #1001)
    for (const { wait, button } of TIMED_CARDS) {
      const card = piece.locator(`[data-wait="${wait}"]`)
      const control = card.getByRole('button', { name: button })
      const start = await moveOfThePress(page, control, hasTouch, async () => {
        await expect(card).not.toHaveAttribute('data-phase', 'idle')
      })
      await turnThePageClock(page, 1000)
      await expect(card).toHaveAttribute('data-phase', 'done')
      const runAgain = await moveOfThePress(
        page,
        control,
        hasTouch,
        async () => {
          await expect(card).not.toHaveAttribute('data-phase', 'done')
        },
      )
      await turnThePageClock(page, 1000)
      await expect(card).toHaveAttribute('data-phase', 'done')
      moves.push(
        `${wait} Start ${String(start)}`,
        `${wait} Run again ${String(runAgain)}`,
      )
    }

    // Assert
    expect(moves).toEqual([
      'spinner Start 0',
      'spinner Run again 0',
      'progress-bar Start 0',
      'progress-bar Run again 0',
      'skeleton-screen Start 0',
      'skeleton-screen Run again 0',
      'revealing-nested-content Start 0',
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
    // A save lasts the 1 s of a timer of the page, which the test holds and turns: the new task, read by an expect that
    // retries on the wall's clock, can be saved before the read on a loaded runner, and the read then waits for ever
    // (#1081)
    await page.clock.install()
    const piece = await openFiveWays(page, 1)
    await holdThePageClock(page)
    const card = piece.locator('[data-wait="optimistic-update"]')
    const add = card.getByRole('button', { name: 'Add a task' })
    const fail = card.getByRole('switch', { name: 'Make the save fail' })
    const pending = card.locator('[data-pending="true"]')

    // Act
    const firstAdd = await moveOfThePress(page, add, hasTouch, async () => {
      await expect(pending).toHaveCount(1)
    })
    await turnThePageClock(page, 1000)
    await expect(pending).toHaveCount(0)
    const failOn = await moveOfThePress(page, fail, hasTouch, async () => {
      await expect(fail).toHaveAttribute('aria-checked', 'true')
    })
    const failingAdd = await moveOfThePress(page, add, hasTouch, async () => {
      await expect(pending).toHaveCount(1)
    })
    await turnThePageClock(page, 1000)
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

/** What the piece held at one change of its markup: each card's height and phase, and where each control stood. */
interface PieceState {
  /** Each card's height, by its `data-wait`. */
  readonly heights: Readonly<Record<string, number>>
  /** Each card's phase, and the parts the last card has ready and the tasks still saving, as words. */
  readonly phases: Readonly<Record<string, string>>
  /** The top of each control of the piece in the document, by its name. */
  readonly tops: Readonly<Record<string, number>>
}

declare global {
  interface Window {
    /** The record that {@link recordThePiece} keeps. */
    pieceStates?: PieceState[]
  }
}

/**
 * Starts a record, in the page, of every state the piece's markup goes through: at each change (a `MutationObserver`,
 * which no stalled frame skips, `docs/end-to-end-tests.md`) it reads each card's height and phase and the top of each control
 * in the document, so that a scroll of the window changes nothing that it reads.
 *
 * @param piece - The piece.
 */
async function recordThePiece(piece: Locator): Promise<void> {
  await piece.evaluate((element) => {
    const states: PieceState[] = []
    const read = (): void => {
      const heights: Record<string, number> = {}
      const phases: Record<string, string> = {}
      const tops: Record<string, number> = {}
      // Each card: its height, and where its run is
      for (const card of element.querySelectorAll<HTMLElement>('[data-wait]')) {
        const wait = card.dataset.wait ?? ''
        heights[wait] =
          Math.round(card.getBoundingClientRect().height * 10) / 10
        const parts =
          card
            .querySelector('[data-ready-parts]')
            ?.getAttribute('data-ready-parts') ?? '-'
        const saving = card.querySelectorAll('[data-pending="true"]').length
        phases[wait] = `${card.dataset.phase ?? ''} ${parts} ${String(saving)}`
      }
      // Each control, by the name it is pressed by
      for (const control of element.querySelectorAll('button, input')) {
        const name =
          control.getAttribute('aria-label') ?? control.textContent ?? ''
        tops[name] =
          Math.round(
            (control.getBoundingClientRect().top + window.scrollY) * 10,
          ) / 10
      }
      states.push({ heights, phases, tops })
    }
    read()
    new MutationObserver(read).observe(element, {
      attributes: true,
      characterData: true,
      childList: true,
      subtree: true,
    })
    window.pieceStates = states
  })
}

/**
 * Turns the page's held clock on by one tick of the waits (100 ms) at a time until the card's run is over, and lets the
 * page answer each tick before the next: React writes a timer's change in a task of its scheduler (a message), so a task
 * posted after it runs once the change is in the page.
 *
 * @param page - The page, its clock held.
 * @param isOver - Says whether the run is over.
 */
async function runTheClockThrough(
  page: Page,
  isOver: () => Promise<boolean>,
): Promise<void> {
  // A wait of 1 s is ten ticks; twenty bound the loop
  for (let tick = 0; tick < 20 && !(await isOver()); tick += 1) {
    await turnThePageClock(page, 100)
    await page.evaluate(
      async () =>
        new Promise<void>((resolve) => {
          const channel = new MessageChannel()
          channel.port1.onmessage = (): void => {
            resolve()
          }
          channel.port2.postMessage(null)
        }),
    )
  }
}

/**
 * Says how far a value of the record ranged, in whole pixels of the screen: the part of a pixel by which Firefox snaps a
 * box to the screen's pixels as the page scrolls (0.1 to 0.4px, with nothing of the piece changed) is no move a reader
 * sees.
 *
 * @param values - The value at each state of the record.
 * @returns The range, from the least to the most, or nothing when it is under one pixel.
 */
function rangeOf(values: readonly (number | undefined)[]): string | null {
  const numbers = values.filter((value) => value !== undefined)
  const least = Math.min(...numbers)
  const most = Math.max(...numbers)
  // Under a pixel of the screen nothing moved
  if (most - least < 1) {
    return null
  }
  return `${String(least)} to ${String(most)}`
}

/**
 * Lists what moved in a record: each card whose height changed by a pixel or more, and each control that moved by a
 * pixel or more, with the range it had.
 *
 * @param states - The record.
 * @returns One line for each, none when nothing moved.
 */
function whatMoved(states: readonly PieceState[]): string[] {
  const first = states[0]
  // A record with no state holds nothing to compare
  if (first === undefined) {
    return ['no state was read']
  }
  const heights = Object.keys(first.heights).map((wait) => ({
    what: `${wait} height`,
    range: rangeOf(states.map((state) => state.heights[wait])),
  }))
  const tops = Object.keys(first.tops).map((name) => ({
    what: `${name} top`,
    range: rangeOf(states.map((state) => state.tops[name])),
  }))
  return [...heights, ...tops]
    .filter(({ range }) => range !== null)
    .map(({ what, range }) => `${what} ${range ?? ''}`)
}

/**
 * Lists, for one card, the phases the record saw, in order, each change once: the proof that the record reached every
 * state of the card's runs.
 *
 * @param states - The record.
 * @param wait - The card's `data-wait`.
 * @returns The phases, as `phase parts saving`.
 */
function phasesSeen(states: readonly PieceState[], wait: string): string[] {
  const phases = states.map((state) => state.phases[wait] ?? '')
  // A phase that the state before it had already is the same phase read again
  return phases.filter((phase, index) => phase !== phases[index - 1])
}

// Each window is a test of its own
for (const width of WIDTHS) {
  // protects=every card of Five ways to wait keeps one height through its run, so that nothing under a card moves while
  // it runs (#1036, the reviews' v1-mi-751: the skeleton screen's card grew 12px when its placeholders came and 44px,
  // 110px in WebKit, when the rows replaced them, under a line that says the placeholders hold the rows' places, and
  // took Add a task, Make the save fail and the last card's Start 56 to 122px down; revealing nested content grew 61px
  // and a new task 43px); fails_when=a placeholder is not the size of the row it stands for, a card is taller before or
  // after its run than during it, or a control of the piece moves while a card runs; no_claim=the pressed button, which
  // the tests above read
  test(`every card of Five ways to wait keeps one height through its run, and no control of the piece moves: ${String(width)}px (#1036)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 844 })
    await page.clock.install()
    const piece = await openFiveWays(page, 1)
    await holdThePageClock(page)
    await recordThePiece(piece)

    // Act
    // One card at a time, each run twice (Start, then Run again), its run over before the next card is pressed
    for (const { wait, button } of TIMED_CARDS) {
      const card = piece.locator(`[data-wait="${wait}"]`)
      // Start, then Run again: the second run starts from the rows the first one left
      for (let run = 0; run < 2; run += 1) {
        await card.getByRole('button', { name: button }).click()
        await runTheClockThrough(
          page,
          async () => (await card.getAttribute('data-phase')) === 'done',
        )
        await expect(card).toHaveAttribute('data-phase', 'done')
      }
    }
    // The optimistic card: a save that works, then one that fails
    const optimistic = piece.locator('[data-wait="optimistic-update"]')
    const saving = optimistic.locator('[data-pending="true"]')
    const isSaved = async (): Promise<boolean> => (await saving.count()) === 0
    await optimistic.getByRole('button', { name: 'Add a task' }).click()
    await runTheClockThrough(page, isSaved)
    await expect(saving).toHaveCount(0)
    await optimistic.getByRole('switch', { name: 'Make the save fail' }).click()
    await optimistic.getByRole('button', { name: 'Add a task' }).click()
    await runTheClockThrough(page, isSaved)
    await expect(saving).toHaveCount(0)
    const states = await page.evaluate(() => window.pieceStates ?? [])

    // Assert
    expect(whatMoved(states)).toEqual([])
    expect(phasesSeen(states, 'skeleton-screen')).toEqual([
      'idle - 0',
      'waiting - 0',
      'done - 0',
      'waiting - 0',
      'done - 0',
    ])
    expect(phasesSeen(states, 'revealing-nested-content')).toEqual([
      'idle 0 0',
      'waiting 0 0',
      'waiting 1 0',
      'waiting 2 0',
      'done 3 0',
      'waiting 0 0',
      'waiting 1 0',
      'waiting 2 0',
      'done 3 0',
    ])
    expect(phasesSeen(states, 'optimistic-update')).toEqual([
      'idle - 0',
      'waiting - 1',
      'idle - 0',
      'waiting - 1',
      'idle - 0',
    ])
  })
}

// protects=a keyboard reader brings the optimistic card's older tasks back once its list scrolls in its room (#1036: the
// list keeps one room and scrolls, and no task row takes the focus, so the list itself does while it scrolls);
// fails_when=the scrolling list is no Tab stop, or a key on it scrolls nothing; no_claim=the list's height, which the
// test above reads
test('the optimistic card’s list takes the keyboard’s focus once it scrolls, and Home brings the first task back into view (#1036)', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  const piece = await openFiveWays(page, 1)
  const card = piece.locator('[data-wait="optimistic-update"]')
  const add = card.getByRole('button', { name: 'Add a task' })
  const saving = card.locator('[data-pending="true"]')
  const list = card.getByRole('list')
  // Two saves make four tasks, one more than the list's room holds
  for (const task of ['Task 3', 'Task 4']) {
    await add.click()
    await expect(card.getByRole('status')).toHaveText(`Saved ${task}.`)
  }
  await expect(saving).toHaveCount(0)
  await card.getByRole('switch', { name: 'Make the save fail' }).focus()

  // Act
  await pressTab(page)
  await expect(list).toBeFocused()
  await page.keyboard.press('Home')

  // Assert
  await expect
    .poll(async () =>
      list.evaluate((element) => {
        const first = element.querySelector('li')
        return (
          first !== null &&
          first.getBoundingClientRect().top >=
            element.getBoundingClientRect().top
        )
      }),
    )
    .toBe(true)
  await expect(list.getByText('Water the plants')).toBeVisible()
})
