/** The rows of the page tree that say where the reader is: the page's own row, in the sidebar and in the menu. */
const CURRENT_ROW = '[data-blume-nav-drawer] a[aria-current="page"]'

/** The page tree's panel, which is the sidebar from 64rem and the menu below it. */
const TREE_PANEL = '[data-blume-nav-drawer]'

/** The rows of a copy of the page tree that scroll under its stuck names: the links to pages and the names of groups. */
const TREE_ROWS = 'a.blume-nav-link, summary.blume-nav-summary'

/** The two copies of the page tree: the sidebar's, and the menu's below 64rem, each in a box of its own. */
const TREE_COPY = '[data-blume-nav-tree] > div'

/**
 * The mark of a row whose words the stuck names cut in two (`components/page-tree.css` does not draw such a row): a
 * row cut through its letters showed the foot of its words under the area's name (`v1-dr-12`, #526).
 */
const CUT_ROW_MARK = 'data-cut-by-names'

/** How far below a scroller's top a row is looked at for a cut: the two names that can stick and one row under them. */
const ROWS_UNDER_THE_NAMES = 3

/** A fraction of a pixel: a row's words that meet the names' foot to within it touch it, and are not cut. */
const EDGE_TOLERANCE_PX = 0.5

/** The Astro router's event that fires while the old page is still the one on screen, just before the new one replaces it. */
const BEFORE_SWAP_EVENT = 'astro:before-swap'

/** The Astro router's event that fires once a new page's document has replaced the old one. */
const AFTER_SWAP_EVENT = 'astro:after-swap'

/** The part of a box that matters to a scroll: where it starts and ends in the window. */
interface VerticalSpan {
  readonly top: number
  readonly bottom: number
}

/** Where the box that scrolls the tree and the leaving page's row stood in the window as a page was leaving. */
interface TreePlace {
  readonly top: number
  readonly scrollTop: number
  readonly currentRowTop?: number
}

/** How far to move a box that is out of view: to the middle of the view, or only as far as the view's nearest edge. */
type RevealPlace = 'centre' | 'nearest'

/**
 * Works out how far a panel must scroll for a row of its tree to be in view under the names that stay stuck at its top.
 *
 * The page tree keeps its group's and its area's names at the top of the panel while the rows scroll under them
 * (`components/page-tree.css`), so a row that lies under those names is as hidden as one above the panel. Blume's own
 * script that centres the page's row knows nothing of them. {@link revealCurrentRow} and {@link keepNameInView} call it.
 *
 * @param view - The panel's visible span in the window.
 * @param stuckHeight - The height the stuck names take at the top of the view.
 * @param target - The row's span in the window.
 * @param scrollTop - The panel's current scroll position.
 * @param place - Where an out-of-view row goes: `centre` puts it in the middle of what the names leave, `nearest` moves it
 *   to the nearest edge of that space.
 * @returns The scroll position to set: the current one when the row is already in view.
 *
 * @example
 * ```ts
 * scrollTopToReveal({ top: 64, bottom: 800 }, 80, { top: 100, bottom: 140 }, 500, 'centre') // => 148, a row under the names
 * scrollTopToReveal({ top: 64, bottom: 800 }, 80, { top: 300, bottom: 340 }, 500, 'centre') // => 500
 * ```
 */
export function scrollTopToReveal(
  view: VerticalSpan,
  stuckHeight: number,
  target: VerticalSpan,
  scrollTop: number,
  place: RevealPlace,
): number {
  const visibleTop = view.top + stuckHeight
  const isInView = target.top >= visibleTop && target.bottom <= view.bottom
  // A row that is in view stays where it is: nothing moves under the reader's eye
  if (isInView) {
    return scrollTop
  }
  // The middle of what the names leave is where a row that was far away goes
  if (place === 'centre') {
    const viewMiddle = (visibleTop + view.bottom) / 2
    const targetMiddle = (target.top + target.bottom) / 2
    return scrollTop + (targetMiddle - viewMiddle)
  }
  // Above the names, or under the view's foot: the nearest edge
  return target.top < visibleTop
    ? scrollTop - (visibleTop - target.top)
    : scrollTop + (target.bottom - view.bottom)
}

