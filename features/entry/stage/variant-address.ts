import { isPageAsked, pagePath } from '../../../lib/page-moves.ts'

/**
 * The address of an entry on one variant (`?variant=<id>`) as the stage reads and writes it. The inline head line
 * (`variant-address-line.ts`) marks `<html>` with the same parameter under the same attribute before the first
 * paint. The mark is what the page shows: the stage changes it when the reader switches variant, and writes the
 * address after it as far as the browser lets it.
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

/** The event the inline head line fires for every move through history, before the router hears of the move; its
 * detail is the window's `popstate` event. */
export const HISTORY_MOVE_EVENT = 'design-world:history-move'

/** How many times the reader has gone Back or Forward while a stage was mounted ({@link historyMovesSoFar}). */
let historyMoveCount = 0

/** The mark of a move to a place on this page that a link is about to make: the whole address of the place. */
interface LinkToPlace {
  readonly href: string
}

/**
 * The move to a place on this page that a link is on its way to, from when the reader follows it (or
 * {@link keepSamePageLinksInPlace} hands it to the browser) until the browser's move there; `null` when none is. The
 * move such a link makes is no Back or Forward, though the entry it makes has no state, as the entry of a place the
 * browser moved to before the stage was there has none when the reader comes back to it. The mark lasts only until
 * that move can have come ({@link announceLinkToPlace}): left over, it would take a later Back to an entry of that
 * address without state for the link's move, and let a switch on its way write into that entry.
 */
let linkToPlaceOnItsWay: LinkToPlace | null = null

/**
 * Marks the move to a place on this page that a link is about to make, until that move can have come. The router's
 * hand-over moves there in the task it is made in, a press a script took moves no later (Astro's router moves this tab
 * at once) and one a script called off moves nowhere, so their mark ends with that task, as does the mark of a press
 * the browser follows in another tab. A press the browser follows itself in this tab moves there in its own task in
 * Chromium and WebKit, and in a task of its own that the press posts in Firefox, so its mark ends with the task after
 * the press's. A mark ends itself only, never a later one, and the move ends it with the task the move comes in, in
 * which Firefox 162 fires the move's popstate twice ({@link keepSamePageHistoryInPlace}).
 *
 * The click listener of {@link keepSamePageHistoryInPlace} calls it for a press that moves this tab to a place on the
 * page, and {@link keepSamePageLinksInPlace} for a link it hands to the browser.
 *
 * @param view - The page's window.
 * @param href - The whole address of the place.
 * @param press - The press whose move the browser makes itself in this tab, if no script takes the press; `null` for
 * the router's hand-over, and for a press the browser follows in another tab, which only a script that takes it moves
 * here, at once.
 *
 * @example
 * ```ts
 * announceLinkToPlace(window, 'https://x.example/atlas/components/drawer#check', null) // a task later, no mark is left
 * ```
 */
function announceLinkToPlace(
  view: Window,
  href: string,
  press: Event | null,
): void {
  const mark: LinkToPlace = { href }
  linkToPlaceOnItsWay = mark
  const endMark = (): void => {
    // A later link's mark is that one's to end
    if (linkToPlaceOnItsWay === mark) {
      linkToPlaceOnItsWay = null
    }
  }
  view.setTimeout(() => {
    // The router's hand-over has moved by now, and a press a script called off moves nowhere
    if (press === null || press.defaultPrevented) {
      endMark()
      return
    }
    // Firefox follows the press in a task the press posted: that one runs before a task posted now
    view.setTimeout(endMark, 0)
  }, 0)
}

/** What of a press on a link tells where the browser follows it. */
type LinkPress = Pick<
  MouseEvent,
  'button' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'
>

/**
 * The targets of a link that are no tab's name: none, and the keywords that say which tab opens it, in any case. Any
 * other target is the name of the tab that opens it.
 */
const TARGETS_BUT_NAMES: readonly string[] = [
  '',
  '_self',
  '_top',
  '_parent',
  '_blank',
]

