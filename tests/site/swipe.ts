import type { Page } from '@playwright/test'

/** How many `touchMove` events a swipe is made of: a finger that moves in steps, as a real one does. */
const SWIPE_STEPS = 12

/**
 * How long, in ms, the finger rests on the screen before it lifts. A finger that lifts while it still moves flings the
 * page on, so how far the page scrolls would depend on the browser's momentum; one that has rested leaves none.
 */
const REST_BEFORE_LIFT_MS = 150

/** A place on the screen, in the page's CSS px. */
interface Point {
  readonly x: number
  readonly y: number
}

/** How far the finger travels, in CSS px: positive `x` to the right, positive `y` downwards. */
interface Travel {
  readonly x: number
  readonly y: number
}

/**
 * Swipes a finger over the page through the browser's own touch input: it touches down, moves in steps, rests and
 * lifts. The browser turns the touches into pointer events of type touch, and into a scroll where the page allows one,
 * so the page scrolls as it does under a person's finger. The browser's synthesized scroll gesture
 * (`Input.synthesizeScrollGesture`) did the same on a laptop and scrolled nothing on the CI runner's Linux.
 *
 * The specs of the touch-driven specimens (a header that hides, blocks that reveal, a sheet that scrolls sideways) call it.
 *
 * @param page - The page, opened with a touch screen (`hasTouch`).
 * @param from - Where the finger touches down.
 * @param travel - How far it moves from there. A finger that moves up the screen (a negative `y`) scrolls the page down.
 * @returns Nothing, once the finger has lifted.
 *
 * @example
 * ```ts
 * await swipe(page, { x: 195, y: 600 }, { x: 0, y: -300 }) // scrolls the page down by about 300 px
 * ```
 */
export async function swipe(
  page: Page,
  from: Point,
  travel: Travel,
): Promise<void> {
  const session = await page.context().newCDPSession(page)
  await session.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: from.x, y: from.y }],
  })
  // The finger moves a share of the way at each step
  for (let step = 1; step <= SWIPE_STEPS; step += 1) {
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [
        {
          x: from.x + (travel.x * step) / SWIPE_STEPS,
          y: from.y + (travel.y * step) / SWIPE_STEPS,
        },
      ],
    })
  }
  await page.waitForTimeout(REST_BEFORE_LIFT_MS)
  await session.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  })
  await session.detach()
}
