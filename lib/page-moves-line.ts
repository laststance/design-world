/**
 * The inline line in every page's head that marks `<html>` with where a move inside the site stands. It is there before
 * Astro's router and before any island, so it misses no move. `theme.css` and the stage (`page-moves.ts`) read the
 * marks.
 */

import { headLineOf } from './head-line.ts'

declare global {
  interface DocumentEventMap {
    /** Astro's island tells the page that it could not start. */
    'astro:hydration-error': CustomEvent
  }
}

/**
 * Marks `<html>` with where a move inside the site stands:
 *
 * - `data-page-asked` from the moment another page is asked for until it is in place, a later move takes its place, or
 *   the move is handed to the browser.
 * - `data-page-move`: `leaving` once the next page has come and until it is in place, `arrived` from then on. The page
 *   the reader leaves has a picture taken of it, which goes; the page they reach is never a picture, so it takes a
 *   press from the moment it is there. A page that was opened directly, or that rests, is no picture either (a named
 *   element would be a layer of its own, under the top bar with everything in it).
 * - `data-page-path`: the path of the page on screen. The address can be another page's: on Back and Forward the
 *   browser changes it first, and that page comes later.
 * - `data-title-travels`: on the page a move has reached, when a title the two pages share (`shared-transitions.ts`
 *   names them: an entry's or an area's, on its row of an index and on its own page) moves from its place on the one
 *   to its place on the other. `theme.css` has the arriving page's blocks wait until the title has passed them.
 * - `data-tree-opens`: on the page a move has reached, when it stands beside the page tree and the page the reader left did
 *   not (a move from a front door, which has none, to an entry): the tree is then new to the window, and `theme.css` has it
 *   fade in after the page that leaves, so that its words never lie over that page's.
 * - `data-island-failed` when an island of the page could not start, its script not having come, on `<html>` and on
 *   the island itself: the page's styles then show the words that say so (the stage's, in its view, `StageView.tsx`).
 *
 * It also loads the page of the address when the reader comes back to a history entry without state that is another
 * page's. The browser makes such an entry for a link to a place on a page whose router was not there yet, and the
 * router, which ignores entries without state, would leave the other page on screen.
 *
 * An island whose script a deploy has taken away (the host answers its old address with a page of words, or not at all,
 * and Astro's own second try fails the same way) has the page load itself again once, so that the reader gets the page
 * of the new deploy with its new scripts: the guard of the specimen's own page (`specimens/SpecimenBoundary.tsx`), by
 * the same key of `sessionStorage` for the path, once in 30 seconds, a quarter of a second later and not while the page
 * is being left (the browser stops a script that is on its way when a page goes, which looks the same), and not while
 * the browser is offline (a script that a dropped connection stopped looks the same too, and a reload would give the
 * reader the browser's offline page in place of the one they read). Only the errors that say a module did not load
 * count, as the engines word them; another error of an island is no deploy's. A press on a control marked
 * `data-reload-page` loads the page again, also where no island has started to answer it.
 *
 * Its own source is an inline line in every page's head ({@link PAGE_MOVES_LINE}), so it holds no branch and no
 * comment, and reads nothing from outside its body: the attributes are written out, and unit tests keep them in step
 * with those `page-moves.ts` and `theme.css` read. A move that is prevented as it begins (a link to a place on the
 * page, which the stage keeps there) is over a microtask later, before the router acts on it.
 *
 * @param page - The page's document.
 * @param view - The page's window.
 *
 * @example
 * ```ts
 * markPageMoves(document, window) // <html data-page-move="arrived" data-page-path="/atlas"> after a link to the Atlas
 * ```
 */
