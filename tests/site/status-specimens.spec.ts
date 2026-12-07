import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { filmOfTransitionsWhile } from './transition-film.ts'
import type { TransitionLook } from './transition-film.ts'

/** The three specimens whose state a line, a control or a region tells: the autosave note, the autoplay loop and the busy results. */
const AUTOSAVE_PAGE = 'autosave--trip-note'
const AUTOPLAY_PAGE = 'autoplay--hero-loop'
const BUSY_PAGE = 'busy-state--results'

/** What one sampled element looks like in one frame. */
interface ElementFrame {
  readonly top: number
  readonly height: number
  readonly opacity: number
  /** The first number of the computed `scale` property: 1 where the element has none. */
  readonly scale: number
  /** The computed `filter`, `none` where the element has none. */
  readonly filter: string
  /** The element's `data-active`, which says whether it is the shape of the current state. */
  readonly active: string | null
  readonly text: string
}

/** What one frame of the page looked like: the time, the animations that run, and each sampled element. */
interface Frame {
  readonly time: number
  /** How many animations and transitions of the document are running. */
  readonly animations: number
  /** How many of them never end. */
  readonly infinite: number
  readonly elements: Readonly<Record<string, ElementFrame | null>>
}

/**
 * Opens a specimen on its own page in a window of the given width and waits until its island has run, so that nothing
 * is read from an empty page.
 *
 * @param page - The browser's page.
 * @param variantId - The variant whose specimen page to open.
 * @param width - The window's width in pixels; 1280 where it is left out.
 */
