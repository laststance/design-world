import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { ACTIONS } from './walk-actions.ts'
import { arrival, observe, violations } from './walk-check.ts'
import type { SeenFrame } from './walk-check.ts'
import { answerPending, PAGES, START } from './walk-state.ts'
import type { WalkState } from './walk-state.ts'

/** How many actions a walk of the full enumeration has; every shorter sequence is checked on the way. */
const WALK_LENGTH = 3

/** How many actions a long walk has: too many to take them all, so a seeded choice of them is walked. */
const LONG_WALK_LENGTH = 6

/** How many walks one test holds. */
const WALKS_PER_TEST = 16

/** How many short and long walks an engine takes: all of them and many (`WALK_ALL=1`), or a seeded sample for CI. */
const COUNTS =
  process.env.WALK_ALL === '1'
    ? { short: Infinity, long: 1728 }
    : { short: 24, long: 8 }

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
 * Makes a generator of whole numbers below a limit, the same numbers for the same seed.
 *
 * @param seed - Where it starts.
 * @returns A function that gives the next number below a limit.
 */
function choices(seed: number): (limit: number) => number {
  let state = seed
  return (limit) => {
    state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296
    // The low bits of such a generator repeat soon, so the high ones choose
    return Math.floor(state / 65_536) % limit
  }
}

/**
 * Takes a seeded sample of the walks.
 *
 * @param walks - All walks.
 * @param size - How many to take; all of them when there are no more.
 * @returns The sample.
 */
function sample(walks: readonly number[][], size: number): number[][] {
  const left = [...walks]
  const next = choices(SEED)
  return size >= walks.length
    ? left
    : Array.from(
        { length: size },
        () => left.splice(next(left.length), 1)[0] ?? [],
      )
}

/**
 * Makes long walks, each action chosen among those possible when its turn comes.
 *
 * @param count - How many.
 * @returns The walks, as indexes into {@link ACTIONS}.
 */
function longWalks(count: number): number[][] {
  const next = choices(SEED + 1)
  return Array.from({ length: count }, () => {
    let state = START
    return Array.from({ length: LONG_WALK_LENGTH }, () => {
      const possible = [...ACTIONS.keys()].filter((index) =>
        ACTIONS[index]?.isPossible(state),
      )
      const chosen = possible[next(possible.length)] ?? 0
      state = ACTIONS[chosen]?.next(state) ?? state
      return chosen
    })
  })
}

/**
 * Reads each variant's Prompt from the variant's own file, as the site serves it.
 *
 * @param page - The page, whose site is asked.
 * @returns The Prompts by the variants' ids.
 */
async function readPrompts(page: Page): Promise<Map<string, string>> {
  const prompts = new Map<string, string>()
  // Every variant of the pages a walk can be on
  for (const { id } of Object.values(PAGES).flatMap(
    ({ variants }) => variants,
  )) {
    const file: unknown = await (
      await page.request.get(`/api/variant/${id}.json`)
    ).json()
    if (typeof file === 'object' && file !== null && 'prompt' in file) {
      prompts.set(id, String(file.prompt))
    }
  }
  return prompts
}

/**
 * Walks one sequence from the start and says where the page stops being what the model says.
 *
 * @param page - The page.
 * @param walk - The actions, as indexes into {@link ACTIONS}.
 * @param prompts - Each variant's Prompt.
 * @returns The first step with a broken rule, in words, or `null` when every step is right.
 */
async function counterexample(
  page: Page,
  walk: readonly number[],
  prompts: ReadonlyMap<string, string>,
): Promise<string | null> {
  await page.goto('about:blank')
  await page.goto(PAGES.index.path)
  await page.locator(`main a[href="${PAGES.drawer.path}"]`).first().click()
  let state = START
  await arrival(page, state)
  const start = await observe(page)
  let last: SeenFrame = { stay: state.stay, address: start.frameAddress }
  const taken: string[] = []
  // Each action in turn: do it, let the page arrive, compare
  for (const index of walk) {
    const action = ACTIONS[index]
    if (action === undefined) {
      throw new Error(`No action ${index}.`)
    }
    taken.push(action.name)
    await action.perform(page, state)
    state = action.next(state)
    await arrival(page, state)
    const seen = await observe(page)
    const broken = violations(seen, state, prompts, last)
    if (broken.length > 0) {
      return `${taken.join(' > ')} | ${broken.join('; ')}`
    }
    last = { stay: state.stay, address: seen.frameAddress }
  }
  // The copy that still waits is refused now, whatever the reader has done since
  if (state.pending !== null) {
    await page.evaluate(() => {
      const refuse: unknown = Reflect.get(window, 'walkRefuse')
      if (typeof refuse === 'function') {
        refuse()
      }
    })
    state = answerPending(state)
    await arrival(page, state)
    const broken = violations(await observe(page), state, prompts, last)
    if (broken.length > 0) {
      return `${taken.join(' > ')} > (the answer comes: refused) | ${broken.join('; ')}`
    }
  }
  return null
}

const WALKS = [
  ...sample(sequences(START, WALK_LENGTH), COUNTS.short),
  ...longWalks(COUNTS.long),
]
const GROUPS = Array.from(
  { length: Math.ceil(WALKS.length / WALKS_PER_TEST) },
  (_, group) =>
    WALKS.slice(group * WALKS_PER_TEST, (group + 1) * WALKS_PER_TEST),
)

test.use({ reducedMotion: 'reduce', viewport: { width: 1280, height: 720 } })

// One test per group of walks; a walk that finds the page wrong is reported with its actions, the shortest way there
for (const [group, walks] of GROUPS.entries()) {
  test(`whatever a reader does, the address, the stage, the copy control, focus and history agree (walks ${group * WALKS_PER_TEST + 1} to ${group * WALKS_PER_TEST + walks.length})`, async ({
    page,
  }) => {
    // Arrange
    test.setTimeout(walks.length * 60_000)
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error') {
        errors.push(message.text())
      }
    })
    await page.addInitScript(() => {
      const waiting: (() => void)[] = []
      Reflect.set(window, 'walkRefuse', () => {
        for (const refuse of waiting.splice(0)) {
          refuse()
        }
      })
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (text: string): Promise<void> => {
            const answer: unknown = Reflect.get(window, 'walkClipboardAnswer')
            if (answer === 'accept') {
              Reflect.set(window, 'walkClipboardText', text)
              return undefined
            }
            return new Promise((_, reject) => {
              const refuse = (): void => {
                reject(new DOMException('refused', 'NotAllowedError'))
              }
              if (answer === 'wait') {
                waiting.push(refuse)
              } else {
                refuse()
              }
            })
          },
        },
      })
    })
    const prompts = await readPrompts(page)

    // Act
    const found: string[] = []
    // Every walk of the group, each from the start
    for (const walk of walks) {
      const words = await counterexample(page, walk, prompts)
      found.push(...(words === null ? [] : [words]))
      found.push(...errors.splice(0).map((text) => `console: ${text}`))
    }

    // Assert
    expect(found).toEqual([])
  })
}
