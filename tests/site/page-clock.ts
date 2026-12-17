import type { Page } from '@playwright/test'

/**
 * How far past the page's own time a held clock stands: the second that every test of a held clock was written and
 * proved against. The jump fires once each page timer that falls due within it, so a test holds the clock before the
 * time it reads has begun.
 */
const HOLD_AHEAD_MS = 1_000

/**
 * The beat of a walk's own timer, in milliseconds of the page's clock: the most a timer that the page arms on the way
 * fires after its own time ({@link walkThePageClock}).
 */
const WALK_BEAT_MS = 1

/**
 * Waits until the page has run the tasks it queued before the call: a message sent round a channel of the page's own,
 * twice, which no held clock stops.
 *
 * React writes a pointer's move, a hover and a timer's step in a task of its scheduler, and runs the effect that arms
 * the next timer (`useEffect`) in a later task, posted on a `MessageChannel`: React 19 yields after a commit that asks
 * for a paint. A call of the clock made as soon as the step shows can come before that effect (#1052: the reconnect
 * overlay stayed Disconnected in WebKit after a turn that began 1.5 ms after the step was seen; #1061: a removal's
 * message stayed after a fast-forward made right after the pointer left it). No browser promises the order of messages
 * across two channels, so the second trip, sent from the first's answer, comes after whatever was delivered with it. It
 * covers an effect that arms the timer one or two tasks after the step, not a longer chain of them.
 *
 * The three helpers of the clock call it first, and a spec calls it between a pointer's move (`hover()`, `mouse.move()`,
 * `mouse.wheel()`, `dispatchEvent()`) and a read of what the move brings: the node graph's status was read 4.8 ms after
 * a move in WebKit, before React had drawn it (#1053), and `pointer-move-reads.test.ts` holds every such read (#1081).
 *
 * @param page - The page.
 *
 * @example
 * ```ts
 * await option.hover()
 * await pageHasAnswered(page)
 * const preview = await panel.innerText()
 * ```
 */
export async function pageHasAnswered(page: Page): Promise<void> {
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
}

/**
 * Holds the page's clock a second past where the page's own clock stands, once the page has answered the test's last
 * action, and leaves it there until the test turns it. With {@link turnThePageClock} and {@link walkThePageClock}, it
 * is the one way a spec of `tests/site/` or `tests/walk/` holds or moves a clock (`page-clock-holds.test.ts`).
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
  await pageHasAnswered(page)
  const pageTime = await page.evaluate(() => Date.now())
  await page.clock.pauseAt(pageTime + HOLD_AHEAD_MS)
}

/**
 * Turns the page's clock on by a time, on the dot, once the page has answered the test's last action: each timer due
 * in the turn fires at its own time. The clock gives the page one task after each timer it fires, so a timer that the
 * page arms in an effect of a step fires in the same turn only when another timer falls due after it in the turn (a
 * frame's 16 ms, a loop's interval): a test reads each step before it turns on.
 *
 * It is the turn a test reads a step of: a held clock moved by each delay of a loop (the reconnect overlay's
 * Connecting and Disconnected), or 9 s after the pointer left a message. A walk of many short turns pays a trip to the
 * page and a call of the clock for each, so a run to an end that the page's own timers chain is {@link walkThePageClock}.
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
  await pageHasAnswered(page)
  await page.clock.runFor(milliseconds)
}

/**
 * Runs the page's clock on by a time in one call, once the page has answered the test's last action, so that a chain of
 * steps each of which arms the next in an effect runs to its end: the run an upgrade's log or a creeping bar makes.
 *
 * The page clock fires a timer, gives the page one task, and moves on to its next timer: an effect that React runs a
 * task after its step arms the next timer only after the clock has moved past, so a single run of the clock fires the
 * first step and none after it. A walk of short turns let the page answer between them, at a trip and a call for each:
 * a walk of 150 turns had made 122 when the test's 30 s ran out on an iPhone's engine on a runner, each turn's trip and
 * call some 200 ms (#1061). Here a timer of the walk's own beats every {@link WALK_BEAT_MS} ms of the page's clock, so
 * the page answers within every beat and the chain runs on in the one call: each step comes a beat or two after its own
 * time, as its effect runs one task or two after it. The beat ends itself at the walk's end. A test that reads a step
 * at its exact millisecond turns with {@link turnThePageClock}.
 *
 * @param page - The page, whose clock the test installed: held by {@link holdThePageClock}, or running.
 * @param milliseconds - How far to run the clock.
 *
 * @example
 * ```ts
 * await walkThePageClock(page, 20_000)
 * expect(Number(await bar.getAttribute('aria-valuenow'))).toBeGreaterThan(60)
 * ```
 */
export async function walkThePageClock(
  page: Page,
  milliseconds: number,
): Promise<void> {
  await pageHasAnswered(page)
  await page.evaluate(
    ({ walkMs, beatMs }) => {
      const end = performance.now() + walkMs
      const beat = setInterval(() => {
        // The beat ends with the walk, so that no timer of the walk's own stays on the page
        if (performance.now() >= end) {
          clearInterval(beat)
        }
      }, beatMs)
    },
    { walkMs: milliseconds, beatMs: WALK_BEAT_MS },
  )
  await page.clock.runFor(milliseconds)
}
