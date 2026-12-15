import type { Page } from '@playwright/test'

/**
 * How far past the page's own time a held clock stands: the second that every test of a held clock was written and
 * proved against. The jump fires once each page timer that falls due within it, so a test holds the clock before the
 * time it reads has begun.
 */
const HOLD_AHEAD_MS = 1_000

/**
 * Holds the page's clock a second past where the page's own clock stands, and leaves it there until the test turns it
 * (`page.clock.runFor`). It is the one way a spec of `tests/site/` holds a clock (`page-clock-holds.test.ts`).
 *
 * `page.clock.pauseAt` takes a time of the page's clock and refuses one in that clock's past ("Cannot fast-forward to
 * the past"). The time is read from the page, so that it is the page clock's time whatever `install` set, and the hold
 * has the whole second for its own trip to the page: the call adds an init script for every later page and then
 * pauses every frame, and in run 49642573455 it took 55 ms on a loaded runner, past the 50 ms that a time taken from
 * the test's own process gave it (#1051).
 *
 * @param page - The page, whose clock the test installed (`page.clock.install`) before the page opened.
 * @throws When the trip to the page takes longer than the second, which no runner has shown.
 *
 * @example
 * ```ts
 * await page.clock.install()
 * await page.goto('/specimens/toast--undo-with-links')
 * await holdThePageClock(page)
 * await page.clock.runFor(200)
 * ```
 */
export async function holdThePageClock(page: Page): Promise<void> {
  const pageTime = await page.evaluate(() => Date.now())
  await page.clock.pauseAt(pageTime + HOLD_AHEAD_MS)
}
