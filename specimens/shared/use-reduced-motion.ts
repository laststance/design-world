import { useSyncExternalStore } from 'react'

/** The media query a person's "reduce motion" setting answers. */
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

/**
 * Tells whether the person asked their system for less motion, and draws again when they change the setting while
 * the page is open.
 *
 * The specimen page renders only in the browser, so the server has no answer to give and the setting is taken not
 * to be on. Three specimens whose text moves by itself (Rotating words, Text scramble, Typewriter) read it to start
 * stopped and to show their end state at once.
 *
 * @returns Whether `prefers-reduced-motion: reduce` matches.
 *
 * @example
 * ```tsx
 * const isReduced = useReducedMotion()
 * ```
 */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (notify) => {
      const list = window.matchMedia(REDUCED_MOTION_QUERY)
      list.addEventListener('change', notify)
      return (): void => {
        list.removeEventListener('change', notify)
      }
    },
    () => window.matchMedia(REDUCED_MOTION_QUERY).matches,
    () => false,
  )
}
