import { errors } from '@playwright/test'
import type { Page } from '@playwright/test'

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

/** How long a step looks for its control: one that is not there (yet, or any more) is a press that missed. */
const STEP_TIMEOUT_MS = 300

/** How long a page may take to come to rest once the steps are over. */
const REST_TIMEOUT_MS = 15_000

/** The moment between the two looks that find a page at rest: what a step starts can begin a frame or two later. */
const REST_MOMENT_MS = 300

/** What Playwright says of a call whose page went away under it (a page of another document came, as Back out of the site). */
const PAGE_GONE = 'Execution context was destroyed'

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
 * judged all the same: each thing waited for is a rule of its own (`addressViolations`), which names what the page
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
 * Tells whether what a step threw is a press that missed in the race: its control was not there (yet, or any more)
 * within the step's time, or the page it pressed in went away under it. Anything else is an error of the step itself
 * (a selector it cannot read, a script that throws), which no race excuses.
 *
 * @param error - What the step threw.
 * @returns Whether it is a missed press.
 *
 * @example
 * ```ts
 * isMissedPress(new errors.TimeoutError('locator.focus: Timeout 300ms exceeded.')) // => true
 * isMissedPress(new Error('the press broke')) // => false
 * ```
 */
function isMissedPress(error: unknown): boolean {
  return (
    error instanceof errors.TimeoutError ||
    (error instanceof Error && error.message.includes(PAGE_GONE))
  )
}

/**
 * Takes a burst of steps from the Drawer without waiting for the page between them, lets it come to rest, refuses the
 * copies still waiting, and judges the page by its own address. A step whose control is not there is a press that
 * missed, as a reader's would; a step that fails otherwise fails the burst, which names it.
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
    const thrown = await step.perform(page, stateAt(page)).then(
      () => null,
      (error: unknown) => error,
    )
    // A step that failed for another reason than a missed press is reported with the step
    if (thrown !== null && !isMissedPress(thrown)) {
      failed.push(
        `${step.name} (${pauseMs}ms): could not be done: ${String(thrown).split('\n')[0]}`,
      )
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