/**
 * Works out how far the tree's box must scroll on a new page for every row to stand where it stood in the window on the
 * page that left.
 *
 * The box is sticky, and at the foot of a long page the footer pushes it up out of its place under the top bar (about
 * 290px at the pager), while the router scrolls the window to the top as the next page arrives: the box is back in its
 * place, and Blume's script, which gives it the scroll position it had, puts every row that much lower than it stood.
 * A row at the offset `r` of the box's content stands at `top + r - scrollTop` in the window, so the same place on the
 * new page asks for `scrollTop` to move by as much as `top` did. {@link keepRowsWhereTheyStood} calls it.
 *
 * @param before - Where the box stood and how far it had scrolled on the page that left.
 * @param topNow - Where the box stands in the window on the new page.
 * @returns The scroll position that keeps each row at the place it had.
 *
 * @example
 * ```ts
 * scrollTopToKeepRows({ top: -225, scrollTop: 2453 }, 64) // => 2742, the box has come down by 289px
 * scrollTopToKeepRows({ top: 64, scrollTop: 2453 }, 64) // => 2453, the box did not move
 * ```
 */
export function scrollTopToKeepRows(before: TreePlace, topNow: number): number {
  return before.scrollTop + (topNow - before.top)
}

/**
 * Finds the box that scrolls the tree around a row: the menu's tree box below 64rem, the panel itself from it (or in a
 * window too short for the sections to stand still).
 *
 * @param row - A row or a group's name of the page tree.
 * @returns The nearest ancestor that scrolls, or `null` when none does.
 */
function scrollerOf(row: Element): HTMLElement | null {
  const panel = row.closest(TREE_PANEL)
  // Walk up from the row; the panel is the last box that can scroll the tree
  for (let box = row.parentElement; box !== null; box = box.parentElement) {
    const { overflowY } = getComputedStyle(box)
    // A box that scrolls on its own axis, with more inside than it shows
    if (
      (overflowY === 'auto' || overflowY === 'scroll') &&
      box.scrollHeight > box.clientHeight
    ) {
      return box instanceof HTMLElement ? box : null
    }
    // Past the panel nothing belongs to the tree any more
    if (box === panel) {
      return null
    }
  }
  return null
}

/**
 * Adds up how much of a scroller's top the stuck names of a row's groups cover: the group of the first level, and the
 * area under it, each as high as its `top` plus its own height says.
 *
 * @param row - A row, or a group's name, of the page tree.
 * @returns The height from the scroller's top to the foot of the lowest name that sticks above the row; 0 when none does.
 */
function stuckNamesHeight(row: Element): number {
  let covered = 0
  // A group's name stands in its own group, which is not one that covers it
  const start =
    row.tagName === 'SUMMARY'
      ? row.parentElement?.parentElement
      : row.parentElement
  // Each group the row stands in has a name
  for (
    let group = start?.closest('details') ?? null;
    group !== null;
    group = group.parentElement?.closest('details') ?? null
  ) {
    const name = group.querySelector(':scope > summary')
    // A group with no name has none to stick
    if (!name) {
      continue
    }
    const { position, top } = getComputedStyle(name)
    // Only a name that sticks covers anything
    if (position === 'sticky') {
      covered = Math.max(
        covered,
        Number.parseFloat(top) + name.getBoundingClientRect().height,
      )
    }
  }
  return covered
}

/**
 * Tells whether the foot of the stuck names cuts a row's words in two: the words begin above it and end below it, so
 * that the names hide their top and the rest shows under them. Words wholly under the names are hidden, and words wholly
 * below them are whole.
 *
 * {@link markRowsCutByNames} calls it for each row near the top of the tree's scroller.
 *
 * @param words - The span of the row's words in the window.
 * @param edge - Where the stuck names end, in the window.
 * @returns Whether the names cut the words.
 *
 * @example
 * ```ts
 * isCutByNames({ top: 72, bottom: 92 }, 144) // => false, wholly under the names
 * isCutByNames({ top: 136, bottom: 156 }, 144) // => true
 * isCutByNames({ top: 154, bottom: 174 }, 144) // => false, whole below them
 * ```
 */
export function isCutByNames(words: VerticalSpan, edge: number): boolean {
  return (
    words.top < edge - EDGE_TOLERANCE_PX &&
    words.bottom > edge + EDGE_TOLERANCE_PX
  )
}

/**
 * Finds where a row's words stand: a page's link holds its words itself, and a group's name holds them in its first
 * part, beside the chevron.
 *
 * @param row - A row, or a group's name, of the page tree.
 * @returns The span of the words' box in the window.
 */
function wordsOf(row: Element): VerticalSpan {
  const words = row.tagName === 'SUMMARY' ? (row.firstElementChild ?? row) : row
  const range = row.ownerDocument.createRange()
  range.selectNodeContents(words)
  const { top, bottom } = range.getBoundingClientRect()
  return { top, bottom }
}

/**
 * Marks each row of the page's trees whose words the stuck names cut in two, and unmarks the rest, so that the tree
 * shows whole rows under its names however it was scrolled: by the wheel, a finger, the keyboard, Blume's script that
 * centres the page's row, or the site's own (`v1-dr-12`, #526). A row's place changes nothing: only whether it is drawn.
 * A row that has the keyboard stands above the names and is never cut (`components/page-tree.css`).
 *
 * {@link installTreeScroll} calls it on each scroll of a tree, after its own scrolls, when a group opens or closes and
 * when the window changes size.
 *
 * @param root - The page.
 */
