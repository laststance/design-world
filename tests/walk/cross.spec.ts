import { expect, test } from '@playwright/test'

import { ACTIONS } from './walk-actions.ts'
import { takeBurst } from './walk-burst.ts'
import type { Step } from './walk-burst.ts'
import { prepareWalkPage } from './walk-page.ts'
import { seededChoices } from './walk-seed.ts'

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

/** The seed of every choice: the same bursts in every run and every engine. */
const SEED = 20_261_201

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
          const { taken, broken } = await takeBurst(page, steps, texts, ACTIONS)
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
