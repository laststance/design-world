import { useMediaQuery } from './use-media-query.ts'

/** The media query of a reader who asked their system for less motion. */
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

/**
 * Reads whether the reader asked for less motion, and follows the setting while the page is open: a piece that moves
 * by script (a playback, a timer that draws a bar) asks it before it moves anything, since the site's stylesheets
 * stop only what CSS animates.
 *
 * Every piece that moves calls it.
 *
 * @returns `true` while the reader's system asks for reduced motion, else `false`.
 *
 * @example
 * ```tsx
 * const isReduced = useReducedMotion()
 * ```
 */
export function useReducedMotion(): boolean {
  return useMediaQuery(REDUCED_MOTION_QUERY)
}