function markRowsCutByNames(root: Document): void {
  // Each copy of the tree: the sidebar's, and the menu's
  for (const copy of root.querySelectorAll(TREE_COPY)) {
    const rows = [...copy.querySelectorAll(TREE_ROWS)]
    const [firstRow] = rows
    const scroller = firstRow ? scrollerOf(firstRow) : null
    // A copy that nothing scrolls has no row under a stuck name
    if (!scroller) {
      // Each row of such a copy is whole
      for (const row of rows) {
        row.toggleAttribute(CUT_ROW_MARK, false)
      }
      continue
    }
    const top = scroller.getBoundingClientRect().top
    // Each row: one that reaches into the band under the scroller's top may lie under the names, the others do not
    for (const row of rows) {
      const box = row.getBoundingClientRect()
      const isInTheBand =
        box.height > 0 &&
        box.bottom > top &&
        box.top < top + ROWS_UNDER_THE_NAMES * box.height
      row.toggleAttribute(
        CUT_ROW_MARK,
        isInTheBand && isCutByNames(wordsOf(row), top + stuckNamesHeight(row)),
      )
    }
  }
}

/**
 * Scrolls the tree's scroller so that a row stands in view under the stuck names.
 *
 * @param row - A row, or a group's name, of the page tree.
 * @param place - Where a row that is out of view goes.
 */
function revealRow(row: Element, place: RevealPlace): void {
  const scroller = scrollerOf(row)
  // A tree that nothing scrolls shows all its rows
  if (!scroller) {
    return
  }
  const view = scroller.getBoundingClientRect()
  const target = row.getBoundingClientRect()
  scroller.scrollTop = scrollTopToReveal(
    view,
    stuckNamesHeight(row),
    target,
    scroller.scrollTop,
    place,
  )
}

/**
 * Brings the page's own row into view in the tree, under the names of its group and area, so that a reader who opens
 * the menu, or lands on a page of a long area, sees where they are and which area it is.
 *
 * {@link installTreeScroll} calls it when a page loads and after the router swaps one in, and the menu's toggle calls it
 * as the menu opens (`components/menu-toggle.ts`).
 *
 * @param root - The document that holds the tree.
 *
 * @example
 * ```ts
 * revealCurrentRow(document)
 * ```
 */
export function revealCurrentRow(root: Document): void {
  const row = drawnCurrentRow(root)
  // A page with no row in the tree (the home page, a page outside it) has nothing to bring into view
  if (row) {
    revealRow(row, 'centre')
  }
}

/**
 * Finds the page's own row in the copy of the tree that is drawn: the tree is there twice, for the menu and for the
 * sidebar, and only the copy that is drawn has a box to measure.
 *
 * @param root - The document that holds the tree.
 * @returns The row, or `undefined` when the page has none in view (the home page, a page outside the tree, a closed menu).
 */
function drawnCurrentRow(root: Document): Element | undefined {
  return [...root.querySelectorAll(CURRENT_ROW)].find(
    (candidate) => candidate.getClientRects().length > 0,
  )
}

/**
 * Takes where the tree's box stands in the window and how far it has scrolled, while the page that holds it is still on
 * screen.
 *
 * {@link installTreeScroll} calls it as the router is about to swap the page.
 *
 * @param root - The document that holds the tree.
 * @returns The place, or `null` when no tree is drawn or nothing scrolls it.
 */
function placeOfTree(root: Document): TreePlace | null {
  const row = drawnCurrentRow(root)
  const scroller = row ? scrollerOf(row) : null
  // A page whose tree is not drawn (a closed menu, a front door) leaves no place to keep
  if (!row || !scroller) {
    return null
  }
  return {
    top: scroller.getBoundingClientRect().top,
    scrollTop: scroller.scrollTop,
    currentRowTop: row.getBoundingClientRect().top,
  }
}

/**
 * Sets the new page's tree to the scroll position at which each row stands where it stood on the page that left, so that
 * a change of page moves "you are here" from its row to the next and nothing else in the tree.
 *
 * When the footer had pushed the leaving sidebar so high that the leaving row sat inside the band the stuck group
 * headers reclaim on the new page, compensating for the panel's drop would bury the leaving row under the stuck headers
 * and jam the arriving row against the top of the tree; in that case Blume's preserved `scrollTop` keeps the active row
 * steady in the middle of the tree instead.
 *
 * {@link installTreeScroll} calls it as the router has swapped the page in, after Blume's own script has given the box the
 * scroll position it had, and before the browser takes the new page's picture for the view transition.
 *
 * @param root - The document that holds the tree.
 * @param before - The place {@link placeOfTree} took as the page left.
 */
