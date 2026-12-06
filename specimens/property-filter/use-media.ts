import { useMediaQuery } from '../shared/use-media-query.ts'

/** The width from which the groups of the form are open sections and no disclosures: Tailwind's `md`, 48rem. */
const TABLET_AND_WIDER = '(min-width: 48rem)'

/** The width from which the results stand beside the form: Tailwind's `lg`, 64rem. */
const SIDE_BY_SIDE = '(min-width: 64rem)'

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
  return !useMediaQuery(TABLET_AND_WIDER)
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
  return useMediaQuery(SIDE_BY_SIDE)
}