export function markPageMoves(page: Document, view: Window): void {
  const root = page.documentElement
  const moves = new Set<AbortSignal>()
  let path = page.location.pathname
  let titlesTravel = false
  let treeOpens = false
  const titlesOf = (other: Document): string[] =>
    [
      ...other.documentElement.outerHTML.matchAll(
        /(entry|area)-title-[\w-]+/gu,
      ),
    ].map((found) => found[0])
  const hasTreeBesideIt = (other: Document): boolean =>
    other.querySelector('aside[data-blume-nav-drawer]:not(.lg\\:hidden)') !==
    null
  const markAsked = (): void => {
    root.toggleAttribute('data-page-asked', moves.size > 0)
  }
  const markPath = (): void => {
    root.setAttribute('data-page-path', path)
  }
  markPath()
  view.addEventListener('popstate', (move) => {
    ;[move.state]
      .filter((state) => state === null)
      .filter(() => page.location.pathname !== path)
      .forEach(() => page.location.reload())
  })
  let isLeaving = false
  view.addEventListener('pagehide', () => {
    isLeaving = true
  })
  view.addEventListener('beforeunload', () => {
    isLeaving = true
  })
  view.addEventListener('pageshow', () => {
    isLeaving = false
  })
  page.addEventListener('astro:hydration-error', (failure) => {
    const error = Object(Object(failure.detail).error)
    const reloadKey = `design-world:stale-module-reload:${page.location.pathname}`
    root.setAttribute('data-island-failed', '')
    ;[failure.target]
      .filter((island) => island instanceof Element)
      .forEach((island) => island.setAttribute('data-island-failed', ''))
    ;[`${String(error.name)}: ${String(error.message)}`]
      .filter((summary) =>
        /failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed|failed to load module script|disallowed mime type|chunkloaderror/iu.test(
          summary,
        ),
      )
      .filter(() => !isLeaving)
      .filter(() => view.navigator.onLine)
      .forEach(() => {
        view.setTimeout(() => {
          ;[Number(view.sessionStorage.getItem(reloadKey))]
            .filter((reloadedAt) => Date.now() - reloadedAt >= 30_000)
            .filter(() => !isLeaving)
            .filter(() => moves.size === 0)
            .forEach(() => {
              view.sessionStorage.setItem(reloadKey, String(Date.now()))
              view.location.reload()
            })
        }, 250)
      })
  })
  page.addEventListener('click', (press) => {
    ;[press.target]
      .filter((target) => target instanceof Element)
      .filter((target) => target.closest('[data-reload-page]') !== null)
      .forEach(() => {
        view.location.reload()
      })
  })
  page.addEventListener('astro:before-preparation', (move) => {
    const load = move.loader
    const end = (): void => {
      moves.delete(move.signal)
      markAsked()
    }
    const endPrevented = (): void => {
      ;[move].filter((asked) => asked.defaultPrevented).forEach(end)
    }
    moves.add(move.signal)
    markAsked()
    move.signal.addEventListener('abort', end)
    queueMicrotask(endPrevented)
    move.loader = async (): Promise<void> => load().then(endPrevented)
  })
  page.addEventListener('astro:after-preparation', () => {
    root.setAttribute('data-page-move', 'leaving')
  })
  page.addEventListener('astro:before-swap', (move) => {
    moves.delete(move.signal)
    path = move.to.pathname
    const titlesOfNextPage = titlesOf(move.newDocument)
    titlesTravel = titlesOf(page).some((title) =>
      titlesOfNextPage.includes(title),
    )
    const treesOfNextPage = [move.newDocument].filter(hasTreeBesideIt)
    const treesOfThisPage = [page].filter(hasTreeBesideIt)
    treeOpens = treesOfNextPage.length > treesOfThisPage.length
  })
  page.addEventListener('astro:after-swap', () => {
    markAsked()
    markPath()
    root.toggleAttribute('data-title-travels', titlesTravel)
    root.toggleAttribute('data-tree-opens', treeOpens)
    root.setAttribute('data-page-move', 'arrived')
  })
}

/**
 * The inline line every page carries in its head: {@link markPageMoves} applied to the page's document and window,
 * each statement on a line of its own ({@link headLineOf}).
 * The integration in blume.config.ts hands it to Astro as a `head-inline` script.
 */
export const PAGE_MOVES_LINE = headLineOf(markPageMoves.toString())