function keepRowsWhereTheyStood(root: Document, before: TreePlace): void {
  const row = drawnCurrentRow(root)
  const scroller = row ? scrollerOf(row) : null
  // A page with no tree in view has no rows to keep
  if (!row || !scroller) {
    return
  }
  const topNow = scroller.getBoundingClientRect().top
  const visibleTop = topNow + stuckNamesHeight(row)
  const targetScrollTop = scrollTopToKeepRows(before, topNow)
  const arrivingRowTopAfter =
    row.getBoundingClientRect().top - (targetScrollTop - scroller.scrollTop)
  // Keep rows at their leaving screen position only when neither the leaving nor arriving row is jammed under stuck headers
  if (
    (before.currentRowTop === undefined ||
      before.currentRowTop >= visibleTop) &&
    arrivingRowTopAfter >= visibleTop
  ) {
    scroller.scrollTop = targetScrollTop
  }
}

/**
 * Keeps the name of a group that has just been closed in view: closing the area the reader is deep in shrinks the
 * list under them, and the name that stuck at the top would otherwise leave with it, up out of the panel.
 *
 * @param group - The `<details>` that closed.
 */
function keepNameInView(group: HTMLDetailsElement): void {
  const name = group.querySelector(':scope > summary')
  // A group with no name has nothing to keep
  if (name) {
    revealRow(name, 'nearest')
  }
}

/**
 * Makes the page tree scroll to where the reader is: the page's row in view under its stuck names, on load and after a
 * change of page, the rows of the tree where they stood in the window across a change of page, and the name of a group
 * that closes in view; and keeps every row the stuck names would cut through its words out of sight
 * ({@link markRowsCutByNames}).
 *
 * {@link SiteHeader} runs it once per page load from its bundled script, next to the menu's toggle.
 *
 * @param browserWindow - The window whose document holds the tree.
 * @returns A function that removes the listeners again.
 *
 * @example
 * ```ts
 * installTreeScroll(window)
 * ```
 */
export function installTreeScroll(browserWindow: Window): () => void {
  const { document } = browserWindow
  const listeners = new AbortController()
  /** Where the tree stood in the window as the page on screen was leaving; `null` between two changes of page. */
  let placeOfLeavingTree: TreePlace | null = null
  /** The frame on which the cut rows are marked again, while one is asked for. */
  let markFrame: number | null = null
  const markCutRows = (): void => {
    // One marking a frame, however many scrolls the frame saw
    if (markFrame !== null) {
      return
    }
    markFrame = browserWindow.requestAnimationFrame(() => {
      markFrame = null
      markRowsCutByNames(document)
    })
  }
  // Blume's own script has centred the row in the sidebar by now; this puts it below the stuck names too
  revealCurrentRow(document)
  markRowsCutByNames(document)
  document.addEventListener(
    'scroll',
    (event) => {
      // Only a box of the tree's panel moves rows under its names: the sidebar itself, or the menu's tree box
      if (
        event.target instanceof Element &&
        event.target.closest(TREE_PANEL) !== null
      ) {
        markCutRows()
      }
    },
    { capture: true, passive: true, signal: listeners.signal },
  )
  browserWindow.addEventListener('resize', markCutRows, {
    signal: listeners.signal,
  })
  document.addEventListener(
    BEFORE_SWAP_EVENT,
    () => {
      placeOfLeavingTree = placeOfTree(document)
    },
    { signal: listeners.signal },
  )
  document.addEventListener(
    AFTER_SWAP_EVENT,
    () => {
      // The page that left had its tree in view: the rows stand where they stood, then a row out of view is brought in
      if (placeOfLeavingTree) {
        keepRowsWhereTheyStood(document, placeOfLeavingTree)
      }
      placeOfLeavingTree = null
      revealCurrentRow(document)
      markRowsCutByNames(document)
    },
    { signal: listeners.signal },
  )
  document.addEventListener(
    'toggle',
    (event) => {
      const group = event.target
      // A group that closed under the reader's press
      if (
        group instanceof HTMLDetailsElement &&
        !group.open &&
        group.closest(TREE_PANEL)
      ) {
        keepNameInView(group)
      }
      // A group that opens or closes moves the rows under it
      if (group instanceof HTMLDetailsElement && group.closest(TREE_PANEL)) {
        markCutRows()
      }
    },
    { capture: true, signal: listeners.signal },
  )
  return (): void => {
    listeners.abort()
    // A marking still asked for goes with the listeners
    if (markFrame !== null) {
      browserWindow.cancelAnimationFrame(markFrame)
    }
  }
}
