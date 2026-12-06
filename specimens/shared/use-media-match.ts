import { useSyncExternalStore } from 'react'

/**
 * Tells whether a media query matches, and draws again when it starts or stops matching while the page is open.
 *
 * The edge-handle drawer reads it (a sheet narrower than 768px covers the whole panel, so that the panel under it can be
 * put out of the keyboard's reach), and so does the notification center (a panel narrower than 640px opens above its
 * bell). The server has no window to measure, so a render there takes the window as wide.
 *
 * @param query - A media query, such as `(width < 48rem)`.
 * @returns Whether the query matches.
 *
 * @example
 * ```tsx
 * const isNarrow = useMediaMatch('(width < 48rem)')
 * ```
 */
export function useMediaMatch(query: string): boolean {
  return useSyncExternalStore(
    (notify) => {
      const list = window.matchMedia(query)
      list.addEventListener('change', notify)
      return (): void => {
        list.removeEventListener('change', notify)
      }
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}
