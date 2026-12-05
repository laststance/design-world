/** The media query a reader's "reduce motion" setting answers. */
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

/**
 * Tells whether the reader asked their system to reduce motion.
 *
 * A specimen whose motion is driven by script (a count, a fold, a smooth scroll) asks it at the moment the motion would
 * start, so that a reader who changes the setting while the page is open is obeyed from the next motion on. Motion that
 * CSS draws is guarded by `motion-safe:` instead and never asks.
 *
 * @param view - The window whose setting is read; the page's own window by default.
 * @returns Whether the setting is "reduce". A window with no `matchMedia` counts as asking for no reduction.
 *
 * @example
 * ```ts
 * prefersReducedMotion() // => true for a reader whose system asks for less motion
 * ```
 */
export function prefersReducedMotion(view: Window = window): boolean {
  // A window that cannot answer the question is a window with no setting to obey
  return (
    typeof view.matchMedia === 'function' &&
    view.matchMedia(REDUCED_MOTION_QUERY).matches
  )
}
