import type { Page } from '@playwright/test'

/** How many frames in a row the scroll positions must hold still for the scroll to count as at rest. */
const STILL_FRAMES = 5

/** How long to wait for the scroll to come to rest before the caller judges the page as it stands. */
const SETTLE_TIMEOUT_MS = 2000

/**
 * Waits until the page, and every scrolling area around the focused control (the control itself when it is one), has come
 * to rest after the browser
 * scrolled the control into view.
 *
 * It exists because WebKit on Linux eases that scroll with its own scroll animator, which neither
 * `prefers-reduced-motion` nor `reducedMotion: 'reduce'` stops: a test that judges where a focused control lies right
 * after the key press reads a moment of the scroll, on a loaded machine often a frame in which the control still lies
 * behind the top bar or against the edge of a scrolling area. The position it settles at is the one a reader sees.
 *
 * Called by the tests that judge a focused control by where it lies on the screen, after each key press that moves the
 * focus (`first-screen.spec.ts`, `site-rules.spec.ts`).
 *
 * @param page - The page whose focus has just moved.
 * @returns Once the scroll positions held still for five frames in a row, or after two seconds.
 *
 * @example
 * ```ts
 * await pressTab(page)
 * await waitForScrollToSettle(page)
 * ```
 */
export async function waitForScrollToSettle(page: Page): Promise<void> {
  await page.evaluate(
    async ({ stillFrames, timeoutMs }) => {
      /** The scroll position of the window and of each scrolling ancestor of the focused control, as one string. */
      const places = (): string => {
        const positions = [`${scrollX},${scrollY}`]
        // Each ancestor of the focused control that has something to scroll
        for (
          let area: Element | null = document.activeElement;
          area !== null;
          area = area.parentElement
        ) {
          // Only an area that has something to scroll can come to rest at a place
          if (
            area.scrollHeight > area.clientHeight ||
            area.scrollWidth > area.clientWidth
          ) {
            positions.push(`${area.scrollLeft},${area.scrollTop}`)
          }
        }
        return positions.join(';')
      }
      const deadline = performance.now() + timeoutMs
      let still = 0
      let last = places()
      // One frame at a time, until the positions hold still or the time is out
      while (still < stillFrames && performance.now() < deadline) {
        await new Promise((resolve) => requestAnimationFrame(resolve))
        const now = places()
        still = now === last ? still + 1 : 0
        last = now
      }
    },
    { stillFrames: STILL_FRAMES, timeoutMs: SETTLE_TIMEOUT_MS },
  )
}
