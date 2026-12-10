import { expect } from '@playwright/test'
import type { Frame, Locator, Page } from '@playwright/test'
import axe from 'axe-core'
import type { AxeResults } from 'axe-core'
import { z } from 'zod'

/** The longest that a scan waits for the animations of a page to end before it reads the colours as they stand. */
const ANIMATION_END_MS = 1_500

/** The time that a page whose clock is held is given to start the transitions of its last change, waited here (not by the page's timers). */
const HELD_CLOCK_SETTLE_MS = 100

/**
 * How long a page whose clock is held waits between two turns of that clock while axe runs: each turn lets the 1 ms
 * timers that axe sets run, and costs the page's own timers 1 ms of the time they wait.
 */
const HELD_CLOCK_TURN_EVERY_MS = 20

/** The id of the element that the page's own script writes axe's answer into. */
const ANSWER_ID = 'design-world-axe-answer'

/**
 * How long axe has to answer. Its own longest wait is the 60 s it gives a frame that took the job (`frameWaitTime`),
 * so the wait here ends only after that one, and the test's own timeout still comes first.
 */
const ANSWER_TIMEOUT_MS = 90_000

/**
 * The reflected ARIA properties that hold elements (`ariaLabelledByElements` for `aria-labelledby`, and so on): the ones
 * axe reads, beside the attribute, for every element that has the attribute.
 */
const ELEMENT_REFLECTION_PROPERTIES = [
  'ariaActiveDescendantElement',
  'ariaControlsElements',
  'ariaDescribedByElements',
  'ariaDetailsElements',
  'ariaErrorMessageElements',
  'ariaFlowToElements',
  'ariaLabelledByElements',
  'ariaOwnsElements',
] as const

/**
 * The script that makes {@link ELEMENT_REFLECTION_PROPERTIES} read as `null` in the page's own world, so that axe falls
 * back to the attributes, which it reads the same way in a browser that has no such properties. It runs in every frame
 * before axe does.
 */
const HIDE_ELEMENT_REFLECTION_SCRIPT = `for (const property of ${JSON.stringify(ELEMENT_REFLECTION_PROPERTIES)}) {
  Object.defineProperty(Element.prototype, property, { configurable: true, get: () => null })
}`

/**
 * The script that starts the run, as the page's own script: it asks axe for the whole document, frames included, and
 * writes the answer as JSON into a `<script type="application/json">` element of the head, which the test then reads
 * with a locator. A rejected run is written as `{ error }`.
 */
const START_SCRIPT = `(() => {
  document.getElementById('${ANSWER_ID}')?.remove()
  const write = (answer) => {
    const element = document.createElement('script')
    element.type = 'application/json'
    element.id = '${ANSWER_ID}'
    element.textContent = JSON.stringify(answer)
    document.head.append(element)
  }
  window.axe.run(document).then(
    (results) => write({ results }),
    (error) => write({ error: String(error) }),
  )
})()`

/** What the page's script writes: axe's results, or the reason the run was rejected. */
const ANSWER = z.union([
  z.object({ error: z.string() }),
  z.object({
    results: z.custom<AxeResults>(
      (value) =>
        typeof value === 'object' &&
        value !== null &&
        'violations' in value &&
        'incomplete' in value,
    ),
  }),
])

