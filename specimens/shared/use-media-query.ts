import { useSyncExternalStore } from 'react'

/**
 * Tells whether a media query matches, and draws again when it starts or stops matching while the page is open.
 *
 * A specimen that opens its sidebar on a wide window and keeps it shut on a narrow one asks it once, for the width where
 * the sidebar turns from a panel over the page into a column. The page renders only in the browser, so the server has no
 * answer to give and a query is taken not to match.
 *
 * @param query - A media query, such as `(max-width: 47.99rem)`.
 * @returns Whether the query matches now.
 *
 * @example
 * ```tsx
 * const isNarrow = useMediaQuery('(max-width: 47.99rem)')
 * ```
 */
export function useMediaQuery(query: string): boolean {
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
