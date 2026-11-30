import { useEffect, useState, useSyncExternalStore } from 'react'

import {
  askedVariantId,
  keepSamePageHistoryInPlace,
  keepSamePageLinksInPlace,
  selectedVariantId,
  selectVariant,
  subscribeToVariantAddress,
} from './variant-address.ts'

/**
 * Follows a CSS media query (`(pointer: fine)`, `(prefers-reduced-motion: reduce)`), so that the stage decides as
 * the page's CSS does.
 *
 * The stage calls it while it renders. On the server, and while the island hydrates, it returns the given value.
 *
 * @param query - The media query.
 * @param serverValue - What to assume before the browser is asked.
 * @returns Whether the query matches.
 *
 * @example
 * ```ts
 * const pointerIsFine = useMediaQuery('(pointer: fine)', true)
 * ```
 */
export function useMediaQuery(query: string, serverValue: boolean): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query)
      list.addEventListener('change', onChange)
      return (): void => {
        list.removeEventListener('change', onChange)
      }
    },
    () => window.matchMedia(query).matches,
    () => serverValue,
  )
}

/**
 * Holds which variant the stage shows, read from the mark that the page's address (`?variant=<id>`) puts on `<html>`,
 * so that a shared link opens on its variant; an unknown id shows the first. On the server, and while the island
 * hydrates, it is the first variant, as the server rendered; the inline head line and the page's CSS show the
 * address's variant until then. While the stage is mounted, links to a place on the page and moves through history
 * that stay on it do not load the page again ({@link keepSamePageLinksInPlace}, {@link keepSamePageHistoryInPlace}).
 *
 * The stage calls it while it renders.
 *
 * @param variantIds - The ids of the stage's variants, the default first.
 * @returns The id of the variant shown (`undefined` without variants), and the function that shows another.
 *
 * @example
 * ```ts
 * const [selectedId, select] = useSelectedVariant(['drawer--overlay', 'drawer--push'])
 * ```
 */
export function useSelectedVariant(
  variantIds: readonly string[],
): readonly [string | undefined, (variantId: string) => void] {
  const asked = useSyncExternalStore(
    (onChange) => subscribeToVariantAddress(window, onChange),
    () => askedVariantId(window),
    () => null,
  )
  // The stage changes the address behind the router's back: links to a place on this page, and moves through history
  // that stay on it, must still stay on it
  useEffect(() => keepSamePageLinksInPlace(window), [])
  useEffect(() => keepSamePageHistoryInPlace(window), [])
  return [
    selectedVariantId(asked, variantIds),
    (variantId): void => {
      selectVariant(window, variantId)
    },
  ]
}

/**
 * Measures an element's width and follows it as the window is resized, so that the stage's scale follows its own
 * width.
 *
 * The stage calls it while it renders and attaches the returned ref to its view.
 *
 * @returns The ref callback to attach, and the width in CSS pixels (`null` until measured).
 *
 * @example
 * ```tsx
 * const [measure, widthPx] = useElementWidth()
 * <div ref={measure} />
 * ```
 */
export function useElementWidth(): readonly [
  (element: HTMLElement | null) => () => void,
  number | null,
] {
  const [widthPx, setWidthPx] = useState<number | null>(null)
  // Made once, so that React attaches the ref once rather than on every render
  const [measure] = useState(
    () =>
      (element: HTMLElement | null): (() => void) => {
        const observer = new ResizeObserver((entries) => {
          // One element is observed, so the last entry is its latest size
          const entry = entries.at(-1)
          if (entry) {
            setWidthPx(entry.contentRect.width)
          }
        })
        // React hands the element when it attaches the ref
        if (element) {
          observer.observe(element)
        }
        return (): void => {
          observer.disconnect()
        }
      },
  )
  return [measure, widthPx]
}
