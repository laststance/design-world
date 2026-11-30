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

/** The event Astro's router fires before it fetches the page a navigation goes to; a navigation prevented there is
 * handed to the browser. */
const ROUTER_PREPARATION_EVENT = 'astro:before-preparation'

/** The event Astro's router fires once a navigation is over and the page it went to is there. */
const ROUTER_ARRIVAL_EVENT = 'astro:page-load'

/** The event the inline head line fires for every move through history, before the router hears of the move; its
 * detail is the window's `popstate` event. */
export const HISTORY_MOVE_EVENT = 'design-world:history-move'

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
  showVariantOfAddress(view)
}

/**
 * Shows the variant the address names: marks `<html>` with it for the page's CSS, as the inline head line does, and
 * tells the stage's store.
 *
 * @param view - The page's window.
 */
function showVariantOfAddress(view: Window): void {
  view.document.documentElement.setAttribute(
    VARIANT_ATTRIBUTE,
    String(new URLSearchParams(view.location.search).get(VARIANT_PARAMETER)),
  )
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

/**
 * Keeps a link to a place on this page on this page, once the stage has changed the address. Astro's router treats
 * a link as one to the same page only while the address has the path and the query it last navigated to;
 * {@link selectVariant} changes the query without it, so for "Skip the specimen", "n more" or any other link to a
 * fragment the router would fetch the page and swap it in: the specimen would load again and the page transition
 * play. Such a navigation is prevented here, which makes the router hand it to the browser, and the browser moves
 * to the fragment in place. The entry the browser then holds for the fragment (a new one, or the same one again
 * when the address already ended in it) can be without state, and the router ignores an entry without state when
 * the reader comes back to it from another page; so, a task later, it gets a copy of the state the entry had.
 *
 * Only links are kept in place here. At a move through history (Back, Forward) the address has already changed, so
 * it says nothing of the page on screen: {@link keepSamePageHistoryInPlace} decides about those, by the page the
 * stage is on.
 *
 * The stage's hook installs it while the stage is mounted.
 *
 * @param view - The page's window.
 * @returns A function that stops it.
 *
 * @example
 * ```ts
 * const stop = keepSamePageLinksInPlace(window)
 * ```
 */
export function keepSamePageLinksInPlace(view: Window): () => void {
  const listeners = new AbortController()
  view.document.addEventListener(
    ROUTER_PREPARATION_EVENT,
    (event) => {
      // A move through history has already changed the address: whatever it ends in, loading it is the router's
      if ('navigationType' in event && event.navigationType === 'traverse') {
        return
      }
      const destination =
        'to' in event && event.to instanceof URL ? event.to : null
      // Only a link to a fragment of the page the reader is on is the browser's own
      if (
        destination === null ||
        destination.hash === '' ||
        destination.pathname !== view.location.pathname ||
        destination.search !== view.location.search
      ) {
        return
      }
      const routerState: unknown = view.history.state
      event.preventDefault()
      // The router assigns the address in a continuation of this dispatch; a task later the browser's entry for
      // the fragment is there, and where it has no state it takes the router's (unless the stage is gone by then)
      view.setTimeout(() => {
        if (!listeners.signal.aborted && view.history.state === null) {
          view.history.replaceState(routerState, '')
        }
      }, 0)
    },
    { signal: listeners.signal },
  )
  return (): void => {
    listeners.abort()
  }
}

/** Where a page was scrolled to when the reader left a history entry, as Astro's router writes it into its state. */
interface ScrollPosition {
  readonly scrollX: number
  readonly scrollY: number
}

/**
 * Reads from a history entry's state where its page was scrolled to.
 *
 * @param state - The entry's state.
 * @returns The position, or `null` when the state holds none.
 */
function scrollPositionOf(state: unknown): ScrollPosition | null {
  if (typeof state !== 'object' || state === null) {
    return null
  }
  const { scrollX, scrollY }: Partial<Record<string, unknown>> = { ...state }
  return typeof scrollX === 'number' && typeof scrollY === 'number'
    ? { scrollX, scrollY }
    : null
}

/**
 * Keeps a move through history that stays on the stage's page (Back from a place on it, Forward to it) on the page.
 * Astro's router compares the address with the one it last navigated to, which lacks the variant the stage has put
 * into it since, so it would fetch the same page and swap it in: the specimen would load again and the page
 * transition play. Such a move is kept from the router: the page is already there, so the stage reads the variant
 * from the address and the page goes back to where it was scrolled to. While the router is on its way to another
 * page, every move is its own. The move comes from the inline head line, the one listener that is there before the
 * router's.
 *
 * The stage's hook installs it while the stage is mounted.
 *
 * @param view - The page's window, on the stage's page.
 * @returns A function that stops it.
 *
 * @example
 * ```ts
 * const stop = keepSamePageHistoryInPlace(window)
 * ```
 */
export function keepSamePageHistoryInPlace(view: Window): () => void {
  const listeners = new AbortController()
  const { signal } = listeners
  const ownPath = view.location.pathname
  let isRouterOnItsWay = false
  view.document.addEventListener(
    ROUTER_PREPARATION_EVENT,
    (event) => {
      // A navigation that was prevented goes nowhere through the router
      isRouterOnItsWay = !event.defaultPrevented
    },
    { signal },
  )
  view.document.addEventListener(
    ROUTER_ARRIVAL_EVENT,
    () => {
      isRouterOnItsWay = false
    },
    { signal },
  )
  view.document.addEventListener(
    HISTORY_MOVE_EVENT,
    (event) => {
      const move: unknown = event instanceof CustomEvent ? event.detail : null
      // Another page, or a router that already goes somewhere: the move is the router's
      if (
        !(move instanceof PopStateEvent) ||
        isRouterOnItsWay ||
        view.location.pathname !== ownPath
      ) {
        return
      }
      move.stopImmediatePropagation()
      showVariantOfAddress(view)
      const position = scrollPositionOf(move.state)
      // An entry the browser made for a fragment can be without a position: the browser has scrolled to the fragment
      if (position !== null) {
        view.scrollTo({
          left: position.scrollX,
          top: position.scrollY,
          behavior: 'instant',
        })
      }
    },
    { signal },
  )
  return (): void => {
    listeners.abort()
  }
}
