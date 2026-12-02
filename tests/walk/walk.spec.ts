import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { ACTIONS } from './walk-actions.ts'
import { arrival, observe, violations } from './walk-check.ts'
import type { SeenFrame, VariantTexts } from './walk-check.ts'
import { prepareWalkPage, refuseWaitingCopies } from './walk-page.ts'
import { seededChoices } from './walk-seed.ts'
import { answerPending, PAGES, START } from './walk-state.ts'
import type { WalkState } from './walk-state.ts'

/** How many actions a walk of the full enumeration has; every shorter sequence is checked on the way. */
const WALK_LENGTH = 3

/** How many actions a long walk has: too many to take them all, so a seeded choice of them is walked. */
const LONG_WALK_LENGTH = 6

/** Whether every sequence of three is walked, and many longer ones; else a sample that CI has the time for. */
const IS_COMPLETE = process.env.WALK_ALL === '1'

/** How many walks one test holds: few in the sample, so that the workers can share them out. */
const WALKS_PER_TEST = IS_COMPLETE ? 16 : 4

/** How many long walks the complete run takes. */
const LONG_WALKS = 1728

/** The sample: how many walks, and how many actions each, chosen to follow every action with as many others as can be. */
const SAMPLE = { walks: 12, length: 10 }

/** How long an action may take to find its control, before the walk says that it could not be done. */
const ACTION_TIMEOUT_MS = 5000

/** The seed of every choice: the same walks in every run and every engine. */
const SEED = 20261130

/**
 * Lists every sequence of actions a reader can do from a state, each action possible when its turn comes.
 *
 * @param state - Where the walk stands.
 * @param length - How many actions are left.
 * @returns The sequences, as indexes into {@link ACTIONS}.
 */
function sequences(state: WalkState, length: number): number[][] {
  // With no action left the one sequence is the empty one, which the sequences above it are built on
  if (length === 0) {
    return [[]]
  }
  return ACTIONS.flatMap((action, index) =>
    action.isPossible(state)
      ? sequences(action.next(state), length - 1).map((rest) => [
          index,
          ...rest,
        ])
      : [],
  )
}

/**
 * Makes walks step by step, each action one of those possible when its turn comes.
 *
 * @param count - How many walks.
 * @param length - How many actions each.
 * @param choose - Chooses the next action among the possible ones, given the one before it.
 * @returns The walks, as indexes into {@link ACTIONS}.
 */
function makeWalks(
  count: number,
  length: number,
  choose: (possible: readonly number[], before: number) => number,
): number[][] {
  return Array.from({ length: count }, () => {
    let state = START
    let before = -1
    return Array.from({ length }, () => {
      const possible = [...ACTIONS.keys()].filter((index) =>
        ACTIONS[index]?.isPossible(state),
      )
      before = choose(possible, before)
      state = ACTIONS[before]?.next(state) ?? state
      return before
    })
  })
}

/**
 * Makes the sample of the walks: each step takes an action that has followed the one before it least often so far, so
 * that a few walks hold every action and as many pairs of actions as they have steps for.
 *
 * @returns The walks, as indexes into {@link ACTIONS}.
 */
function sampleWalks(): number[][] {
  const next = seededChoices(SEED)
  const timesTaken = new Map<string, number>()
  return makeWalks(SAMPLE.walks, SAMPLE.length, (possible, before) => {
    const timesOf = (index: number): number =>
      timesTaken.get(`${before} ${index}`) ?? 0
    const fewest = Math.min(...possible.map(timesOf))
    const rarest = possible.filter((index) => timesOf(index) === fewest)
    const chosen = rarest[next(rarest.length)] ?? 0
    timesTaken.set(`${before} ${chosen}`, fewest + 1)
    return chosen
  })
}

/**
 * Makes long walks, each action chosen by the seed among those possible when its turn comes.
 *
 * @returns The walks, as indexes into {@link ACTIONS}.
 */
function longWalks(): number[][] {
  const next = seededChoices(SEED + 1)
  return makeWalks(
    LONG_WALKS,
    LONG_WALK_LENGTH,
    (possible) => possible[next(possible.length)] ?? 0,
  )
}

/**
 * Walks one sequence from the start and says where the page stops being what the model says.
 *
 * @param page - The page.
 * @param walk - The actions, as indexes into {@link ACTIONS}.
 * @param texts - Each variant's texts.
 * @returns The first step with a broken rule, in words, or `null` when every step is right.
 */