/**
 * Tells whether a link's target names the tab of a window: none, `_self`, or in the top window `_top` and `_parent`,
 * in any case, or the tab's own name, in its own case (another name, as the same in other letters, is another tab's).
 * A link that says `noopener` or `noreferrer` names it all the same: Chromium, Firefox and WebKit follow a target that
 * is the tab's own name in that tab, whatever the link says of a tab it would open.
 *
 * {@link isPressFollowedHere} asks it of a link's own target, and {@link placePressedOnThisPage} of the document's
 * `<base target>`, which a link without a target of its own takes.
 *
 * @param target - The target, `''` for none.
 * @param view - The window.
 * @returns Whether the target is that window's tab.
 *
 * @example
 * ```ts
 * isThisTab('_TOP', window) // => true in the top window
 * isThisTab('Reader', window) // => false in a tab named reader
 * ```
 */
function isThisTab(target: string, view: Window): boolean {
  const keyword = target.toLowerCase()
  const isTopTarget = keyword === '_top' || keyword === '_parent'
  const isName = !TARGETS_BUT_NAMES.includes(keyword)
  return (
    keyword === '' ||
    keyword === '_self' ||
    (isTopTarget && view.top === view) ||
    (isName && target === view.name)
  )
}

/**
 * Tells whether a press on a link can move the tab the press was made in: with the main button and no modifier key
 * (with Ctrl or Meta it opens the link in another tab, with Shift in a window, with Alt it can download it), on a link
 * that downloads nothing, whose own target is that tab's ({@link isThisTab}) or that has none. Astro's router takes a
 * link without a target of its own into this tab, whatever the document's `<base target>` says; where the router leaves
 * the press to the browser, that `<base target>` decides, which {@link placePressedOnThisPage} tells.
 *
 * {@link placePressedOnThisPage} asks it at every press on a link.
 *
 * @param press - The press.
 * @param link - The link pressed.
 * @param view - The window of the page the press was made on.
 * @returns Whether the press can move that window.
 *
 * @example
 * ```ts
 * isPressFollowedHere(new MouseEvent('click'), link, window) // => true for <a href="#check">
 * isPressFollowedHere(new MouseEvent('click', { ctrlKey: true }), link, window) // => false: another tab
 * isPressFollowedHere(new MouseEvent('click'), link, window) // => true for <a target="reader"> in a tab named reader
 * ```
 */
function isPressFollowedHere(
  press: LinkPress,
  link: Element,
  view: Window,
): boolean {
  const isFollowedElsewhere =
    press.button !== 0 ||
    press.altKey ||
    press.ctrlKey ||
    press.metaKey ||
    press.shiftKey ||
    link.hasAttribute('download')
  // Another button, a modifier key or a download hands the link to another tab, a window or a file
  if (isFollowedElsewhere) {
    return false
  }
  return isThisTab(link.getAttribute('target') ?? '', view)
}

/** A place on this page that a press moves the tab to, and whether the browser, if no script takes it, moves there. */
interface PressedPlace {
  /** The whole address of the place. */
  readonly href: string
  /** Whether the browser follows the press in this tab: the link's own target, or the document's `<base target>`. */
  readonly isBrowsersMoveHere: boolean
}

/**
 * Reads the place on this page that a press moves the tab to: the press is on a link to a fragment of this very
 * address, which can move this tab ({@link isPressFollowedHere}), and whether the browser moves there if no script
 * takes the press: a link without a target of its own goes to the tab the document's first `<base target>` names, as
 * the browser reads it.
 *
 * The click listener of {@link keepSamePageHistoryInPlace} reads it at every press, before the router hears of it.
 *
 * @param press - The press, as the document's `click` listener gets it (the Enter key on a link makes one too).
 * @param view - The page's window.
 * @returns The place, or `null` when the press moves this tab to no place on this page.
 *
 * @example
 * ```ts
 * placePressedOnThisPage(click, window)
 * // => { href: 'https://x.example/atlas/components/drawer#check', isBrowsersMoveHere: true } for <a href="#check">
 * ```
 */
