import { stripVTControlCharacters } from 'node:util'

import { errors } from '@playwright/test'
import type { Page } from '@playwright/test'

import { KeyNotTaken } from './walk-actions.ts'
import type { WalkAction } from './walk-actions.ts'
import {
  addressViolations,
  isAtRest,
  isPageStill,
  observe,
  SETTLED_MS,
} from './walk-check.ts'
import type { VariantTexts } from './walk-check.ts'
import { refuseWaitingCopies } from './walk-page.ts'
import { entryAtAddress, PAGES, START } from './walk-state.ts'
import type { WalkState } from './walk-state.ts'

/** How long a step looks for its control: one that is not there (yet, or any more) within it is a press that missed. */
const STEP_TIMEOUT_MS = 300

/** How long a page may take to come to rest once the steps are over. */
const REST_TIMEOUT_MS = 15_000

/** The moment between the two looks that find a page at rest: what a step starts can begin a frame or two later. */
const REST_MOMENT_MS = 300

/** What Playwright says of a call whose page went away under it (a page of another document came, as Back out of the site). */
const PAGE_GONE = 'Execution context was destroyed'

/**
 * A line of Playwright's call log that says what kept a target it had found from taking a step: it was not visible
 * (hidden, or of no size), not stable, not enabled, outside the window, inert, taken out of the page, or something else
 * lay over it and took the pointer (`<div class="…"></div> intercepts pointer events`).
 */
const HINDRANCE =
  /^(?:element (?:is not \S+|is outside of the viewport|is inert|was detached from the DOM)|.+ intercepts pointer events)/u

/**
 * The hindrances of a press that missed in the race: a target that is gone (not visible: hidden, or of no size; or
 * taken out of the page), or one that a scroll or an animation still carries (not stable), which Playwright does not
 * press, where a reader's press would land wherever the pointer is. A keyboard press whose control was gone as it gave
 * it the focus, or by the time its key came, says so in the same words ({@link KeyNotTaken}).
 */
const MISSED_TARGET =
  /^element (?:is not visible|was detached from the DOM|is not stable)/u

/**
 * What begins a line of Playwright's call log, once the colours a terminal would get are taken out: its indentation,
 * and a dash or the count of lines it stands for.
 */
const LOG_LINE_START = /^\s*(?:- |\d+ × )/u

/** One step of a burst: the action, as an index into the burst's actions, and the pause after it. */
export interface Step {
  readonly action: number
  readonly pauseMs: number
}

/** What a burst did and what it left: its steps in words, and the rules the page then breaks. */
interface BurstResult {
  readonly taken: string
  readonly broken: readonly string[]
}

/**
 * Gives where a walk stands as far as an action needs it, read from the address alone: the actions that differ by page
 * ("the other entry") press what the page of that address has.
 *
 * @param page - The page.
 * @returns The state, at the start's when the address is none of the walk's pages.
 */
function stateAt(page: Page): WalkState {
  const { pathname, search, hash } = new URL(page.url())
  const entry = entryAtAddress(`${pathname}${search}${hash}`)
  return entry === null ? START : { ...START, entries: [entry], at: 0 }
}

/**
 * Waits until the page is at rest and has stayed still for as long as the walker asks of any page ({@link SETTLED_MS},
 * the same wait as before it says what still moves), and a moment more. A page that does not get there in time is
 * judged all the same: each thing waited for is a rule of its own ({@link addressViolations}), which names what the page
 * never reached.
 *
 * @param page - The page.
 */
async function settle(page: Page): Promise<void> {
  await page
    .waitForFunction(isAtRest, undefined, {
      timeout: REST_TIMEOUT_MS,
      polling: 50,
    })
    .catch(() => undefined)
  await page
    .waitForFunction(isPageStill, SETTLED_MS, {
      timeout: REST_TIMEOUT_MS,
      polling: 50,
    })
    .catch(() => undefined)
  await page.waitForTimeout(REST_MOMENT_MS)
}

/**
 * Waits until the page has come to rest: found so twice, a moment apart, since a step pressed just before can start a
 * move only a frame later (a switch shows its variant once the browser has taken its picture of the stage).
 *
 * @param page - The page.
 */
async function rest(page: Page): Promise<void> {
  await settle(page)
  await settle(page)
}

