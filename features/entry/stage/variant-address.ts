/**
 * The address of an entry on one variant (`?variant=<id>`) as the stage reads and writes it. The inline head line
 * (`variant-address-line.ts`) marks `<html>` with the same parameter under the same attribute before the first
 * paint; the stage keeps the two in step when the reader switches variant.
 */

/** The attribute on `<html>` that names the variant the address asks for; the page's CSS shows that variant. */
export const VARIANT_ATTRIBUTE = 'data-entry-variant'

/** The query parameter of an entry's address that names a variant. */
export const VARIANT_PARAMETER = 'variant'

/** The event the stage fires when it changes the address, so that its own store reads it again. */
const VARIANT_CHANGE_EVENT = 'design-world:variant-change'

/**
 * Reads which variant an entry's address asks for: the one it names when the entry shows it, else the first. An
 * unknown or unpublished id falls back to the first variant without an error.
 *
 * The stage calls it while it renders, with the page's query.
 *
 * @param search - The address's query (`?variant=drawer--push`), or an empty string.
 * @param variantIds - The ids of the variants the stage shows, the default first.
 * @returns The id of the variant to show, or `undefined` when the stage shows none.
 *
 * @example
 * ```ts
 * selectedVariantId('?variant=drawer--push', ['drawer--overlay', 'drawer--push']) // => 'drawer--push'
 * selectedVariantId('?variant=drawer--gone', ['drawer--overlay', 'drawer--push']) // => 'drawer--overlay'
 * ```
 */
export function selectedVariantId(
  search: string,
  variantIds: readonly string[],
): string | undefined {
  const named = new URLSearchParams(search).get(VARIANT_PARAMETER)
  return variantIds.find((variantId) => variantId === named) ?? variantIds[0]
}

/**
 * Writes the address of the page on another variant, keeping the rest of the address (other parameters, the
 * fragment) as it is.
 *
 * {@link selectVariant} calls it when the reader switches variant.
 *
 * @param href - The page's whole address.
 * @param variantId - The variant to show.
 * @returns The address with `?variant=<id>`.
 *
 * @example
 * ```ts
 * addressWithVariant('https://x.example/atlas/components/drawer#read', 'drawer--push')
 * // => 'https://x.example/atlas/components/drawer?variant=drawer--push#read'
 * ```
 */
export function addressWithVariant(href: string, variantId: string): string {
  const address = new URL(href)
  address.searchParams.set(VARIANT_PARAMETER, variantId)
  return address.href
}

/**
 * Shows another variant: replaces the current history entry with the page on that variant (so that one Back still
 * leaves the page), marks `<html>` with it for the page's CSS, and tells the stage's store.
 *
 * The stage calls it when the reader picks a tab.
 *
 * @param view - The page's window.
 * @param variantId - The variant to show.
 *
 * @example
 * ```ts
 * selectVariant(window, 'drawer--push') // the address ends in ?variant=drawer--push, with no new history entry
 * ```
 */
export function selectVariant(view: Window, variantId: string): void {
  // Astro's router keeps its own state in the history entry, so the entry's state stays as it is
  view.history.replaceState(
    view.history.state,
    '',
    addressWithVariant(view.location.href, variantId),
  )
  view.document.documentElement.setAttribute(VARIANT_ATTRIBUTE, variantId)
  view.dispatchEvent(new Event(VARIANT_CHANGE_EVENT))
}

/**
 * Calls back whenever the variant in the address may have changed: when the stage switches it, and when the browser
 * moves through history.
 *
 * The stage's store passes it to `useSyncExternalStore`.
 *
 * @param view - The page's window.
 * @param onChange - What to call.
 * @returns A function that stops calling back.
 *
 * @example
 * ```ts
 * const stop = subscribeToVariantAddress(window, () => render())
 * ```
 */
export function subscribeToVariantAddress(
  view: Window,
  onChange: () => void,
): () => void {
  const listeners = new AbortController()
  view.addEventListener(VARIANT_CHANGE_EVENT, onChange, {
    signal: listeners.signal,
  })
  view.addEventListener('popstate', onChange, { signal: listeners.signal })
  return (): void => {
    listeners.abort()
  }
}