function placePressedOnThisPage(
  press: MouseEvent,
  view: Window,
): PressedPlace | null {
  const link =
    press.target instanceof Element ? press.target.closest('a[href]') : null
  // A press on no link, or one that opens its link elsewhere whoever follows it, moves this tab nowhere
  if (link === null || !isPressFollowedHere(press, link, view)) {
    return null
  }
  const destination = new URL(
    String(link.getAttribute('href')),
    view.location.href,
  )
  const isPlaceOnThisPage =
    destination.hash !== '' &&
    destination.origin === view.location.origin &&
    destination.pathname === view.location.pathname &&
    destination.search === view.location.search
  // The browser sends a link without a target of its own to the tab the document's first `<base target>` names
  const baseTarget = link.hasAttribute('target')
    ? null
    : (link.ownerDocument
        .querySelector('base[target]')
        ?.getAttribute('target') ?? null)
  return isPlaceOnThisPage
    ? {
        href: destination.href,
        isBrowsersMoveHere: baseTarget === null || isThisTab(baseTarget, view),
      }
    : null
}

/**
 * Counts the times the reader has gone Back or Forward while a stage was mounted, so that a switch can tell whether
 * one came since it was asked for: the entry Back or Forward goes to shows its own variant, also when it is the one
 * already on the stage, and a switch still on its way must not write another into it.
 *
 * The stage reads it when a tab is pressed and again when the switch runs.
 *
 * @returns The count so far.
 *
 * @example
 * ```ts
 * const movesWhenAsked = historyMovesSoFar() // the switch runs only while historyMovesSoFar() === movesWhenAsked
 * ```
 */
export function historyMovesSoFar(): number {
  return historyMoveCount
}

/**
 * Decides which variant the stage shows: the one asked for when the entry shows it, else the first. An unknown or
 * unpublished id falls back to the first variant without an error.
 *
 * The stage calls it while it renders, with {@link askedVariantId}'s answer.
 *
 * @param asked - The id asked for, or `null`.
 * @param variantIds - The ids of the variants the stage shows, the default first.
 * @returns The id of the variant to show, or `undefined` when the stage shows none.
 *
 * @example
 * ```ts
 * selectedVariantId('drawer--push', ['drawer--overlay', 'drawer--push']) // => 'drawer--push'
 * selectedVariantId('drawer--gone', ['drawer--overlay', 'drawer--push']) // => 'drawer--overlay'
 * ```
 */
export function selectedVariantId(
  asked: string | null,
  variantIds: readonly string[],
): string | undefined {
  return variantIds.find((variantId) => variantId === asked) ?? variantIds[0]
}

/**
 * Reads which variant the page is asked to show: the mark on `<html>` (the inline head line's, or the stage's since),
 * else the address.
 *
 * The stage's store reads it.
 *
 * @param view - The page's window.
 * @returns The id asked for (it can be one the entry does not show), or `null`.
 *
 * @example
 * ```ts
 * askedVariantId(window) // => 'drawer--push' on /atlas/components/drawer?variant=drawer--push
 * ```
 */
export function askedVariantId(view: Window): string | null {
  return (
    view.document.documentElement.getAttribute(VARIANT_ATTRIBUTE) ??
    new URLSearchParams(view.location.search).get(VARIANT_PARAMETER)
  )
}

/**
 * Writes the address of the page on another variant, keeping the rest of the address (other parameters, the
 * fragment) as it is.
 *
 * The stage writes it to the history entry when the reader switches variant.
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

/** The time the browser counts a page's history calls in: Safari refuses the hundred-and-first in ten seconds. */
const HISTORY_CALLS_SPAN_MS = 10_000

/** How many of those calls the stage makes at most: the rest are the router's, which fails without them. */
const ADDRESS_WRITES_PER_SPAN = 40

/** When the stage last wrote addresses, the oldest first; only the times that still count. */
let addressWriteTimes: readonly number[] = []

/** The write that waits until the browser has room for it. */
let waitingAddressWrite: ReturnType<typeof setTimeout> | undefined

/**
 * Writes a variant into the current history entry's address (so that one Back still leaves the page). A browser takes
 * only so many such calls in a time, the router's among them, and throws at the next one: past its share the stage
 * writes later, unless by then the page shows something else.
 *
 * @param view - The page's window.
 * @param variantId - The variant the page shows.
 */
