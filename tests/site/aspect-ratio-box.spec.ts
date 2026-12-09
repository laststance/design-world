import { expect, test } from '@playwright/test'
import type { BrowserContext } from '@playwright/test'

/**
 * The rates by which the runs below slow the CPU, as #384 asked of its 200 loads: from the machine as it is to one eight
 * times slower. Each rate is a test of its own, so that the shard reporter deals the four to four jobs.
 */
const CPU_RATES = [1, 2, 4, 8] as const

/** Loads of the page for each rate: 50, so 200 in all. */
const LOADS_PER_RATE = 50

/** Pages that load at once, as in the runs of #384 that read the stale padding. */
const PAGES_AT_ONCE = 6

/**
 * Loads `aspect-ratio-box--states` as its still is recorded (a 1024 px window, the state of its variant file, framed) in a
 * page of its own with the CPU slowed, and reads the padding of the old way's box as the look of the still reads it.
 *
 * @param context - The context the page opens in.
 * @param rate - How many times slower the CPU runs.
 * @returns The computed `padding-top` of `.hack`.
 */
async function readOldWayPadding(
  context: BrowserContext,
  rate: number,
): Promise<string> {
  const page = await context.newPage()
  await page.setViewportSize({ width: 1024, height: 576 })
  const devtools = await context.newCDPSession(page)
  await devtools.send('Emulation.setCPUThrottlingRate', { rate })
  await page.goto('/specimens/aspect-ratio-box--states?state=open&framed=1')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  const padding = await page
    .locator('.hack')
    .evaluate((box) => getComputedStyle(box).paddingTop)
  await page.close()
  return padding
}

// One test for each rate
for (const rate of CPU_RATES) {
  test(
    `the old way's percentage padding reads 88.3125px on each of 50 loads, six at once, with the CPU slowed ${String(rate)} times`,
    { tag: '@chromium' },
    async ({ context }) => {
      // Arrange
      // The 50 loads of one rate took 9 to 14 s on the development machine: two minutes hold a runner several times slower
      test.setTimeout(120_000)
      const reads: string[] = []

      // Act
      await Promise.all(
        Array.from({ length: PAGES_AT_ONCE }, async (_, lane) => {
          // Each lane loads every sixth page of the run, one after another
          for (let load = lane; load < LOADS_PER_RATE; load += PAGES_AT_ONCE) {
            reads.push(await readOldWayPadding(context, rate))
          }
        }),
      )

      // Assert
      expect(reads).toHaveLength(50)
      expect(new Set(reads)).toEqual(new Set(['88.3125px']))
    },
  )
}
