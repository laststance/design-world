import { useSyncExternalStore } from 'react'

/** The media query of a window narrower than 768px, where the drawer is a sheet over the whole panel. */
const NARROW_QUERY = '(width < 48rem)'

/**
 * Tells whether the window is narrower than 768px, and draws again when it crosses that width while the page is open.
 *
 * The edge-handle drawer reads it to know that its sheet covers the whole panel, so that the panel under it can be
 * put out of the keyboard's reach. The server has no window to measure, so a render there takes the window as wide.
 *
 * @returns Whether `(width < 48rem)` matches.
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
