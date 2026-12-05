import { useCallback, useSyncExternalStore } from 'react'

/**
 * Reads whether a media query matches, and follows it while the page is open: the pieces ask it for a reader's own
 * settings (less motion, less transparency), which no stylesheet of the site can hand to a script.
 *
 * {@link useReducedMotion} calls it for the motion setting, and the piece "Where glass belongs" for the transparency
 * setting. The pieces run in the browser only (`client:only`), so no server render reads it.
 *
 * @param query - The media query, such as `(prefers-reduced-transparency: reduce)`.
 * @returns `true` while the query matches, else `false`.
 *
 * @example
 * ```tsx
 * const isDark = useMediaQuery('(prefers-color-scheme: dark)')
 * ```
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query)
      list.addEventListener('change', onChange)
      return (): void => {
        list.removeEventListener('change', onChange)
      }
    },
    [query],
  )
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  )
}
