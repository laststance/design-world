import type { Page } from '@playwright/test'

import { holdThePageClock, turnThePageClock } from './page-clock.ts'

/**
 * Opens a specimen page on the page's clock held from before the page opens, and turns the clock a frame at a time until
 * the page marks itself ready (`data-specimen-ready`), so that none of the specimen's own timers has run past where the
 * test begins to turn it.
 *
 * A specimen that starts a timer of its own when it mounts (a word that changes every 2.4 s, a line typed at 70 ms a
 * character) ran that timer on the wall's clock between the mount and a later hold, and a loaded machine let it run past
 * the state the test reads first (#1113). React reveals the specimen and the page marks itself ready on timers of the
 * held clock, while the island's code comes on the wall's time, so the clock is turned until the mark stands, bounded by
 * the test's own limit alone (as the take-over's walk waits, #1069). Called by the specs whose first read is a state of
 * such a timer (`rotating-words.spec.ts`, `typewriter.spec.ts`).
 *
 * @param page - The page, before it opens.
 * @param address - The specimen page's address.
 *
 * @example
 * ```ts
 * await openOnAHeldClock(page, '/specimens/rotating-words--headline')
 * await turnThePageClock(page, 2_500)
 * ```
 */
export async function openOnAHeldClock(
  page: Page,
  address: string,
): Promise<void> {
  await page.clock.install()
  await holdThePageClock(page)
  await page.goto(address)
  const ready = page.locator('html[data-specimen-ready]')
  // The reveal and the ready mark wait on timers of the held clock, turned a frame at a time until the mark stands
  while ((await ready.count()) === 0) {
    await turnThePageClock(page, 16)
  }
}
