import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { ACTIONS } from './walk-actions.ts'
import {
  addressViolations,
  isAtRest,
  isPageStill,
  observe,
  SCROLL_QUIET_MS,
} from './walk-check.ts'
import type { VariantTexts } from './walk-check.ts'
import { prepareWalkPage, refuseWaitingCopies } from './walk-page.ts'
import { seededChoices } from './walk-seed.ts'
import { entryAtAddress, PAGES, START } from './walk-state.ts'
import type { WalkState } from './walk-state.ts'

/** Whether many bursts are walked; else a sample that CI has the time for. */
const IS_COMPLETE = process.env.WALK_ALL === '1'

/** How many bursts of steps: each starts on the Drawer and presses on without waiting for the page. */
const BURSTS = IS_COMPLETE ? 480 : 8

/** How many bursts one test holds, so that the workers can share them out. */
const BURSTS_PER_TEST = 4

/** How many steps a burst has. */
const STEPS_PER_BURST = 6

/** The pauses between two steps: none, within a frame, a few frames, while a page comes, after it has. */
const PAUSES_MS = [0, 5, 15, 40, 120, 400]

/** How long a step looks for its control: one that is not there (yet, or any more) is a press that missed. */
const STEP_TIMEOUT_MS = 300

/** How long a page may take to come to rest once the steps are over. */
const REST_TIMEOUT_MS = 15_000

/** The moment between the two looks that find a page at rest: what a step starts can begin a frame or two later. */
const REST_MOMENT_MS = 300

/** The seed of every choice: the same bursts in every run and every engine. */
const SEED = 20_261_201

/** One step of a burst: the action, as an index into {@link ACTIONS}, and the pause after it. */
interface Step {
  readonly action: number
  readonly pauseMs: number
}

/** What a burst did and what it left: its steps in words, and the rules the page then breaks. */
interface BurstResult {
  readonly taken: string
  readonly broken: readonly string[]
}

/**
 * Makes the bursts: each step an action and a pause chosen by the seed, whatever the page shows by then.
 *
 * @returns The bursts.
 */
function makeBursts(): Step[][] {
  const next = seededChoices(SEED)
  return Array.from({ length: BURSTS }, () =>
    Array.from({ length: STEPS_PER_BURST }, () => ({
      action: next(ACTIONS.length),
      pauseMs: PAUSES_MS[next(PAUSES_MS.length)] ?? 0,
    })),
  )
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
 * Waits until the page is at rest and nothing on it moves, and a moment more.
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
    .waitForFunction(isPageStill, SCROLL_QUIET_MS, {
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
 * Takes a burst of steps from the Drawer without waiting for the page between them, lets it come to rest, refuses the
 * copies still waiting, and judges the page by its own address.
 *
 * @param page - A page of its own, which has loaded nothing yet: Back past the index leaves the site, as it would for a
 * reader who came from elsewhere.
 * @param steps - The steps.
 * @param texts - Each variant's texts.
 * @returns The steps in words, with their pauses, and the rules the page breaks once it is at rest.
 */
async function takeBurst(
  page: Page,
  steps: readonly Step[],
  texts: ReadonlyMap<string, VariantTexts>,
): Promise<BurstResult> {
  await page.goto(PAGES.index.path)
  await page.locator(`main a[href="${PAGES.drawer.path}"]`).first().click()
  await rest(page)
  page.setDefaultTimeout(STEP_TIMEOUT_MS)
  const taken: string[] = []
  // Each step in turn, the next one after its pause however far the page has come
  for (const { action, pauseMs } of steps) {
    const step = ACTIONS[action]
    if (step === undefined) {
      throw new Error(`No action ${action}.`)
    }
    taken.push(`${step.name} (${pauseMs}ms)`)
    await step.perform(page, stateAt(page)).catch(() => undefined)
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
    broken: addressViolations(await observe(page), texts),
  }
}

const ALL_BURSTS = makeBursts()
const BURST_GROUPS = Array.from(
  { length: Math.ceil(ALL_BURSTS.length / BURSTS_PER_TEST) },
  (_, group) =>
    ALL_BURSTS.slice(group * BURSTS_PER_TEST, (group + 1) * BURSTS_PER_TEST),
)

test.use({ viewport: { width: 1280, height: 720 } })

// Every burst twice: without motion, and with it, where the stage's switches and the router's pages come in view
// transitions that a step pressed meanwhile can take over
for (const { motion, reducedMotion } of [
  { motion: 'without motion', reducedMotion: 'reduce' },
  { motion: 'with motion', reducedMotion: 'no-preference' },
] as const) {
  test.describe(motion, () => {
    test.use({ reducedMotion })

    // One test per group of bursts; a burst that leaves the page wrong is reported with its steps and their pauses
    for (const [group, bursts] of BURST_GROUPS.entries()) {
      test(`steps that cross each other leave the page, its stage, its copy control and its history agreeing with its address (bursts ${group * BURSTS_PER_TEST + 1} to ${group * BURSTS_PER_TEST + bursts.length})`, async ({
        context,
      }) => {
        // Arrange
        test.setTimeout(bursts.length * 60_000)

        // Act
        const found: string[] = []
        // Every burst of the group, each in a page of its own, so that nothing of an earlier burst is left in it
        for (const steps of bursts) {
          const page = await context.newPage()
          const { errors, texts } = await prepareWalkPage(page)
          const { taken, broken } = await takeBurst(page, steps, texts)
          found.push(
            ...broken.map((words) => `${taken} | ${words}`),
            ...errors.map((text) => `${taken} | console: ${text}`),
          )
          await page.close()
        }

        // Assert
        expect(found).toEqual([])
      })
    }
  })
}
