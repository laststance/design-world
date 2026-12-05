/**
 * Scrolls the made-up page to an offset: smoothly, or at once when the person asked for less motion.
 *
 * The tool buttons call it (Scroll down, Scroll up, Back to top); the scroll events it causes reach the header's rules
 * like any other scroll.
 *
 * @param scroller - The scroll container, or `null` before it is on the page.
 * @param top - The offset to scroll to, in px.
 * @param isMotionReduced - Whether the person asked their system for less motion.
 *
 * @example
 * ```ts
 * scrollerTo(scroller, 0, false) // the page glides back to its top
 * ```
 */
export function scrollerTo(
  scroller: HTMLElement | null,
  top: number,
  isMotionReduced: boolean,
): void {
  scroller?.scrollTo({ top, behavior: isMotionReduced ? 'auto' : 'smooth' })
}

/**
 * Scrolls the made-up page by a distance from where it stands.
 *
 * @param scroller - The scroll container, or `null` before it is on the page.
 * @param distancePx - How far to go, in px: positive is down, negative is up.
 * @param isMotionReduced - Whether the person asked their system for less motion.
 *
 * @example
 * ```ts
 * scrollerBy(scroller, 240, true) // the page jumps 240 px down
 * ```
 */
export function scrollerBy(
  scroller: HTMLElement | null,
  distancePx: number,
  isMotionReduced: boolean,
): void {
  scroller?.scrollBy({
    top: distancePx,
    behavior: isMotionReduced ? 'auto' : 'smooth',
  })
}
