import { useSyncExternalStore } from 'react'

/** The media query of a window narrower than a tablet's: where the panel becomes a sheet above the bell. */
const NARROW_QUERY = '(max-width: 639px)'

/**
 * Tells whether the window is narrower than 640 px, and draws again when it changes while the page is open.
 *
 * The specimen page renders only in the browser, so the server has no answer to give and the window is taken to be wide.
 *
 * The notification center asks it to choose the side of the bell its panel opens on.
 *
 * @returns Whether `(max-width: 639px)` matches.
 *
 * @example
 * ```tsx
 * const isNarrow = useNarrowWindow()
 * ```
 */
export function useNarrowWindow(): boolean {
  return useSyncExternalStore(
    (notify) => {
      const list = window.matchMedia(NARROW_QUERY)
      list.addEventListener('change', notify)
      return (): void => {
        list.removeEventListener('change', notify)
      }
    },
    () => window.matchMedia(NARROW_QUERY).matches,
    () => false,
  )
}