/**
 * Says why a step could not be done, unless what it threw is a press that missed in the race: its time ran out before
 * Playwright found anything in its target's way (no element yet, or one it had not yet looked at, as a browser that
 * draws slowly keeps it waiting, or a press already made that waits for a page on its way), its target was gone at
 * Playwright's last look (hidden, of no size, or taken out of the page) or still on its way (a scroll or an animation
 * carried it), a keyboard press found its control gone as it gave it the focus or as its key came (hidden, or taken out
 * of the page), or the page it pressed in went away under it. A target that was there and still could not take the
 * press is no race (something else lay over it and took the pointer; it was not enabled, inert, or out of the window;
 * its keyboard press did not reach it: it did not take the focus, which would have left the key to whatever had it, or
 * another element took the focus, and the key, from it), nor is any other error of the step (a selector it cannot read,
 * a script that throws).
 *
 * {@link takeBurst} asks it of every step that throws; the walker's own tests (`rules.spec.ts`) ask it of call logs.
 *
 * @param error - What the step threw.
 * @returns `null` for a missed press; otherwise what Playwright last found in the target's way, in its own words (for
 * a target something lay over, what that was), what kept a keyboard press from its control ({@link KeyNotTaken}), or
 * the first line of the error.
 *
 * @example
 * ```ts
 * whyNotDone(new errors.TimeoutError("Timeout 300ms exceeded.\nCall log:\n  - waiting for locator('a')")) // => null
 * whyNotDone(new errors.TimeoutError('Timeout 300ms exceeded.\nCall log:\n  - waiting for scheduled navigations to finish'))
 * // => null
 * whyNotDone(new errors.TimeoutError('Timeout 300ms exceeded.\nCall log:\n  - <i></i> intercepts pointer events'))
 * // => '<i></i> intercepts pointer events'
 * whyNotDone(new KeyNotTaken('element is not visible')) // => null
 * whyNotDone(new KeyNotTaken('element is not enabled')) // => 'element is not enabled'
 * whyNotDone(new Error('the press broke')) // => 'Error: the press broke'
 * ```
 */
export function whyNotDone(error: unknown): string | null {
  // The page went away under the press: a page of another document came, as Back out of the site
  if (error instanceof Error && error.message.includes(PAGE_GONE)) {
    return null
  }
  // A keyboard press whose key did not reach its control: one that was gone missed, any other refused the press
  if (error instanceof KeyNotTaken) {
    return MISSED_TARGET.test(error.hindrance) ? null : error.hindrance
  }
  const firstLine = String(error).split('\n')[0] ?? ''
  // Only a press that ran out of time can have missed its target
  if (!(error instanceof errors.TimeoutError)) {
    return firstLine
  }
  const hindrance = error.message
    .split('\n')
    // Playwright may dim the lines of its call log for a terminal
    .map((line) => stripVTControlCharacters(line).replace(LOG_LINE_START, ''))
    .findLast((line) => HINDRANCE.test(line))
  // Nothing found in the target's way before the time ran out, or a target gone or still moving at the last look: the
  // press missed
  const isMissed = hindrance === undefined || MISSED_TARGET.test(hindrance)
  // A press that missed lost a race against the page, as a reader's can, and is no failure of the step
  if (isMissed) {
    return null
  }
  return hindrance
}

/**
 * Takes a burst of steps from the Drawer without waiting for the page between them, lets it come to rest, refuses the
 * copies still waiting, and judges the page by its own address. A step whose control is not there (none, hidden, of no
 * size, taken out of the page), still on its way, or not yet looked at when its time runs out is a press that missed,
 * as a reader's would; a step that fails otherwise fails the burst, which names it and what kept it from being done
 * ({@link whyNotDone}): something that lay over its control, a control that was not enabled, inert, or out of the
 * window, or one that its keyboard press did not reach (it did not take the focus, or another element took the focus,
 * and the key, from it).
 *
 * The walk of steps that cross each other (`cross.spec.ts`) calls it for each burst, with every action of a reader,
 * and the walker's own tests (`rules.spec.ts`) with actions of their own.
 *
 * @param page - A page of its own, which has loaded nothing yet: Back past the index leaves the site, as it would for a
 * reader who came from elsewhere.
 * @param steps - The steps.
 * @param texts - Each variant's texts.
 * @param actions - The actions the steps take, by their index.
 * @returns The steps in words, with their pauses, and the rules the page breaks once it is at rest, after the steps
 * that could not be done.
 * @throws When a step names no action.
 *
 * @example
 * ```ts
 * const { taken, broken } = await takeBurst(page, [{ action: 1, pauseMs: 0 }], texts, ACTIONS)
 * // taken === 'tab Push (0ms)', broken: [] when the page agrees with its address
 * ```
 */
export async function takeBurst(
  page: Page,
  steps: readonly Step[],
  texts: ReadonlyMap<string, VariantTexts>,
  actions: readonly WalkAction[],
): Promise<BurstResult> {
  await page.goto(PAGES.index.path)
  await page.locator(`main a[href="${PAGES.drawer.path}"]`).first().click()
  await rest(page)
  page.setDefaultTimeout(STEP_TIMEOUT_MS)
  const taken: string[] = []
  const failed: string[] = []
  // Each step in turn, the next one after its pause however far the page has come
  for (const { action, pauseMs } of steps) {
    const step = actions[action]
    // A step names one of the actions the burst was given
    if (step === undefined) {
      throw new Error(`No action ${action}.`)
    }
    taken.push(`${step.name} (${pauseMs}ms)`)
    const why = await step.perform(page, stateAt(page)).then(
      () => null,
      (error: unknown) => whyNotDone(error),
    )
    // A step that failed for another reason than a missed press is reported with the step
    if (why !== null) {
      failed.push(`${step.name} (${pauseMs}ms): could not be done: ${why}`)
    }
    await page.waitForTimeout(pauseMs)
  }
  page.setDefaultTimeout(REST_TIMEOUT_MS)
  await rest(page)
  // A copy that still waits is refused now: its answer must not break what the page agrees on either
  if ((await refuseWaitingCopies(page)) > 0) {
    await rest(page)
  }
  return {
    taken: taken.join(' > '),
    broken: [...failed, ...addressViolations(await observe(page), texts)],
  }
}
