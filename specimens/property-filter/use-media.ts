import { useSyncExternalStore } from 'react'

/** The width from which the groups of the form are open sections and no disclosures: Tailwind's `md`, 48rem. */
const TABLET_AND_WIDER = '(min-width: 48rem)'

/** The width from which the results stand beside the form: Tailwind's `lg`, 64rem. */
const SIDE_BY_SIDE = '(min-width: 64rem)'

/**
 * Tells whether a media query matches, and draws again when it starts or stops matching.
 *
 * The specimen page renders only in the browser, so the server has no answer to give and the query is taken not to
 * match.
 *
 * @param query - A media query.
 * @returns Whether the screen matches it.
 */
function useMedia(query: string): boolean {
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

/**
 * Tells whether the screen is narrower than a tablet, which is where the form's groups fold into disclosures.
 *
 * The specimen reads it on every render and draws again when the window crosses 48rem.
 *
 * @returns Whether the screen is narrower than 48rem.
 *
 * @example
 * ```tsx
 * const isNarrow = useIsNarrow()
 * ```
 */
export function useIsNarrow(): boolean {
  return !useMedia(TABLET_AND_WIDER)
}

/**
 * Tells whether the results stand beside the form, where they keep their place while the form scrolls and scroll on
 * their own.
 *
 * @returns Whether the screen is 64rem wide or more.
 *
 * @example
 * ```tsx
 * const isSideBySide = useIsSideBySide()
 * ```
 */
export function useIsSideBySide(): boolean {
  return useMedia(SIDE_BY_SIDE)
}
