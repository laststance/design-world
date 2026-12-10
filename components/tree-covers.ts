/** The name of an open group of the page tree, which sticks while the group's rows scroll under it and draws the cover. */
const OPEN_GROUP_NAME =
  '[data-blume-nav-tree] details[open] > summary.blume-nav-summary'

/** The lists of the first level of each copy of the tree: the sidebar's and the menu's. Every row lies inside one. */
const TREE_LISTS = '[data-blume-nav-tree] > div > ul, [data-menu-tree] > ul'

/** The mark that names a group's cover in the style sheet the script writes. */
const COVER_MARK = 'treeCover'

/** The mark of the style element in the page's head that holds the covers' keyframes. */
const COVERS_STYLE_MARK = 'data-tree-covers'

/** The Astro router's event that fires once a new page's document has replaced the old one. */
const AFTER_SWAP_EVENT = 'astro:after-swap'

/** The mark of a stuck name while the pointer lies on its cover and not on the name itself: the name takes no shade. */
const POINTER_ON_COVER = 'data-pointer-on-cover'

/** The page tree's panel, the sidebar from 64rem and the menu below it, whose boxes scroll the tree. */
const TREE_PANEL = '[data-blume-nav-drawer]'

/** The properties whose transition moves a box of the tree: the menu's tree box comes down 8px as the menu opens. */
const MOVING_PROPERTIES = new Set(['translate', 'transform'])

/** How many decimals a keyframe's place keeps, in percent of the scroll: a ten-thousandth is under a hundredth of a pixel. */
const OFFSET_DECIMALS = 4

/** Where a row of the page tree stands in the content of the box that scrolls it, in px. */
interface RowPlace {
  /** How far below the top of the box's content the row begins. */
  readonly top: number
  /** How high the row is. */
  readonly height: number
  /** How far below the row's top its words begin. */
  readonly wordsOffset: number
}

/**
 * A stretch of the scroll, in px of the box's `scrollTop`, over which the foot of a group's stuck names crosses one of
 * its rows: from the moment the foot reaches the row's words until the whole row has gone under the names.
 */
interface CutStretch {
  /** The scroll at which the foot reaches the row's words. */
  readonly from: number
  /** The scroll at which the row's foot reaches the names' foot. */
  readonly to: number
  /** How much of the row shows below the names' foot when the stretch begins. */
  readonly shownAtFrom: number
}

/**
 * Works out over which stretch of the scroll the foot of a group's stuck names would cut a row through its words, so
 * that the row's cover is drawn over that stretch and no other.
 *
 * {@link treeCoversStyle} calls it for every row of every open group of the drawn tree.
 *
 * @param row - Where the row stands in the content of the box that scrolls it.
 * @param foot - How far below the box's top the stuck names end, for this row's group.
 * @returns The stretch of the scroll over which the names' foot lies across the row's words or below them.
 *
 * @example
 * ```ts
 * cutStretchOf({ top: 2575, height: 40, wordsOffset: 10 }, 80) // => { from: 2505, to: 2535, shownAtFrom: 30 }
 * ```
 */
export function cutStretchOf(row: RowPlace, foot: number): CutStretch {
  return {
    from: row.top + row.wordsOffset - foot,
    to: row.top + row.height - foot,
    shownAtFrom: row.height - row.wordsOffset,
  }
}

/**
 * Writes the keyframes of a group's cover on the scroll of the box that holds the tree: over each stretch of the scroll
 * in which a row of the group is cut by the names' foot, the cover reaches from the foot to the row's own foot, so that
 * the part of the row the names leave is not drawn; everywhere else it has no height. The cover follows the row's foot
 * as the content does, and it starts and stops at once, never by a fade.
 *
 * {@link treeCoversStyle} calls it once for each open group, whenever the tree is laid out anew.
 *
 * @param stretches - The group's cut stretches, in any order.
 * @param scrollLength - The length of the scroll the keyframes span, from 0 (the box's `scrollHeight`).
 * @param coverHeight - The height of the cover at a scale of 1.
 * @returns The body of an `@keyframes` rule, whose places are percents of `scrollLength`.
 *
 * @example
 * ```ts
 * coverKeyframes([{ from: 100, to: 130, shownAtFrom: 30 }], 1000, 40)
 * // => '0%{transform:scaleY(0);animation-timing-function:step-end}10.0000%{transform:scaleY(0.75);…'
 * ```
 */
