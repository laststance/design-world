import type { Page } from '@playwright/test'

/**
 * How far past the page's own time a held clock stands: the second that every test of a held clock was written and
 * proved against. The jump fires once each page timer that falls due within it, so a test holds the clock before the
 * time it reads has begun.
 */
const HOLD_AHEAD_MS = 1_000

/**
 * Holds the page's clock a second past where the page's own clock stands, and leaves it there until the test turns it
 * ({@link turnThePageClock}). With that function, it is the one way a spec of `tests/site/` holds or turns a clock
 * (`page-clock-holds.test.ts`).
 *
 * `page.clock.pauseAt` takes a time of the page's clock and refuses one in that clock's past ("Cannot fast-forward to
 * the past"). The time is read from the page, so that it is the page clock's time whatever `install` set, and the hold
 * has the whole second for its own trip to the page: the call adds an init script for every later page and then
 * pauses every frame, and in run 49642573455 it took 55 ms on a loaded runner, past the 50 ms that a time taken from
 * the test's own process gave it (#1051). The pause waits behind a long task the page is running, while the page's
 * clock runs on in it, so a test holds where the page has no such task under way: the search dialog's index build ran
 * past the second on an iPhone's engine (1 run of 60), and its tests hold once the build is done.
 *
 * @param page - The page, whose clock the test installed (`page.clock.install`) before the page opened.
 * @throws When the trip to the page takes longer than the second: a long task of the page's under way.
 *
 * @example
 * ```ts
 * await page.clock.install()
 * await page.goto('/specimens/toast--undo-with-links')
 * await holdThePageClock(page)
 * await turnThePageClock(page, 200)
 * ```
 */
export async function holdThePageClock(page: Page): Promise<void> {
  const pageTime = await page.evaluate(() => Date.now())
  await page.clock.pauseAt(pageTime + HOLD_AHEAD_MS)
}

/**
 * Turns the page's clock on by a time, once the page has run the scheduler tasks it queued before the call.
 *
 * A step that a timer brings is written by React in a task of its scheduler, and the effect that arms the next timer
 * (`useEffect`) runs in a later task, posted on a `MessageChannel`, which a held clock does not hold: React 19 yields
 * after a commit that asks for a paint, and on a held clock it yields for nothing else. A turn made as soon as the step
 * shows can come before that effect: the timer is then armed at the turn's end, and the turn reaches nothing (#1052:
 * the reconnect overlay stayed Disconnected in WebKit after a turn of 1,500 ms that began 1.5 ms after the step was
 * seen). So the turn first sends a message round a channel of the page's own, twice: no browser promises the order of
 * messages across two channels, and the second trip, sent from the first's answer, comes after whatever was delivered
 * with it. It covers an effect that arms the timer one or two tasks after the step, not a longer chain of them.
 *
 * @param page - The page, whose clock the test installed: held by {@link holdThePageClock}, or running, where the
 *   trips add a moment of real time.
 * @param milliseconds - How far to turn the clock; each timer that falls due runs in its turn.
 *
 * @example
 * ```ts
 * await expect(overlay).toHaveAttribute('data-phase', 'disconnected')
 * await turnThePageClock(page, 1_500)
 * await expect(overlay).toHaveAttribute('data-phase', 'connecting')
 * ```
 */
export async function turnThePageClock(
  page: Page,
  milliseconds: number,
): Promise<void> {
  await page.evaluate(async () => {
    const channel = new MessageChannel()
    // One trip round the channel: it ends in a task after the messages sent before it
    const trip = async (): Promise<void> =>
      new Promise<void>((resolve) => {
        channel.port1.onmessage = (): void => {
          resolve()
        }
        channel.port2.postMessage(undefined)
      })
    await trip()
    await trip()
  })
  await page.clock.runFor(milliseconds)
}