async function counterexample(
  page: Page,
  walk: readonly number[],
  texts: ReadonlyMap<string, VariantTexts>,
): Promise<string | null> {
  await page.goto('about:blank')
  await page.goto(PAGES.index.path)
  await page.locator(`main a[href="${PAGES.drawer.path}"]`).first().click()
  let state = START
  await arrival(page, state)
  const start = await observe(page)
  const brokenAtStart = violations(start, state, texts, null)
  // A rule broken before any action is the start's own: no action is to blame
  if (brokenAtStart.length > 0) {
    return `(at the start) | ${brokenAtStart.join('; ')}`
  }
  let last: SeenFrame = {
    stay: state.stay,
    address: start.frameAddress,
    document: start.frameDocument,
  }
  const taken: string[] = []
  // Each action in turn: do it, let the page arrive, compare
  for (const index of walk) {
    const action = ACTIONS[index]
    // A walk names only actions the walker has; any other index is a fault of the walk itself
    if (action === undefined) {
      throw new Error(`No action ${index}.`)
    }
    taken.push(action.name)
    const failure = await action.perform(page, state).then(
      () => null,
      (error: unknown) => String(error).split('\n')[0],
    )
    // An action that cannot be done ends the walk there, with the actions that led to it
    if (failure !== null) {
      return `${taken.join(' > ')} | could not be done: ${failure}`
    }
    state = action.next({ ...state, isJustCopied: false })
    await arrival(page, state)
    const seen = await observe(page)
    const broken = violations(seen, state, texts, last)
    // The first rule broken ends the walk, so that the actions reported are the shortest way to it
    if (broken.length > 0) {
      return `${taken.join(' > ')} | ${broken.join('; ')}`
    }
    last = {
      stay: state.stay,
      address: seen.frameAddress,
      document: seen.frameDocument,
    }
  }
  // Every copy that still waits is refused now, whatever the reader has done since: also one that a later copy has
  // replaced, whose answer is an answer to nothing
  if ((await refuseWaitingCopies(page)) > 0) {
    state = answerPending({ ...state, isJustCopied: false })
    await arrival(page, state)
    const broken = violations(await observe(page), state, texts, last)
    // A rule broken only by the late refusals is told as one more step of the walk
    if (broken.length > 0) {
      return `${taken.join(' > ')} > (the answer comes: refused) | ${broken.join('; ')}`
    }
  }
  return null
}

const WALKS = IS_COMPLETE
  ? [...sequences(START, WALK_LENGTH), ...longWalks()]
  : sampleWalks()
const GROUPS = Array.from(
  { length: Math.ceil(WALKS.length / WALKS_PER_TEST) },
  (_, group) =>
    WALKS.slice(group * WALKS_PER_TEST, (group + 1) * WALKS_PER_TEST),
)

test.use({ viewport: { width: 1280, height: 720 } })

test('the walks take every action a reader has', () => {
  // Arrange
  const taken = new Set(WALKS.flat())

  // Act
  const neverTaken = ACTIONS.filter((_, index) => !taken.has(index))

  // Assert
  expect(neverTaken.map(({ name }) => name)).toEqual([])
})

// Every walk twice: for a reader who asked for reduced motion, and for one who welcomes motion, where the stage's
// switches and the router's pages come a moment after the press, in view transitions that can cross each other
for (const { motion, reducedMotion } of [
  { motion: 'without motion', reducedMotion: 'reduce' },
  { motion: 'with motion', reducedMotion: 'no-preference' },
] as const) {
  test.describe(motion, () => {
    test.use({ reducedMotion })

    // One test per group of walks; a walk that finds the page wrong is reported with its actions, the shortest way there
    for (const [group, walks] of GROUPS.entries()) {
      test(`whatever a reader does, the address, the stage, the copy control, focus and history agree (walks ${group * WALKS_PER_TEST + 1} to ${group * WALKS_PER_TEST + walks.length})`, async ({
        page,
      }) => {
        // Arrange
        test.setTimeout(walks.length * 60_000)
        page.setDefaultTimeout(ACTION_TIMEOUT_MS)
        const { errors, texts } = await prepareWalkPage(page)

        // Act
        const found: string[] = []
        // Every walk of the group, each from the start
        for (const walk of walks) {
          const words = await counterexample(page, walk, texts)
          found.push(...(words === null ? [] : [words]))
          found.push(...errors.splice(0).map((text) => `console: ${text}`))
        }

        // Assert
        expect(found).toEqual([])
      })
    }
  })
}