export function coverKeyframes(
  stretches: readonly CutStretch[],
  scrollLength: number,
  coverHeight: number,
): string {
  const percentOf = (scroll: number): string =>
    `${((Math.min(scroll, scrollLength) / scrollLength) * 100).toFixed(OFFSET_DECIMALS)}%`
  const ordered = stretches
    .filter((stretch) => stretch.to > 0)
    .toSorted((first, second) => first.from - second.from)
  let frames = '0%{transform:scaleY(0);animation-timing-function:step-end}'
  // Each stretch: the cover appears at once at its start and shrinks with the row's foot to nothing at its end
  for (const { from, to, shownAtFrom } of ordered) {
    const start = Math.max(from, 0)
    const shownAtStart = shownAtFrom - (start - from)
    frames += `${percentOf(start)}{transform:scaleY(${(shownAtStart / coverHeight).toFixed(OFFSET_DECIMALS)});animation-timing-function:linear}`
    frames += `${percentOf(to)}{transform:scaleY(0);animation-timing-function:step-end}`
  }
  return `${frames}100%{transform:scaleY(0)}`
}

/**
 * Finds the box whose scroll moves a name and its rows: the nearest box that clips what overflows it and can scroll,
 * which is the box a sticky name sticks in and the box a `scroll(nearest)` timeline follows.
 *
 * @param element - A name of the tree.
 * @returns The box, or `null` when none holds the name.
 */
function scrollContainerOf(element: Element): Element | null {
  // Walk up to the first box whose overflow makes it a scroll container
  for (let box = element.parentElement; box !== null; box = box.parentElement) {
    // `auto`, `scroll` and `hidden` make a box that scrolls its content; `visible` and `clip` scroll nothing
    if (
      /^(?:auto|scroll|hidden|overlay)$/u.test(getComputedStyle(box).overflowY)
    ) {
      return box
    }
  }
  return null
}

/**
 * Measures where a row's words begin below its top: a page's link holds its words itself, and a group's name holds
 * them in its first part, beside the chevron.
 *
 * @param row - A link or a group's name of the tree.
 * @returns The distance in px.
 */
function wordsOffsetOf(row: Element): number {
  const words = row.tagName === 'SUMMARY' ? (row.firstElementChild ?? row) : row
  const range = row.ownerDocument.createRange()
  range.selectNodeContents(words)
  return range.getBoundingClientRect().top - row.getBoundingClientRect().top
}

/**
 * Lists where the rows of one open group stand, the group's own rows and not those of a group inside it: its links,
 * the names of its closed groups, and, for each of its open groups, the place its name takes as the end of that group
 * pushes it up under this group's names.
 *
 * @param group - The open group.
 * @param contentTopOf - Turns a place in the window into a place in the content of the box that scrolls the tree.
 * @returns The rows' places.
 */
function rowPlacesOf(
  group: HTMLDetailsElement,
  contentTopOf: (windowTop: number) => number,
): RowPlace[] {
  const isOwnRow = (row: Element): boolean =>
    row.parentElement?.closest('details') === group
  const links = [...group.querySelectorAll('a.blume-nav-link')].filter(
    (link) => link.closest('details') === group,
  )
  const closedNames = [
    ...group.querySelectorAll('details:not([open]) > summary'),
  ].filter((name) => isOwnRow(name.parentElement ?? name))
  const places = [...links, ...closedNames]
    .map((row) => ({ row, box: row.getBoundingClientRect() }))
    .filter(({ box }) => box.height > 0)
    .map(({ row, box }) => ({
      top: contentTopOf(box.top),
      height: box.height,
      wordsOffset: wordsOffsetOf(row),
    }))
  // Each open group inside: its name sticks under this group's names until the group's end pushes it up under them
  for (const inner of group.querySelectorAll('details[open]')) {
    const name = inner.querySelector(':scope > summary')
    // Only a group of this group's own list, with a name
    if (!isOwnRow(inner) || !name) {
      continue
    }
    const height = name.getBoundingClientRect().height
    places.push({
      top: contentTopOf(inner.getBoundingClientRect().bottom) - height,
      height,
      wordsOffset: wordsOffsetOf(name),
    })
  }
  return places
}