/**
 * Runs axe-core on the whole page, frames included, and gives its results. The rules are axe's defaults: none is
 * disabled and no part of the document is left out. axe runs as the page's own script, in every frame of the page's
 * origin, and the answer comes back through the DOM. It is put in once the page stands still ({@link stillFramesOf}):
 * every frame, the ones that come while the read waits too, has loaded the document it keeps.
 *
 * It exists because Firefox's Playwright build (1.65.x, Firefox 159) crashes the content process (SIGSEGV, "Page
 * crashed") when one element's `ariaLabelledByElements`, or another reflected ARIA property that holds elements, is read
 * from two JS worlds: Mozilla bug 2090055, fixed in Firefox 163 and in Playwright's Firefox build from r1575 (Playwright
 * issue 43967 and pull request 43982). axe 4.14 reads these properties in the page's world (`node[prop]`), and
 * Playwright's own world reads them too once a test resolves a locator, so `AxeBuilder` crashed the pages that have a
 * dialog named by `aria-labelledby` (6 of 6 runs on `/specimens/drawer--overlay` of the production site). Measured
 * 2026-12-05 on `/specimens/drawer--overlay`, Playwright 1.65.1 Firefox: a read of `ariaLabelledByElements` after one locator call
 * crashed 0 of 6 at once, 2 of 6 after 300 ms, 4 of 6 after 1 s and 6 of 6 after 3 s (the earlier it runs, the less
 * often it crashes, which is why axe run as an early page script looked safe: 0 of 6 once, 5 of 6 on a rerun); with no
 * locator call at all it crashed 0 of 6; axe's `aria-dialog-name` rule alone crashed 4 of 4, and all 105 rules after 2 s
 * crashed 6 of 6, against 0 of 8 here (`/specimens/modal--confirm` too: 0 of 8). Playwright 1.66's Firefox (r1584) crashed
 * 0 of 6 in each of the three flows that crashed 3 of 6, 6 of 6 and 6 of 6 on 1.65.1.
 *
 * So the properties read as `null` in the page's world for the run: axe then takes the references from the attributes,
 * as it does in a browser that lacks the properties, and the world that Gecko trips over is never read. The results
 * are the same for this site, which never reads or sets such a property (`axe-results.spec.ts` scans the build for
 * them); a reference set only from script would not be seen, so a page that sets one would show more violations, not
 * fewer. Every browser takes the same path. Drop {@link HIDE_ELEMENT_REFLECTION_SCRIPT} when Playwright moves to a
 * Firefox with the fix.
 *
 * Only frames of the page's own origin are reached (the answer travels between frames by `postMessage`, which axe
 * limits to `<same_origin>`; `AxeBuilder` reached other origins by a partial run in each frame). The site loads no
 * frame of another origin, and a frame that axe cannot reach fails the run (its `frame-tested` result is incomplete)
 * instead of passing as clean.
 *
 * Called by the accessibility tests of the site, for each page they cover.
 *
 * @param page - The page to check, in the state to check: arrived, and with the open menus and panels it shows.
 * @param options - `isClockHeld`: the test holds the page's clock (`page.clock.pauseAt`), so that a state that the
 *   page's own timers would leave (an autosave note that is "Saving." for 900 ms) is read as it stands: the waits
 *   are made here, and the clock is turned a millisecond at a time while axe runs, so that axe's timers run and the
 *   page's do not, to within a millisecond for each 20 ms that the scan takes.
 * @returns axe's results for the page.
 * @throws When axe rejects the run, when a frame cannot be reached by it, or when no answer comes in time.
 *
 * @example
 * ```ts
 * const results = await axeResultsOf(page)
 * expect(results.violations).toEqual([])
 * ```
 */
export async function axeResultsOf(
  page: Page,
  options: { readonly isClockHeld?: boolean } = {},
): Promise<AxeResults> {
  const isClockHeld = options.isClockHeld === true
  const frames = await stillFramesOf(page, isClockHeld)
  // Each frame needs axe of its own, which answers the top frame's questions about it
  await Promise.all(
    frames.map(async (frame) =>
      frame.addScriptTag({
        content: `${HIDE_ELEMENT_REFLECTION_SCRIPT}\n${axe.source}`,
      }),
    ),
  )
  await page.mainFrame().addScriptTag({ content: START_SCRIPT })
  const answerElement = page.locator(`script#${ANSWER_ID}`)
  // A held clock stops the timers that axe sets, so the test turns it a millisecond at a time until axe has answered
  if (isClockHeld) {
    await turnTheClockUntilAttached(page, answerElement)
  } else {
    await expect(answerElement).toBeAttached({ timeout: ANSWER_TIMEOUT_MS })
  }
  const answer = ANSWER.parse(
    JSON.parse((await answerElement.textContent()) ?? ''),
  )
  // A rejected run has no results to give
  if ('error' in answer) {
    throw new Error(`axe rejected the run: ${answer.error}`)
  }
  const unreached = answer.results.incomplete
    .filter(({ id }) => id === 'frame-tested')
    .flatMap(({ nodes }) => nodes.map(({ target }) => target.join(' >> ')))
  // A frame that axe could not ask would pass as clean: it fails the run
  if (unreached.length > 0) {
    throw new Error(`axe could not reach the frames ${unreached.join(', ')}`)
  }
  return answer.results
}

/**
 * Runs in the page (`frame.evaluate`), so it uses nothing outside itself: waits until every animation of the document that
 * ends by itself has ended.
 *
 * @param limitMs - How long to wait at most, on the page's timers; `null` where they are held, which waits for the
 *   animations alone (they end on the document's own timeline, which a held clock does not stop).
 */
async function endTheFiniteAnimations(limitMs: number | null): Promise<void> {
  // A page whose timers run is given a moment first, so that a transition that the last change has to start (a popup's,
  // from its starting style) is running when the animations are asked for (a timer, since a frame that is not drawn
  // runs no animation frame)
  if (limitMs !== null) {
    await new Promise((resolve) => {
      setTimeout(resolve, 100)
    })
  }
  const ends = Promise.allSettled(
    document
      .getAnimations()
      .filter(
        (animation) =>
          // The clock's own: an animation that follows a scroll ends when the reader scrolls, not by itself
          animation.timeline === document.timeline &&
          animation.effect?.getComputedTiming().endTime !== Infinity,
      )
      .map(async (animation) => animation.finished),
  )
  // The limit is a timer, which a held clock would never fire
  if (limitMs === null) {
    await ends
  } else {
    await Promise.race([
      ends,
      new Promise((resolve) => {
        setTimeout(resolve, limitMs)
      }),
    ])
  }
}