async function openSpecimen(
  page: Page,
  variantId: string,
  width = 1280,
): Promise<void> {
  await page.setViewportSize({ width, height: 900 })
  await page.goto(`/specimens/${variantId}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Opens a specimen on a clock that stands still once the page has loaded, so that the page's timers (a chunk of results
 * that arrives every 500 ms) fire when the test turns the clock and not when the machine gets to them.
 *
 * A test that waits for the state "one row, four to come" with a poll of the clock on the wall misses it when the
 * machine stalls for longer than the 500 ms the state lasts: a loaded iPhone and WebKit ran through two rows at once. The
 * clock is installed before the page opens so that the page loads with its timers running, and held after it.
 *
 * @param page - The browser's page.
 * @param variantId - The variant whose specimen page to open.
 */
async function openSpecimenOnAHeldClock(
  page: Page,
  variantId: string,
): Promise<void> {
  await page.clock.install()
  await openSpecimen(page, variantId)
  await page.clock.pauseAt(Date.now() + 1_000)
}

/** The two timers of the autosave note, which its specimen waits: the pause after the last key, and the save itself. */
const AUTOSAVE_PAUSE_MS = 1_200
const AUTOSAVE_SAVE_MS = 900

/** What the autosave note's four shapes and its sentence are followed by: every shape, and the sentence beside them. */
const AUTOSAVE_FOLLOWED = '[data-shape], [role="status"] > span:last-child'

/**
 * Turns the pictures of films of the autosave note into frames that {@link shapeChangesOver} and the tests read: one
 * frame for each picture, each shape under its name and the sentence under `words`.
 *
 * @param films - The films of the note's changes, in the order they were taken.
 * @returns The frames of all the films one after the other.
 */
function framesOfFilms(
  films: readonly (readonly (readonly TransitionLook[])[])[],
): Frame[] {
  return films.flatMap((pictures) =>
    pictures.map((picture, index) => ({
      time: index * 40,
      animations: 0,
      infinite: 0,
      elements: Object.fromEntries(
        picture.map((look) => [
          look.shape ?? 'words',
          {
            top: 0,
            height: look.heightPx,
            opacity: look.opacity,
            scale: look.scale,
            filter: look.filter,
            active: look.active,
            text: look.text,
          },
        ]),
      ),
    })),
  )
}

/**
 * Takes the three films of an autosave save: the key that makes the note unsaved, the pause that starts the save, and the
 * save that ends. The page's clock is held and turned by the test, so each change comes when the test says, and each film
 * reads the transitions on their own timeline ({@link filmOfTransitionsWhile}), not the frames a loaded machine drew.
 *
 * @param page - The autosave specimen's page, opened on a held clock ({@link openSpecimenOnAHeldClock}).
 * @returns The frames of the three films one after the other.
 */
async function framesOfASave(page: Page): Promise<Frame[]> {
  const typed = await filmOfTransitionsWhile(
    page,
    AUTOSAVE_FOLLOWED,
    async () => {
      await page.locator('#autosave-note').click()
      await page.keyboard.press('End')
      await page.keyboard.type('!')
    },
    { isClockHeld: true },
  )
  const saving = await filmOfTransitionsWhile(
    page,
    AUTOSAVE_FOLLOWED,
    async () => {
      await page.clock.runFor(AUTOSAVE_PAUSE_MS)
    },
    { isClockHeld: true },
  )
  const saved = await filmOfTransitionsWhile(
    page,
    AUTOSAVE_FOLLOWED,
    async () => {
      await page.clock.runFor(AUTOSAVE_SAVE_MS)
    },
    { isClockHeld: true },
  )
  return framesOfFilms([typed, saving, saved])
}

/** The time between two chunks of the busy results, which the specimen's timer waits: a tick of the load. */
const ROW_TICK_MS = 500

/**
 * Lets the busy results' chunks arrive one tick at a time, from a clock held by {@link openSpecimenOnAHeldClock}.
 *
 * The page sets the timer of the next chunk once it has drawn the one before, so the clock turns one tick, and the test
 * waits for the row it brought, before it turns again: a single turn of several ticks would fire the first timer only.
 *
 * @param page - The browser's page, with the busy results open on a held clock.
 * @param firstRow - The number of the first row to let arrive, from 1.
 * @param lastRow - The number of the last row to let arrive.
 */
async function letRowsArrive(
  page: Page,
  firstRow: number,
  lastRow: number,
): Promise<void> {
  const realRows = page.locator(
    'ul[aria-label="Search results"] li:not([data-skeleton])',
  )
  // One tick for each row, and the row on the page before the next tick
  for (let row = firstRow; row <= lastRow; row += 1) {
    await page.clock.runFor(ROW_TICK_MS)
    await expect(realRows).toHaveCount(row)
  }
}

/**
 * Starts reading the page once for every frame the browser draws: the running animations, and for each named selector
 * the element's box, opacity, scale, filter and `data-active`. A cut that happens in one frame is seen here and nowhere
 * else, which is why the tests read frames and not stills.
 *
 * @param page - The page to read.
 * @param selectors - A CSS selector for each element to follow, by the name the test gives it.
 *
 * @example
 * ```ts
 * await startFrames(page, { words: '[role=status] span:last-child' })
 * ```
 */
async function startFrames(
  page: Page,
  selectors: Readonly<Record<string, string>>,
): Promise<void> {
  await page.evaluate((followed) => {
    const frames: unknown[] = []
    Reflect.set(window, '__statusFrames', frames)
    Reflect.set(window, '__statusFramesStop', false)
    const start = performance.now()
    const readFrame = (): void => {
      const elements: Record<string, unknown> = {}
      // Each followed element, or null while the page has none
      for (const [name, selector] of Object.entries(followed)) {
        const element = document.querySelector(selector)
        // A selector with no element yet is read as null
        if (element === null) {
          elements[name] = null
          continue
        }
        const box = element.getBoundingClientRect()
        const style = getComputedStyle(element)
        elements[name] = {
          top: box.top,
          height: box.height,
          opacity: Number(style.opacity),
          scale: Number.parseFloat(style.scale) || 1,
          filter: style.filter,
          active: element.getAttribute('data-active'),
          text: element.textContent,
        }
      }
      const animations = document.getAnimations()
      frames.push({
        time: performance.now() - start,
        animations: animations.length,
        infinite: animations.filter(
          (animation) =>
            animation.effect?.getComputedTiming().iterations === Infinity,
        ).length,
        elements,
      })
      // The loop goes on until the test stops it
      if (Reflect.get(window, '__statusFramesStop') !== true) {
        requestAnimationFrame(readFrame)
      }
    }
    requestAnimationFrame(readFrame)
  }, selectors)
}

/**
 * Stops the reading that {@link startFrames} began.
 *
 * @param page - The page being read.
 * @returns Every frame read since the start, in order.
 */
async function stopFrames(page: Page): Promise<Frame[]> {
  return page.evaluate(() => {
    Reflect.set(window, '__statusFramesStop', true)
    return Reflect.get(window, '__statusFrames')
  })
}

/**
 * Waits until the animations and transitions of the page that end have ended, so that a read of the page does not
 * catch a thing half way.
 *
 * @param page - The page.
 */
async function waitForTheMovesToEnd(page: Page): Promise<void> {
  await page.evaluate(async () => {
    // A move that the page cancels (a swell cut short by the next state) rejects its promise: it has ended all the same
    await Promise.allSettled(
      document
        .getAnimations()
        .filter(
          (animation) =>
            animation.effect?.getComputedTiming().iterations !== Infinity,
        )
        .map(async (animation) => animation.finished),
    )
  })
}

/**
 * Runs axe on the page as it stands, once its moves have ended, and says what it finds.
 *
 * @param page - The page, in the state to check.
 * @param state - The name of the state, which every line starts with.
 * @param options - `isClockHeld`: the page's clock is held by the test, so a state that the page's own timers would leave
 *   is read as it stands ({@link axeResultsOf}).
 * @returns `<state>: <rule id> (<count> elements)` for each violation; none when axe finds nothing.
 */
async function violationsIn(
  page: Page,
  state: string,
  options: { readonly isClockHeld?: boolean } = {},
): Promise<string[]> {
  await waitForTheMovesToEnd(page)
  const results = await axeResultsOf(page, options)
  return results.violations.map(
    (violation) =>
      `${state}: ${violation.id} (${String(violation.nodes.length)} elements)`,
  )
}

/**
 * Counts the cards of the state key on each row of its list.
 *
 * @param page - The specimen's page.
 * @returns The number of cards on each row, from the top: `[2, 2]` for two and two, `[3, 1]` for three and one.
 */
async function keyRowsOf(page: Page): Promise<number[]> {
  return page.evaluate(() => {
    const countsByTop = new Map<number, number>()
    // Cards of one row share a top
    for (const card of document.querySelectorAll(
      'section[aria-labelledby="states-heading"] ul > li',
    )) {
      const top = Math.round(card.getBoundingClientRect().top)
      countsByTop.set(top, (countsByTop.get(top) ?? 0) + 1)
    }
    return [...countsByTop.values()]
  })
}

/**
 * Lists the distances of an element below the page's title that the frames show, each once. The specimen scrolls inside its
 * own window, so a distance from the title is the measure of a move that a scroll leaves alone.
 *
 * @param frames - Frames that followed the element and the page's title (named `title`).
 * @param name - The name of the element in the sampler.
 * @returns The distinct distances in pixels; one entry means the element never moved against the title.
 */
function distancesBelowTitle(frames: readonly Frame[], name: string): number[] {
  return [
    ...new Set(
      frames.map(
        (frame) =>
          (frame.elements[name]?.top ?? Number.NaN) -
          (frame.elements.title?.top ?? Number.NaN),
      ),
    ),
  ]
}

/**
 * Tells whether a value is part way between nothing and whole.
 *
 * @param opacity - An opacity.
 * @returns Whether it is neither (almost) 0 nor (almost) 1.
 */
function isPartway(opacity: number): boolean {
  return opacity > 0.03 && opacity < 0.97
}

/** One change of the state of the autosave note, as the frames show it. */
interface ShapeChange {
  /** The shape the dot leaves. */
  readonly from: string
  /** The shape the dot goes to. */
  readonly to: string
  /** The index of the first frame in which the new shape is the active one. */
  readonly frameIndex: number
}

/**
 * Lists the changes of the autosave dot's shape in the frames, in order.
 *
 * @param frames - Frames that followed the four shapes under their own names.
 * @returns One change for each time another shape became the active one; the shape the first frame shows is the start.
 */
function shapeChangesOver(frames: readonly Frame[]): ShapeChange[] {
  const changes: ShapeChange[] = []
  let current: string | undefined
  // Each frame names the shape of the state of the note
  for (const [frameIndex, frame] of frames.entries()) {
    const active = ['saved', 'unsaved', 'saving', 'failed'].find(
      (shape) => frame.elements[shape]?.active === 'true',
    )
    // A frame with no active shape, or the same one as before, changes nothing
    if (active === undefined || active === current) {
      continue
    }
    // The first shape is where the note starts, and no change
    if (current !== undefined) {
      changes.push({ from: current, to: active, frameIndex })
    }
    current = active
  }
  return changes
}

/**
 * Puts the autosave note into its failed state: the connection goes off, a key is typed and the save fails, so that Retry
 * stands in the status row.
 *
 * @param page - The autosave specimen's page.
 */
async function failWhileOffline(page: Page): Promise<void> {
  await page.getByRole('radio', { name: 'Offline' }).click()
  await page.locator('#autosave-note').click()
  await page.keyboard.press('End')
  await page.keyboard.type('!')
  await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible({
    timeout: 8000,
  })
}

/** The four shapes of the autosave dot, by the name they have in a sampler. */
const AUTOSAVE_SHAPES = {
  saved: '[data-shape="saved"]',
  unsaved: '[data-shape="unsaved"]',
  saving: '[data-shape="saving"]',
  failed: '[data-shape="failed"]',
}

/** The widths the state keys are read at, with the cards of each row that the key must have there. */
const KEY_ROWS_BY_WIDTH: ReadonlyArray<readonly [number, number[]]> = [
  [342, [1, 1, 1, 1]],
  [390, [1, 1, 1, 1]],
  [768, [2, 2]],
  [1024, [2, 2]],
  [1280, [2, 2]],
]

// protects=a reader of the key of four states never meets three cards and one alone; fails_when=the shared list's three
// columns from 1024px come back for these specimens; no_claim=the key of the other specimens, which the shared list draws
for (const variantId of [AUTOSAVE_PAGE, AUTOPLAY_PAGE, BUSY_PAGE]) {
  test(`the key of ${variantId} stands two and two from 768px and one under another below it, never three and one`, async ({
    page,
  }) => {
    // Arrange
    const found: Record<number, number[]> = {}

    // Act
    for (const [width] of KEY_ROWS_BY_WIDTH) {
      await openSpecimen(page, variantId, width)
      found[width] = await keyRowsOf(page)
    }

    // Assert
    expect(found).toEqual(Object.fromEntries(KEY_ROWS_BY_WIDTH))
  })
}

/**
 * Measures how far the page reaches past its window sideways: the document, and the specimen's own scrolling area.
 *
 * @param page - The specimen's page.
 * @returns The widest overflow in pixels; 0 where nothing is wider than its window.
 */
async function sidewaysOverflowOf(page: Page): Promise<number> {
  return page.evaluate(() => {
    const scrollingArea = document.querySelector('main')
    return Math.max(
      0,
      document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
      scrollingArea === null
        ? 0
        : scrollingArea.scrollWidth - scrollingArea.clientWidth,
    )
  })
}

// protects=no state of the three pages is wider than a phone's window or the stage's 342px window; fails_when=the meter,
// the Retry row, the skeleton rows or the key's cards push the page sideways; no_claim=the 390px phone with a touch
// screen, which phone-overflow.spec.ts reads for every page
test('no state of the note, the loop or the results is wider than its window at 342, 390, 768 and 1280px', async ({
  page,
}) => {
  test.setTimeout(120_000)
  // Arrange
  const overflows: Record<string, number> = {}

  // Act
  for (const width of [342, 390, 768, 1280]) {
    await openSpecimen(page, AUTOSAVE_PAGE, width)
    await failWhileOffline(page)
    overflows[`autosave failed at ${String(width)}`] =
      await sidewaysOverflowOf(page)
    await openSpecimen(page, AUTOPLAY_PAGE, width)
    await page.getByRole('button', { name: 'Sound', exact: true }).click()
    overflows[`autoplay with sound at ${String(width)}`] =
      await sidewaysOverflowOf(page)
    await openSpecimen(page, BUSY_PAGE, width)
    await page.getByRole('button', { name: 'Load results' }).click()
    await expect(page.locator('[data-skeleton]').first()).toBeVisible()
    overflows[`busy loading at ${String(width)}`] =
      await sidewaysOverflowOf(page)
  }

  // Assert
  expect(
    Object.entries(overflows).filter(([, overflow]) => overflow > 0),
  ).toEqual([])
  expect(Object.keys(overflows)).toHaveLength(12)
})

test.describe('autosave note, Trip note', () => {
  test('the status dot crosses from one shape to the next over several frames, and the sentence arrives with it', async ({
    page,
  }) => {
    // protects=a reader sees the dot and the words change by a cross-fade; fails_when=a shape is cut for the next in one
    // frame (a frame with the old shape whole, then the new one whole), or a new shape arrives whole and sharp;
    // no_claim=the look of the fade at 60 frames a second, which depends on the machine
    // Arrange
    await openSpecimenOnAHeldClock(page, AUTOSAVE_PAGE)

    // Act
    const frames = await framesOfASave(page)
    await expect(page.getByRole('status')).toHaveText(
      'All changes saved. Version 2.',
    )

    // Assert
    const changes = shapeChangesOver(frames)
    expect(changes.map((change) => `${change.from} to ${change.to}`)).toEqual([
      'saved to unsaved',
      'unsaved to saving',
      'saving to saved',
    ])
    // Each change of shape shows the shape it goes to part way, small and blurred, in at least two frames
    for (const change of changes) {
      const after = frames.slice(change.frameIndex, change.frameIndex + 60)
      const arriving = after.filter((frame) =>
        isPartway(frame.elements[change.to]?.opacity ?? 0),
      )
      const going = after.filter((frame) =>
        isPartway(frame.elements[change.from]?.opacity ?? 1),
      )
      expect(arriving.length, `${change.to} arriving`).toBeGreaterThanOrEqual(2)
      expect(going.length, `${change.from} going`).toBeGreaterThanOrEqual(2)
      expect(
        arriving.some(
          (frame) =>
            (frame.elements[change.to]?.scale ?? 1) < 0.95 &&
            (frame.elements[change.to]?.filter ?? 'none').includes('blur('),
        ),
        `${change.to} small and blurred on its way`,
      ).toBe(true)
    }
    // The sentence arrives over frames too, once for the unsaved state and once for each state after it
    expect(
      frames.filter((frame) => isPartway(frame.elements.words?.opacity ?? 1))
        .length,
    ).toBeGreaterThanOrEqual(6)
  })

  test('the saving ring rises once and falls once: it is never cut at half strength by the end of a save', async ({
    page,
  }) => {
    // protects=the live ring is whole when it is the state and goes out smoothly; fails_when=a looping pulse is cut
    // (0.51 then 1.00 in one frame) where the save ends, so the ring's opacity has two peaks or a peak under 0.99;
    // no_claim=the swell of the ring, which is a size and no opacity
    // Arrange
    await openSpecimenOnAHeldClock(page, AUTOSAVE_PAGE)

    // Act
    const frames = await framesOfASave(page)

    // Assert
    const ring = frames.map((frame) => frame.elements.saving?.opacity ?? 0)
    const peak = Math.max(...ring)
    const peakAt = ring.indexOf(peak)
    // Up to the peak the ring never dims, and after it the ring never brightens
    const rises = ring
      .slice(0, peakAt + 1)
      .every(
        (value, index, series) =>
          index === 0 || value >= (series[index - 1] ?? 0) - 0.001,
      )
    const falls = ring
      .slice(peakAt)
      .every(
        (value, index, series) =>
          index === 0 || value <= (series[index - 1] ?? 1) + 0.001,
      )
    expect(peak).toBeGreaterThanOrEqual(0.99)
    expect(rises).toBe(true)
    expect(falls).toBe(true)
  })

  test('no animation that never ends runs on the page at load, and the key holds each state still', async ({
    page,
  }) => {
    // protects=the key's samples are held still, as the key says; fails_when=a sample (the Saving ring) loops from page
    // load; no_claim=the animations that start on a press, which the test above reads
    // Arrange
    await openSpecimen(page, AUTOSAVE_PAGE)

    // Act
    const atLoad = await page.evaluate(() =>
      document.getAnimations().map((animation) => ({
        iterations: String(animation.effect?.getComputedTiming().iterations),
        target:
          animation.effect instanceof KeyframeEffect
            ? (animation.effect.target?.className ?? '')
            : '',
      })),
    )

    // Assert
    expect(
      atLoad.filter((animation) => animation.iterations === 'Infinity'),
    ).toEqual([])
  })

  test('the status row stays 44px high and nothing under it moves while a save fails and Retry sends it again', async ({
    page,
  }) => {
    // protects=the row, Retry and the lines under it keep their places through a failure; fails_when=the sentence wraps
    // to another line or Retry's arrival pushes the connection switch and the facts down; no_claim=other sentences
    for (const width of [342, 390, 1280]) {
      // Arrange
      await openSpecimen(page, AUTOSAVE_PAGE, width)
      await page.getByRole('radio', { name: 'Offline' }).click()
      await startFrames(page, {
        status: '[role="status"]',
        title: 'h1',
        facts: 'dl',
        retry: 'button[type="button"]:not([role])',
      })

      // Act
      await page.locator('#autosave-note').click()
      await page.keyboard.press('End')
      await page.keyboard.type('!')
      await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible({
        timeout: 8000,
      })
      await page.getByRole('button', { name: 'Retry' }).click()
      await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible({
        timeout: 8000,
      })
      await page.waitForTimeout(500)
      const frames = await stopFrames(page)

      // Assert
      expect(
        [...new Set(frames.map((frame) => frame.elements.status?.height))],
        `status height at ${String(width)}`,
      ).toEqual([44])
      expect(
        distancesBelowTitle(frames, 'facts'),
        `distance of the facts below the title at ${String(width)}`,
      ).toHaveLength(1)
    }
  })

  test('a click on Retry sends the words again, and the focus goes to the note box and not to the page', async ({
    page,
  }) => {
    // protects=pressing Retry never leaves the keyboard on nothing; fails_when=the button that goes with the failure
    // takes the focus to the body; no_claim=the keyboard of a phone, which a tap on the box would raise
    // Arrange
    await openSpecimen(page, AUTOSAVE_PAGE)
    await failWhileOffline(page)

    // Act
    await page.getByRole('button', { name: 'Retry' }).click()

    // Assert
    await expect(page.locator('#autosave-note')).toBeFocused()
    await expect(page.getByRole('status')).toContainText('Saving.')
  })

  test('Enter on the focused Retry sends the words again, and the focus goes to the note box and not to the page', async ({
    page,
  }) => {
    // protects=the keyboard reader's focus stays on something lit after Retry; fails_when=the focus falls to the body;
    // no_claim=Space, which a button treats as Enter
    // Arrange
    await openSpecimen(page, AUTOSAVE_PAGE)
    await failWhileOffline(page)
    await page.getByRole('button', { name: 'Retry' }).focus()

    // Act
    await page.keyboard.press('Enter')

    // Assert
    await expect(page.locator('#autosave-note')).toBeFocused()
    await expect(page.getByRole('status')).toContainText('Saving.')
  })

  test('the note has no axe violation saved, unsaved, saving and not saved', async ({
    page,
  }) => {
    // protects=each of the four states is readable and named for assistive technology; fails_when=a state's dot, words
    // or Retry breaks an axe rule; no_claim=the rules axe cannot run in a browser
    // Arrange
    // The states "Unsaved changes" (1.2 s) and "Saving." (0.9 s) are the page's timers' to end, so the clock is held at
    // each of them while axe reads it: a scan on the machine's own clock took longer than they last on a phone's engine
    await openSpecimenOnAHeldClock(page, AUTOSAVE_PAGE)
    const found: string[] = []
    const held = { isClockHeld: true }

    // Act
    found.push(...(await violationsIn(page, 'saved', held)))
    await page.getByRole('radio', { name: 'Offline' }).click()
    await page.locator('#autosave-note').click()
    await page.keyboard.press('End')
    await page.keyboard.type('!')
    await expect(page.getByRole('status')).toContainText('Unsaved changes')
    found.push(...(await violationsIn(page, 'unsaved', held)))
    await page.clock.runFor(AUTOSAVE_PAUSE_MS)
    await expect(page.getByRole('status')).toContainText('Saving.')
    found.push(...(await violationsIn(page, 'saving', held)))
    await page.clock.runFor(AUTOSAVE_SAVE_MS)
    await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible()
    found.push(...(await violationsIn(page, 'not saved', held)))

    // Assert
    expect(found).toEqual([])
  })

  test.describe('on a touch screen', () => {
    test.use({ hasTouch: true })

    test('a tap on Retry sends the words again', async ({ page }) => {
      // protects=Retry works with a finger; fails_when=a tap on the button does nothing; no_claim=the size of the target,
      // which touch.spec.ts reads on every page
      // Arrange
      await openSpecimen(page, AUTOSAVE_PAGE, 390)
      await page.getByRole('radio', { name: 'Offline' }).tap()
      await page.locator('#autosave-note').tap()
      await page.keyboard.press('End')
      await page.keyboard.type('!')
      await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible({
        timeout: 8000,
      })

      // Act
      await page.getByRole('button', { name: 'Retry' }).tap()

      // Assert
      await expect(page.getByRole('status')).toContainText('Saving.')
    })
  })

  test.describe('for a reader who asked for reduced motion', () => {
    test.use({ reducedMotion: 'reduce' })

    test('the dot and the words change in one frame and nothing on the page animates', async ({
      page,
    }) => {
      // protects=a reduced-motion reader sees each state at once; fails_when=a fade or a swell still runs under reduce;
      // no_claim=the look of the end states, which the stills hold
      // Arrange
      await openSpecimen(page, AUTOSAVE_PAGE)
      await startFrames(page, {
        ...AUTOSAVE_SHAPES,
        words: '[role="status"] > span:last-child',
      })

      // Act
      await page.locator('#autosave-note').click()
      await page.keyboard.press('End')
      await page.keyboard.type('!')
      await expect(page.getByRole('status')).toHaveText(
        'All changes saved. Version 2.',
        { timeout: 8000 },
      )
      await page.waitForTimeout(400)
      const frames = await stopFrames(page)

      // Assert
      const shapeOpacities = frames.flatMap((frame) =>
        Object.keys(AUTOSAVE_SHAPES).map(
          (shape) => frame.elements[shape]?.opacity ?? 0,
        ),
      )
      expect(
        shapeOpacities.every((opacity) => opacity === 0 || opacity === 1),
      ).toBe(true)
      expect(Math.max(...frames.map((frame) => frame.animations))).toBe(0)
      expect(shapeChangesOver(frames).map((change) => change.to)).toEqual([
        'unsaved',
        'saving',
        'saved',
      ])
    })
  })
})

test.describe('autoplay loop, Hero loop', () => {
  /**
   * Finds the Sound control by the one name it has.
   *
   * @param page - The specimen's page.
   * @returns The button.
   */
  function soundControl(page: Page): ReturnType<Page['getByRole']> {
    return page.getByRole('button', { name: 'Sound', exact: true })
  }

  test('the Sound control is named Sound before and after a press, and aria-pressed carries the state', async ({
    page,
  }) => {
    // protects=a screen reader says "Sound, toggle button, not pressed" then "pressed", never "Sound off ... not pressed";
    // fails_when=the name changes with the state again; no_claim=what each screen reader says, which varies
    // Arrange
    await openSpecimen(page, AUTOPLAY_PAGE)
    const sound = soundControl(page)
    await expect(sound).toBeVisible()
    await expect(sound).toHaveAttribute('aria-pressed', 'false')

    // Act
    await sound.click()

    // Assert
    await expect(soundControl(page)).toHaveAttribute('aria-pressed', 'true')
    await expect(soundControl(page)).toHaveText('Sound')
    await expect(
      page.getByRole('button', { name: /^Sound (on|off)$/u }),
    ).toHaveCount(0)
  })

  test('the Sound control works with Space from the keyboard and shows the state as a shape beside its word', async ({
    page,
  }) => {
    // protects=the keyboard turns sound on and off and the state is a drawing and not a colour alone; fails_when=Space does
    // nothing, or the icon does not change; no_claim=the colour of the pressed state
    // Arrange
    await openSpecimen(page, AUTOPLAY_PAGE)
    const sound = soundControl(page)
    const iconOff = await sound
      .locator('svg path')
      .evaluateAll((paths) => paths.map((path) => path.getAttribute('d')))
    await sound.focus()

    // Act
    await page.keyboard.press('Space')
    const iconOn = await sound
      .locator('svg path')
      .evaluateAll((paths) => paths.map((path) => path.getAttribute('d')))

    // Assert
    await expect(sound).toHaveAttribute('aria-pressed', 'true')
    expect(iconOn).not.toEqual(iconOff)
    await page.keyboard.press('Space')
    await expect(sound).toHaveAttribute('aria-pressed', 'false')
  })

  test('the five bars of the meter move at five different speeds and change height, and their opacity stays whole', async ({
    page,
  }) => {
    // protects=the meter reads as a level, not as one block that fades; fails_when=the bars share one duration or phase, or
    // keep one height, or pulse in opacity; no_claim=how lifelike the movement is
    // Arrange
    await openSpecimen(page, AUTOPLAY_PAGE)
    await soundControl(page).click()
    await startFrames(page, {
      bar0: '[data-sound-meter] > span:nth-child(1)',
      bar1: '[data-sound-meter] > span:nth-child(2)',
      bar2: '[data-sound-meter] > span:nth-child(3)',
      bar3: '[data-sound-meter] > span:nth-child(4)',
      bar4: '[data-sound-meter] > span:nth-child(5)',
    })

    // Act
    await page.waitForTimeout(1600)
    const frames = await stopFrames(page)
    const timings = await page
      .locator('[data-sound-meter] > span')
      .evaluateAll((bars) =>
        bars.map((bar) => {
          const animation = bar.getAnimations()[0]
          return {
            duration: Number(animation?.effect?.getTiming().duration),
            delay: Number(animation?.effect?.getTiming().delay),
          }
        }),
      )

    // Assert
    expect(new Set(timings.map((timing) => timing.duration)).size).toBe(5)
    expect(new Set(timings.map((timing) => timing.delay)).size).toBe(5)
    // Each bar of the meter on its own
    for (const name of ['bar0', 'bar1', 'bar2', 'bar3', 'bar4']) {
      const heights = frames.map((frame) => frame.elements[name]?.height ?? 0)
      expect(Math.max(...heights) - Math.min(...heights), name).toBeGreaterThan(
        4,
      )
      expect(
        frames.every((frame) => frame.elements[name]?.opacity === 1),
        name,
      ).toBe(true)
    }
  })

  test('sound going on or off moves nothing in the row of controls or under it, at 342, 390 and 1280', async ({
    page,
  }) => {
    // protects=the meter's room is kept, so the radio row under the controls does not jump on a press; fails_when=the meter
    // is added to the row only while it plays and wraps it; no_claim=other rows
    for (const width of [342, 390, 1280]) {
      // Arrange
      await openSpecimen(page, AUTOPLAY_PAGE, width)
      await startFrames(page, {
        title: 'h1',
        below: '[role="radiogroup"], [role="group"]',
        meter: '[data-sound-meter]',
      })

      // Act
      await soundControl(page).click()
      await page.waitForTimeout(400)
      await soundControl(page).click()
      await page.waitForTimeout(400)
      const frames = await stopFrames(page)

      // Assert
      expect(
        distancesBelowTitle(frames, 'below'),
        `distance of the row under the controls below the title at ${String(width)}`,
      ).toHaveLength(1)
      expect(
        [...new Set(frames.map((frame) => frame.elements.meter?.height))],
        `height of the meter's room at ${String(width)}`,
      ).toEqual([24])
    }
  })

  test('the page has no axe violation playing, paused, with sound on and with the sound refused', async ({
    page,
  }) => {
    // protects=each state of the loop is readable and named; fails_when=the Sound control, the meter or the poster breaks
    // an axe rule; no_claim=the held state, which the reduced-motion test reads
    // Arrange
    await openSpecimen(page, AUTOPLAY_PAGE)
    const found: string[] = []

    // Act
    found.push(...(await violationsIn(page, 'playing')))
    await page.getByRole('button', { name: 'Pause the loop' }).click()
    found.push(...(await violationsIn(page, 'paused')))
    await page.getByRole('button', { name: 'Play the loop' }).click()
    await soundControl(page).click()
    found.push(...(await violationsIn(page, 'sound on')))
    await page.getByRole('radio', { name: 'With sound' }).click()
    // The key's Blocked sample draws the same poster words, so the live clip is found by its own box
    await expect(
      page.locator('[data-clip-phase]').getByText('Waiting for a press'),
    ).toBeVisible()
    found.push(...(await violationsIn(page, 'sound refused')))

    // Assert
    expect(found).toEqual([])
  })

  test.describe('on a touch screen', () => {
    test.use({ hasTouch: true })

    test('a tap on Sound turns it on, and a tap on Pause stops the loop', async ({
      page,
    }) => {
      // protects=both controls work with a finger; fails_when=a tap does nothing; no_claim=their size, read by touch.spec.ts
      // Arrange
      await openSpecimen(page, AUTOPLAY_PAGE, 390)

      // Act
      await soundControl(page).tap()
      await page.getByRole('button', { name: 'Pause the loop' }).tap()

      // Assert
      await expect(soundControl(page)).toHaveAttribute('aria-pressed', 'true')
      await expect(
        page.getByRole('button', { name: 'Play the loop' }),
      ).toBeVisible()
    })
  })

  test.describe('for a reader who asked for reduced motion', () => {
    test.use({ reducedMotion: 'reduce' })

    test('the loop waits, and the meter stands still at five different heights once sound plays', async ({
      page,
    }) => {
      // protects=nothing moves for a reduced-motion reader and the meter still reads as a level; fails_when=an animation
      // runs, or the bars are one height; no_claim=the held clip's poster, which the first test of the specimen reads
      // Arrange
      await openSpecimen(page, AUTOPLAY_PAGE)
      await page.getByRole('button', { name: 'Play the loop' }).click()
      await soundControl(page).click()

      // Act
      await page.waitForTimeout(400)
      const heights = await page
        .locator('[data-sound-meter] > span')
        .evaluateAll((bars) =>
          bars.map((bar) => bar.getBoundingClientRect().height),
        )
      const animations = await page.evaluate(
        () => document.getAnimations().length,
      )

      // Assert
      expect(heights).toEqual([6, 18, 12, 24, 15])
      expect(animations).toBe(0)
    })
  })
})

