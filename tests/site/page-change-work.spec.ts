import { expect, test } from '@playwright/test'
import type { CDPSession } from '@playwright/test'

import { waitForArrivalToEnd } from './arrival-settled.ts'

/**
 * The most work a change of page may give the page's main thread, from the press on a link until the next page has
 * arrived, in units of one parse of the page's own markup on the same machine. The change's work is the time the thread
 * spent on the processor (`ThreadTime` of Chromium's performance metrics), which no other job of a shared runner adds
 * to, and a slower runner draws fewer frames of the arrival in its second, which takes work away and never adds it. The
 * unit is the shortest of seven parses timed inside one task of the page, where no frame falls and the shortest is the
 * one no other job broke into. Neither can push the measure over the budget by the runner's own noise.
 *
 * Measured on 2026-12-11 on the development laptop under a load average of 18 to 50, six runs of each build in two
 * rounds alternated: the change from Drawer to Modal on `main` at d6d70d06, whose page tree ran a scroll-driven
 * animation on each of its 207 rows, gave the thread 358 to 366 ms, 192 to 203 parses; with the page tree's covers (one
 * animation for each open group, #643) 194 to 200 ms, 93 to 97 parses.
 */
const WORK_BUDGET_IN_PARSES = 140

/**
 * Reads how long the page's main thread has spent on the processor since the page opened, in ms.
 *
 * @param devtools - A session of Chromium's protocol on the page, with its performance metrics on.
 * @returns The thread's time.
 */
async function threadTimeOf(devtools: CDPSession): Promise<number> {
  const { metrics } = await devtools.send('Performance.getMetrics')
  const threadTime = metrics.find(({ name }) => name === 'ThreadTime')
  // A Chromium without the metric has no measure to give, and the test says so
  if (threadTime === undefined) {
    throw new Error('Chromium gave no ThreadTime among its performance metrics')
  }
  return threadTime.value * 1000
}

// protects=a change of page costs the main thread what it did before the page tree's rows ran an animation each (#643:
// two hundred scroll-driven animations in each copy of the tree made every change of page twice as costly, 590 against
// 389 ms at a sixth of the speed); fails_when=the work of the change from Drawer to Modal is more than 140 parses of the
// page's markup; no_claim=how soon the next page takes a press, which motion.spec.ts reads
test(
  'a change of page gives the main thread no more work than 140 parses of the page’s own markup',
  { tag: '@chromium' },
  async ({ page, context }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/atlas/components/drawer')
    await expect(page.locator('.stage-view')).toHaveAttribute(
      'data-phase',
      'ready',
    )
    await waitForArrivalToEnd(page)
    const devtools = await context.newCDPSession(page)
    await devtools.send('Performance.enable', { timeDomain: 'threadTicks' })
    // The unit: the shortest of seven parses of the page's own markup, timed inside one task of the page, where no
    // frame of the page can fall; the shortest is the one that no other job of the machine broke into
    const parseMs = await page.evaluate(() => {
      const markup = document.documentElement.outerHTML
      const runs: number[] = []
      // A first parse warms the parser, and the seven after it are timed
      for (let run = 0; run < 8; run += 1) {
        const start = performance.now()
        new DOMParser().parseFromString(markup, 'text/html')
        runs.push(performance.now() - start)
      }
      return Math.min(...runs.slice(1))
    })

    // Act
    const beforeTheChange = await threadTimeOf(devtools)
    await page
      .locator('.entry-near')
      .getByRole('link', { name: 'Modal' })
      .click()
    await expect(page).toHaveURL('/atlas/components/modal')
    await waitForArrivalToEnd(page)
    const changeMs = (await threadTimeOf(devtools)) - beforeTheChange
    const work = changeMs / parseMs
    const cost = `the change of page took ${changeMs.toFixed(1)} ms of the main thread, ${work.toFixed(1)} times the ${parseMs.toFixed(2)} ms of a parse of the page's markup (the budget: ${String(WORK_BUDGET_IN_PARSES)})`
    test.info().annotations.push({
      type: 'work of a change of page',
      description: cost,
    })
    // The line goes to the log of CI too, where the report is kept only when a test fails
    console.info(cost)

    // Assert
    expect(work).toBeLessThan(WORK_BUDGET_IN_PARSES)
  },
)