function writeVariantToAddress(view: Window, variantId: string): void {
  clearTimeout(waitingAddressWrite)
  const now = performance.now()
  addressWriteTimes = addressWriteTimes.filter(
    (time) => now - time < HISTORY_CALLS_SPAN_MS,
  )
  const [oldest = now] = addressWriteTimes
  // Enough for now: the address follows when the oldest write no longer counts
  if (addressWriteTimes.length >= ADDRESS_WRITES_PER_SPAN) {
    const path = view.location.pathname
    waitingAddressWrite = setTimeout(
      () => {
        const isStillShown =
          view.location.pathname === path && askedVariantId(view) === variantId
        // The reader may have left the page, or have gone through history to another variant
        if (isStillShown) {
          writeVariantToAddress(view, variantId)
        }
      },
      HISTORY_CALLS_SPAN_MS - (now - oldest),
    )
    return
  }
  addressWriteTimes = [...addressWriteTimes, now]
  // Astro's router keeps its own state in the history entry, so the entry's state stays as it is
  view.history.replaceState(
    view.history.state,
    '',
    addressWithVariant(view.location.href, variantId),
  )
}

/**
 * Shows another variant: marks `<html>` with it for the page's CSS, tells the stage's store, and writes the address of
 * the page on that variant into the current history entry. While Back or Forward to another page is on its way the
 * address is that page's already: then nothing is written into it. Once another page is on screen nothing is done at
 * all: a switch in a view transition runs a moment after the press, and a press made while the router was putting
 * another page in place has its own transition take the router's, so its switch would come after that page.
 *
 * The stage's store calls it when the reader picks a tab.
 *
 * @param view - The page's window.
 * @param variantId - The variant to show.
 * @param stagePath - The path of the page the stage is on.
 *
 * @example
 * ```ts
 * selectVariant(window, 'drawer--push', '/atlas/components/drawer') // the address ends in ?variant=drawer--push
 * ```
 */
export function selectVariant(
  view: Window,
  variantId: string,
  stagePath: string,
): void {
  // Another page is on screen: the switch was asked for on a page that is gone
  if (pagePath(view) !== stagePath) {
    return
  }
  markVariant(view, variantId)
  // The address can be that of the page a move through history goes to
  if (view.location.pathname === stagePath) {
    writeVariantToAddress(view, variantId)
  }
}

/**
 * Marks `<html>` with the variant to show, for the page's CSS, and tells the stage's store.
 *
 * @param view - The page's window.
 * @param variantId - The id asked for, or `null` when the address names none.
 */
function markVariant(view: Window, variantId: string | null): void {
  // An address without a variant is marked as the inline head line marks it
  view.document.documentElement.setAttribute(
    VARIANT_ATTRIBUTE,
    String(variantId),
  )
  view.dispatchEvent(new Event(VARIANT_CHANGE_EVENT))
}