/**
 * Writes the style sheet of the covers of the page tree: for each open group of the drawn tree, the keyframes of the
 * cover its stuck name draws under itself on the scroll of the box that holds it (`components/page-tree.css`), worked
 * out from where the group's rows stand. It marks each such name with the number its rules use.
 *
 * {@link writeTreeCovers} calls it.
 *
 * @param root - The document that holds the tree.
 * @returns The style sheet's text: empty when no tree is drawn.
 */
function treeCoversStyle(root: Document): string {
  let text = ''
  let count = 0
  // Each open group whose name is drawn
  for (const name of root.querySelectorAll<HTMLElement>(OPEN_GROUP_NAME)) {
    const group = name.parentElement
    const box = scrollContainerOf(name)
    // A copy of the tree that is not drawn, a name that does not stick, or one that no box holds, has nothing to cover
    if (
      !(group instanceof HTMLDetailsElement) ||
      !box ||
      name.getClientRects().length === 0 ||
      getComputedStyle(name).position !== 'sticky'
    ) {
      delete name.dataset[COVER_MARK]
      continue
    }
    const boxTop = box.getBoundingClientRect().top + box.clientTop
    // The cover is as high as its name at a scale of 1 (`page-tree.css`), and starts at the name's foot
    const coverHeight = name.getBoundingClientRect().height
    const foot = Number.parseFloat(getComputedStyle(name).top) + coverHeight
    const stretches = rowPlacesOf(
      group,
      (windowTop) => windowTop - boxTop + box.scrollTop,
    ).map((row) => cutStretchOf(row, foot))
    count += 1
    name.dataset[COVER_MARK] = String(count)
    text +=
      `[data-tree-cover="${String(count)}"]::after{animation-name:tree-cover-${String(count)};` +
      `animation-range:0px ${String(box.scrollHeight)}px}` +
      `@keyframes tree-cover-${String(count)}{${coverKeyframes(stretches, box.scrollHeight, coverHeight)}}`
  }
  return text
}

/**
 * Writes the covers' keyframes into the style element of the page's head that holds them, which it adds when the page
 * has none (a page that loads, and a page the router swaps in: the router takes away what the next page's head lacks),
 * and leaves the element as it is when the tree has not moved, so that the covers' animations go on as they were.
 *
 * The inline line right after the tree's markup ({@link TREE_COVERS_LINE}) calls it before the first paint, since the
 * tree is scrolled to the page's row as it is parsed; {@link installTreeCovers} calls it after the router swaps a page
 * in and whenever a list of the tree changes size (a group opens or closes, its rows arrive, the menu opens, the
 * window's width or pointer changes).
 *
 * @param page - The document that holds the tree.
 *
 * @example
 * ```ts
 * writeTreeCovers(document)
 * ```
 */
export function writeTreeCovers(page: Document): void {
  const text = treeCoversStyle(page)
  let element = page.head.querySelector(`style[${COVERS_STYLE_MARK}]`)
  // A page without the element gets one
  if (!element) {
    element = page.createElement('style')
    element.setAttribute(COVERS_STYLE_MARK, '')
    page.head.append(element)
  }
  // Only keyframes that changed are written again
  if (element.textContent !== text) {
    element.textContent = text
  }
}

/** The constants the inline line declares, since the functions it carries read them. */
const LINE_CONSTANTS = {
  OPEN_GROUP_NAME,
  COVER_MARK,
  COVERS_STYLE_MARK,
  OFFSET_DECIMALS,
}

/**
 * The inline script right after each copy of the tree's markup (`SiteNavTree.astro`): {@link writeTreeCovers} with
 * the functions and constants it reads, applied to the page as it is parsed. Blume's own inline script scrolls the
 * tree to the page's row there, before the first paint, and a module script runs only once the page is parsed: the
 * covers written by it alone left a row cut under the names for the first frames of a page in WebKit. The keyframes do
 * not depend on where the tree is scrolled, only on where its rows stand, so the line may run before Blume's.
 */
export const TREE_COVERS_LINE = [
  '(() => {',
  ...Object.entries(LINE_CONSTANTS).map(
    ([name, value]) => `const ${name} = ${JSON.stringify(value)}`,
  ),
  ...[
    cutStretchOf,
    coverKeyframes,
    scrollContainerOf,
    wordsOffsetOf,
    rowPlacesOf,
    treeCoversStyle,
    writeTreeCovers,
  ].map(String),
  'writeTreeCovers(document)',
  '})()',
].join('\n')