/**
 * Waits until the page stands still for axe, and gives its frames: each has loaded its document, the animations of
 * every frame have ended, and no frame came or took another address while the read waited.
 *
 * A frame can come after the page is whole: an entry's stage makes its frame once its view has been measured (#564),
 * and in the WebKit, iPhone and iPad jobs of 2026-12-10 that frame came after the read had first listed the frames on 80
 * of 185 pages that have one (4 of 116 on 2026-12-09; #712). Such a frame first holds the empty document that every
 * frame begins with, and the stage asks it where it is at once ({@link watchFrameAddress}), which gives that document a
 * script of its own. axe put into it went with it when the frame's address replaced it: "Execution context was
 * destroyed" on the 5 of those 80 pages where that came during the put, and a frame read empty and passed as clean
 * where it came later (`axe-results.spec.ts` shows it in every engine). So each frame that comes, or takes another
 * address, while the read waits is waited for in a round of its own, and the rounds end when one finds every frame at
 * the address whose load it waited for: on the frames' own loads, not on a time. A new document at the same address
 * counts as the one waited for.
 *
 * @param page - The page.
 * @param isClockHeld - Whether the test holds the page's clock ({@link waitForTheAnimationsToEnd}).
 * @returns Every frame of the page, the top one first, each at the address whose load the read waited for.
 */
async function stillFramesOf(
  page: Page,
  isClockHeld: boolean,
): Promise<Frame[]> {
  // The address of the document whose load the read waited for, by frame
  const loadedAddresses = new Map<Frame, string>()
  let frames = page.frames()
  let unsettled = frames
  // Each round waits for the frames that are new to the read or hold another document than the one it waited for
  while (unsettled.length > 0) {
    await Promise.all(
      unsettled.map(async (frame) => {
        // A frame that still loads would lose the script when its document arrives
        await frame.waitForLoadState('load')
        loadedAddresses.set(frame, frame.url())
      }),
    )
    // Every frame's, since a frame that comes can start some in the others (the stage fades its still once its frame is ready)
    await waitForTheAnimationsToEnd(page, frames, isClockHeld)
    frames = page.frames()
    unsettled = frames.filter(
      (frame) => loadedAddresses.get(frame) !== frame.url(),
    )
  }
  return frames
}

/**
 * Waits until every animation of some frames that ends by itself has ended, for as long as {@link ANIMATION_END_MS} at
 * the most, so that axe reads the colours as they are drawn and not half way through a transition (a list's highlighted
 * item, fading from white to black, read as 1.19 to 1).
 *
 * @param page - The page.
 * @param frames - The frames of the page to wait for.
 * @param isClockHeld - Whether the test holds the page's clock: the moment and the limit are then waited here, on the
 *   machine's own clock, since the page's timers would never fire.
 */
async function waitForTheAnimationsToEnd(
  page: Page,
  frames: readonly Frame[],
  isClockHeld: boolean,
): Promise<void> {
  // A colour that is half way through a transition is no state of the page, and axe would judge it as one
  if (isClockHeld) {
    await page.waitForTimeout(HELD_CLOCK_SETTLE_MS)
    await Promise.race([
      Promise.all(
        frames.map(async (frame) =>
          frame.evaluate(endTheFiniteAnimations, null),
        ),
      ),
      page.waitForTimeout(ANIMATION_END_MS),
    ])
    return
  }
  await Promise.all(
    frames.map(async (frame) =>
      frame.evaluate(endTheFiniteAnimations, ANIMATION_END_MS),
    ),
  )
}

/**
 * Turns a held clock a millisecond at a time until the element is attached, so that axe's own timers (a millisecond
 * each) run while the page's timers stand where the test holds them: the clock moves 1 ms in each
 * {@link HELD_CLOCK_TURN_EVERY_MS} of the machine's time, and axe needs a few turns.
 *
 * @param page - The page, whose clock is held.
 * @param element - The element that axe's answer arrives in.
 * @throws When the element is not attached within {@link ANSWER_TIMEOUT_MS}.
 */
async function turnTheClockUntilAttached(
  page: Page,
  element: Locator,
): Promise<void> {
  const deadline = Date.now() + ANSWER_TIMEOUT_MS
  // Each turn lets the timers that axe set run; the answer is there once axe has finished
  while ((await element.count()) === 0) {
    // A run that never answers would turn the clock for ever
    if (Date.now() > deadline) {
      throw new Error('axe gave no answer on the held clock')
    }
    await page.clock.runFor(1)
    await page.waitForTimeout(HELD_CLOCK_TURN_EVERY_MS)
  }
}