test.describe('busy results, Results', () => {
  /** The words of the five rows, as the region shows them. */
  const FIVE_ROWS = [
    'Harbour tour',
    'Lantern workshop',
    'Rope knots class',
    'Night market walk',
    'Tea tasting',
  ]

  /** What the busy specimen's parts are called in a sampler. */
  const BUSY_PARTS = {
    title: 'h1',
    region: 'ul[aria-label="Search results"]',
    attribute: 'ul[aria-label="Search results"] + p',
    spoken: '[data-busy-spoken]',
    keyHeading: '#states-heading',
    status: '[data-busy-status]',
  }

  test('the results region keeps one height, and nothing under it moves, before, during and after a load', async ({
    page,
  }) => {
    // protects=a region that fills later keeps the room it ends with, so the line under it, the strip and the key stay;
    // fails_when=the region is 192px until the fifth row arrives and 198px after (6px under the reader's eyes), or the
    // strip grows by 14px while its lines arrive; no_claim=the rows' wording
    test.setTimeout(120_000)
    // The widths of a phone's stage window, a phone and a laptop
    for (const width of [342, 390, 1280]) {
      // Each way a request can end
      for (const outcome of ['Succeeds', 'Fails']) {
        // Arrange
        await openSpecimen(page, BUSY_PAGE, width)
        await page.getByRole('radio', { name: outcome }).click()
        await startFrames(page, BUSY_PARTS)

        // Act
        await page.getByRole('button', { name: 'Load results' }).click()
        await expect(page.locator('[data-busy-status]')).toContainText(
          outcome === 'Succeeds' ? 'Loaded 5 results.' : 'Loading stopped.',
          { timeout: 8000 },
        )
        await page.waitForTimeout(400)
        const frames = await stopFrames(page)

        // Assert
        const label = `${outcome} at ${String(width)}`
        expect(
          [...new Set(frames.map((frame) => frame.elements.region?.height))],
          `region height, ${label}`,
        ).toEqual([198])
        expect(
          distancesBelowTitle(frames, 'attribute'),
          `distance of the line under the region below the title, ${label}`,
        ).toHaveLength(1)
        expect(
          distancesBelowTitle(frames, 'keyHeading'),
          `distance of the key below the title, ${label}`,
        ).toHaveLength(1)
      }
    }
  })

  test('the frame names itself before the first load: words stand inside the box, and the box is a list named Search results', async ({
    page,
  }) => {
    // protects=an empty box says what it is; fails_when=the region holds no visible words before Load results;
    // no_claim=the words' wording
    // Arrange
    await openSpecimen(page, BUSY_PAGE)

    // Act
    const region = page.getByRole('list', { name: 'Search results' })

    // Assert
    await expect(region).toBeVisible()
    await expect(region).toContainText('Search results appear here')
    await page.getByRole('button', { name: 'Load results' }).click()
    await expect(region).not.toContainText('Search results appear here')
  })

  test('while rows are on their way each row still to come is drawn as a bar, and the finished list shows words in the same places', async ({
    page,
  }) => {
    // protects=a list that loads does not look like a finished one; fails_when=the busy region is the same picture as
    // the finished one, or a skeleton row is read as a row; no_claim=the pulse, which is a movement
    // Arrange
    await openSpecimenOnAHeldClock(page, BUSY_PAGE)
    const region = page.getByRole('list', { name: 'Search results' })

    // Act
    await page.getByRole('button', { name: 'Load results' }).click()
    // The first chunk arrives one tick after the press: one real row, four still to come
    await letRowsArrive(page, 1, 1)
    const skeletonRows = region.locator('[data-skeleton]')
    const bars = await skeletonRows.locator('span').evaluateAll((spans) =>
      spans.map((span) => {
        const box = span.getBoundingClientRect()
        const colour = getComputedStyle(span).backgroundColor
        return { width: box.width, height: box.height, colour }
      }),
    )
    const fifthSlot = await region.locator('li').nth(4).boundingBox()
    // A picture of the busy region, its animations stopped, to compare with the finished one
    const whileBusy = await region.screenshot({ animations: 'disabled' })
    // The clock runs the four chunks that are still to come, and the request ends one tick after the last
    await letRowsArrive(page, 2, 5)
    await page.clock.runFor(ROW_TICK_MS)
    await expect(page.locator('[data-busy-status]')).toHaveText(
      'Loaded 5 results.',
    )
    const whenDone = await region.screenshot({ animations: 'disabled' })

    // Assert
    await expect(skeletonRows).toHaveCount(0)
    expect(bars).toHaveLength(4)
    // Each skeleton bar of the busy list
    for (const bar of bars) {
      expect(bar.height).toBe(12)
      expect(bar.width).toBeGreaterThan(40)
      expect(bar.colour).not.toBe('rgba(0, 0, 0, 0)')
    }
    expect(fifthSlot).not.toBeNull()
    expect(whileBusy.equals(whenDone)).toBe(false)
    await expect(region.locator('li')).toHaveText(FIVE_ROWS)
  })

  test('a row still to come is hidden from assistive technology, so a reader hears only real rows', async ({
    page,
  }) => {
    // protects=the skeleton is a picture; fails_when=a skeleton row is exposed as a list item; no_claim=what a screen
    // reader says, which the page's own strip simulates
    // Arrange
    await openSpecimenOnAHeldClock(page, BUSY_PAGE)

    // Act
    await page.getByRole('button', { name: 'Load results' }).click()
    // A chunk arrives at every tick: two real rows after two ticks, three still to come
    await letRowsArrive(page, 1, 2)

    // Assert
    await expect(
      page.getByRole('listitem').filter({ hasText: /^$/u }),
    ).toHaveCount(0)
    await expect(
      page.locator(
        'ul[aria-label="Search results"] [data-skeleton][aria-hidden="true"]',
      ),
    ).toHaveCount(3)
  })

  test('after a failed request the line says the results are below, and it stands above the list it speaks of', async ({
    page,
  }) => {
    // protects=the words and the place agree; fails_when=the line says "above" while it stands over the list, or says
    // "below" while it stands under it; no_claim=other sentences of the line
    // Arrange
    await openSpecimen(page, BUSY_PAGE)
    await page.getByRole('radio', { name: 'Fails' }).click()

    // Act
    await page.getByRole('button', { name: 'Load results' }).click()
    const status = page.locator('[data-busy-status]')
    await expect(status).toHaveText(
      'Loading stopped. The results below are partial.',
      {
        timeout: 8000,
      },
    )
    const statusBox = await status.boundingBox()
    const regionBox = await page
      .getByRole('list', { name: 'Search results' })
      .boundingBox()

    // Assert
    expect(statusBox).not.toBeNull()
    expect(regionBox).not.toBeNull()
    expect((statusBox?.y ?? 0) + (statusBox?.height ?? 0)).toBeLessThanOrEqual(
      regionBox?.y ?? 0,
    )
  })

  test('the page has no axe violation before a load, part way through and at the end of each of the six ways to mark and end a request', async ({
    page,
  }) => {
    // protects=every marking and ending is readable and named; fails_when=the placeholder, a skeleton row or the
    // failure row breaks an axe rule; no_claim=how a screen reader reads a live region
    test.setTimeout(180_000)
    // Arrange
    // A row that arrives fades in over 200 ms and the next one comes 500 ms later, so a scan that takes longer than 300 ms
    // (Firefox under load takes seconds) reads a row half way, whose text axe composes with the ground it fades from. Under
    // reduced motion each row is there at once, in the colours a reader meets at rest, which is what the rule reads
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openSpecimen(page, BUSY_PAGE)
    const found: string[] = []
    found.push(...(await violationsIn(page, 'before a load')))

    // Act
    for (const marking of [
      'No aria-busy',
      'Cleared when done',
      'Never cleared',
    ]) {
      // Each way a request can end
      for (const outcome of ['Succeeds', 'Fails']) {
        await page.getByRole('radio', { name: marking }).click()
        await page.getByRole('radio', { name: outcome }).click()
        await page.getByRole('button', { name: 'Load results' }).click()
        await expect(
          page.locator(
            'ul[aria-label="Search results"] li:not([data-skeleton])',
          ),
        ).toHaveCount(2)
        found.push(
          ...(await violationsIn(page, `${marking}, ${outcome}, part way`)),
        )
        await expect(page.locator('[data-busy-status]')).toContainText(
          outcome === 'Succeeds' ? 'Loaded 5 results.' : 'Loading stopped.',
          { timeout: 8000 },
        )
        found.push(
          ...(await violationsIn(page, `${marking}, ${outcome}, at the end`)),
        )
      }
    }

    // Assert
    expect(found).toEqual([])
  })

  test('Load results works with Enter from the keyboard and keeps the focus on the button', async ({
    page,
  }) => {
    // protects=the keyboard starts a load and the focus stays on something lit; fails_when=Enter does nothing or the
    // focus falls to the page; no_claim=the focus of the radios, which the shared radio row holds
    // Arrange
    await openSpecimen(page, BUSY_PAGE)
    const load = page.getByRole('button', { name: 'Load results' })
    await load.focus()

    // Act
    await page.keyboard.press('Enter')

    // Assert
    await expect(page.locator('[data-busy-status]')).toContainText(
      'Loading results',
    )
    await expect(load).toBeFocused()
  })

  test.describe('on a touch screen', () => {
    test.use({ hasTouch: true })

    test('a tap on Load results starts a load', async ({ page }) => {
      // protects=the load starts with a finger; fails_when=a tap does nothing; no_claim=the size of the target
      // Arrange
      await openSpecimen(page, BUSY_PAGE, 390)

      // Act
      await page.getByRole('button', { name: 'Load results' }).tap()

      // Assert
      await expect(page.locator('[data-busy-status]')).toContainText(
        'Loading results',
      )
    })
  })

  test.describe('for a reader who asked for reduced motion', () => {
    test.use({ reducedMotion: 'reduce' })

    test('the skeleton rows stand still as bars, the rows arrive at once and no animation runs through a load', async ({
      page,
    }) => {
      // protects=a reduced-motion reader still sees that the list is loading; fails_when=the skeleton pulses or the rows fade
      // under reduce, or the skeleton is missing there; no_claim=the end state's look
      // Arrange
      await openSpecimen(page, BUSY_PAGE)
      await startFrames(page, { region: BUSY_PARTS.region })

      // Act
      await page.getByRole('button', { name: 'Load results' }).click()
      await expect(
        page.locator('ul[aria-label="Search results"] [data-skeleton]'),
      ).toHaveCount(4)
      await expect(page.locator('[data-busy-status]')).toHaveText(
        'Loaded 5 results.',
        { timeout: 8000 },
      )
      const frames = await stopFrames(page)

      // Assert
      expect(Math.max(...frames.map((frame) => frame.animations))).toBe(0)
    })
  })
})