/**
 * Tells whether a pointer's event lies on the cover under a stuck name rather than on the name itself: the cover is
 * the name's own part, so the name is the event's target there, and the event lies below the name's box.
 *
 * @param event - A pointer's event.
 * @returns Whether the event lies on a cover.
 */
function isOnACover(event: MouseEvent): boolean {
  const name =
    event.target instanceof Element
      ? event.target.closest(OPEN_GROUP_NAME)
      : null
  return name !== null && event.clientY >= name.getBoundingClientRect().bottom
}

/**
 * Keeps the page tree's covers in step with the tree: writes their keyframes now, after each change of page, whenever a
 * list of the tree changes size, and once a box of the tree has come to rest after a transition that moved it (the
 * menu's tree box comes down 8px as it opens, and a box measured on its way puts every cover 8px off); and keeps the
 * band a cover draws no part of the name above it, so that a press there opens and closes nothing, takes no focus, and
 * the pointer there gives the name no shade, whether the pointer moved onto the band or the tree scrolled a cover under
 * a pointer at rest.
 *
 * {@link installTreeScroll} calls it once per page load.
 *
 * @param browserWindow - The window whose document holds the tree.
 * @param signal - Ends every listener and the observer.
 *
 * @example
 * ```ts
 * installTreeCovers(window, listeners.signal)
 * ```
 */
export function installTreeCovers(
  browserWindow: Window,
  signal: AbortSignal,
): void {
  const { document } = browserWindow
  const write = (): void => {
    writeTreeCovers(document)
  }
  const observer = new ResizeObserver(write)
  const observeLists = (): void => {
    observer.disconnect()
    // Each list of the first level: a group that opens or closes anywhere in the copy changes its size
    for (const list of document.querySelectorAll(TREE_LISTS)) {
      observer.observe(list)
    }
  }
  observeLists()
  write()
  document.addEventListener(
    AFTER_SWAP_EVENT,
    () => {
      observeLists()
      write()
    },
    { signal },
  )
  signal.addEventListener('abort', () => {
    observer.disconnect()
  })
  document.addEventListener(
    'transitionend',
    (event) => {
      // A box of the tree that a transition moved stands where its rows are measured from only once it has stopped
      if (
        MOVING_PROPERTIES.has(event.propertyName) &&
        event.target instanceof Element &&
        event.target.closest(TREE_PANEL) !== null
      ) {
        write()
      }
    },
    { capture: true, signal },
  )
  document.addEventListener(
    'click',
    (event) => {
      // A press of a pointer on a cover opens and closes nothing (a key's press has no place, and is the name's)
      if (event.detail > 0 && isOnACover(event)) {
        event.preventDefault()
      }
    },
    { capture: true, signal },
  )
  document.addEventListener(
    'mousedown',
    (event) => {
      // Nor does it give the name the focus
      if (isOnACover(event)) {
        event.preventDefault()
      }
    },
    { capture: true, signal },
  )
  /** Where the pointer last stood in the window; `null` until it moves. */
  let pointer: { readonly x: number; readonly y: number } | null = null
  /** The name whose cover the pointer lies on, which carries the mark; `null` when there is none. */
  let markedName: Element | null = null
  const markNameUnder = (hit: Element | null, pointerY: number): void => {
    const name = hit?.closest(OPEN_GROUP_NAME) ?? null
    const coveredName =
      name !== null && pointerY >= name.getBoundingClientRect().bottom
        ? name
        : null
    // The mark moves only when the name whose cover the pointer is on changes
    if (coveredName !== markedName) {
      markedName?.removeAttribute(POINTER_ON_COVER)
      coveredName?.setAttribute(POINTER_ON_COVER, '')
      markedName = coveredName
    }
  }
  document.addEventListener(
    'pointermove',
    (event) => {
      pointer = { x: event.clientX, y: event.clientY }
      markNameUnder(
        event.target instanceof Element ? event.target : null,
        event.clientY,
      )
    },
    { capture: true, passive: true, signal },
  )
  document.addEventListener(
    'scroll',
    (event) => {
      // A box of the tree that scrolled under a pointer at rest may have brought a cover under it, or taken one away
      if (
        pointer !== null &&
        event.target instanceof Element &&
        event.target.closest(TREE_PANEL) !== null
      ) {
        markNameUnder(
          document.elementFromPoint(pointer.x, pointer.y),
          pointer.y,
        )
      }
    },
    { capture: true, passive: true, signal },
  )
}