/**
 * Calls back whenever the mark that names the variant to show has changed: when the stage switches it, and when a move
 * through history stays on the stage's page ({@link keepSamePageHistoryInPlace}).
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
  view.addEventListener(VARIANT_CHANGE_EVENT, onChange)
  return (): void => {
    view.removeEventListener(VARIANT_CHANGE_EVENT, onChange)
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
      // Only a link to a fragment of the page the reader is on is the browser's own: not one to a fragment of the
      // page that a move through history goes to, whose address it already is
      if (
        destination === null ||
        destination.hash === '' ||
        destination.pathname !== pagePath(view) ||
        destination.pathname !== view.location.pathname ||
        destination.search !== view.location.search
      ) {
        return
      }
      const routerState: unknown = view.history.state
      event.preventDefault()
      // The browser's move to the fragment comes next, as no Back or Forward does
      announceLinkToPlace(view, destination.href, null)
      // The router assigns the address in a continuation of this dispatch; a task later the browser's entry for
      // the fragment is there, and where it has no state it takes the router's (unless the stage is gone by then)
      view.setTimeout(() => {
        // Only an entry without state takes the router's, and none does once the stage is gone
        if (!listeners.signal.aborted && view.history.state === null) {
          view.history.replaceState(routerState, '')
        }
      }, 0)
    },
    { signal: listeners.signal },
  )
  return (): void => {
    listeners.abort()
    linkToPlaceOnItsWay = null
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
  // Only an object can hold the position that the router writes into an entry's state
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
 * page, every move is its own: it calls that one off. Both come from the inline head lines, which are there before the
 * router and before the stage: the move, and whether another page was asked for. Every Back and Forward is counted
 * ({@link historyMovesSoFar}), so that a switch asked for before it changes nothing. A link to a place on this page
 * makes a move without state too, which is no Back or Forward: a press is taken for one only where the browser follows
 * it in this tab, and only until its move can have come, in the press's own task or (Firefox) in the one after it
 * ({@link announceLinkToPlace}), so that a link the reader opened in another tab, or one a script called off, leaves
 * nothing that a later Back is taken for.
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
  const ownPath = pagePath(view)
  view.document.addEventListener(
    HISTORY_MOVE_EVENT,
    (event) => {
      const move: unknown = event instanceof CustomEvent ? event.detail : null
      // Every move but the one a link to a place on this page makes is Back or Forward, also one to an entry without
      // state (a place the browser moved to before the stage was there): the link keeps a switch on its way, which
      // then writes into the new entry
      if (move instanceof PopStateEvent) {
        const mark = linkToPlaceOnItsWay
        const isLinkToPlace =
          move.state === null && mark?.href === view.location.href
        // The move a link to a place makes is no Back or Forward, so only the other moves are counted
        if (isLinkToPlace) {
          // Firefox 162 fires the popstate of that one move twice in one task: the mark lasts to the end of the task,
          // so that the second is the same move, and a Back to that address later is counted
          view.setTimeout(() => {
            // A later link's mark is that one's to end
            if (linkToPlaceOnItsWay === mark) {
              linkToPlaceOnItsWay = null
            }
          }, 0)
        } else {
          linkToPlaceOnItsWay = null
          historyMoveCount += 1
        }
      }
      // Another page, or a router that already goes somewhere: the move is the router's
      if (
        !(move instanceof PopStateEvent) ||
        isPageAsked(view.document) ||
        view.location.pathname !== ownPath
      ) {
        return
      }
      move.stopImmediatePropagation()
      markVariant(
        view,
        new URLSearchParams(view.location.search).get(VARIANT_PARAMETER),
      )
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
    { signal: listeners.signal },
  )
  // A link to a place on this page, pressed or followed with the keyboard: where the router leaves it to the browser
  // (the address is still the router's own), no router's event tells of it before the browser's move there
  view.document.addEventListener(
    'click',
    (event) => {
      const place = placePressedOnThisPage(event, view)
      // A press that moves this tab to a place on this very page announces that move; any other press, nothing. Its
      // mark waits for the browser's move only where the browser follows the press in this tab
      if (place !== null) {
        announceLinkToPlace(
          view,
          place.href,
          place.isBrowsersMoveHere ? event : null,
        )
      }
    },
    { capture: true, signal: listeners.signal },
  )
  return (): void => {
    listeners.abort()
  }
}

/**
 * Replaces an address that explicitly names an unknown `?variant=` id with the shown fallback variant's address,
 * keeping history state, other query parameters and any hash fragment intact, while leaving clean URLs without a
 * `?variant` parameter untouched.
 *
 * {@link useSelectedVariant} calls it in an effect while the stage is mounted.
 *
 * @param view - The window whose location and `<html>` mark are updated.
 * @param variantIds - The valid variant ids of the current entry, default first.
 * @param stagePath - The pathname of the page the stage belongs to.
 * @returns `true` when an unknown `?variant=` parameter was replaced, `false` otherwise.
 *
 * @example
 * ```ts
 * replaceUnknownVariantAddress(window, ['drawer--overlay', 'drawer--push'], '/atlas/components/drawer')
 * ```
 */
export function replaceUnknownVariantAddress(
  view: Window,
  variantIds: readonly string[],
  stagePath: string,
): boolean {
  const fallback = variantIds[0]
  // Entries without variants have no valid variant id to normalize to
  if (fallback === undefined) {
    return false
  }
  const rawAsked = new URLSearchParams(view.location.search).get(
    VARIANT_PARAMETER,
  )
  // Leave clean URLs and known variant ids untouched
  if (rawAsked === null || variantIds.includes(rawAsked)) {
    return false
  }
  selectVariant(view, fallback, stagePath)
  return true
}
