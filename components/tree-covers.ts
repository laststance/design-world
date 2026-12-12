/** The name of an open group of the page tree, which sticks while the group's rows scroll under it and draws the cover. */
const OPEN_GROUP_NAME =
  '[data-blume-nav-tree] details[open] > summary.blume-nav-summary'

/**
 * What the covers are measured from, whose sizes are watched: the lists of the first level of each copy of the tree (the
 * sidebar's and the menu's; every row lies inside one, and a group that opens or closes changes their size), and the
 * boxes that can scroll the tree (the panel, and the menu's tree box), one of which a change of the window's height
 * alone can hand the scroll to (`theme.css`: under 36rem wide and 30rem high the whole menu scrolls).
 */
const MEASURED_BOXES =
  '[data-blume-nav-tree] > div > ul, [data-menu-tree] > ul, [data-blume-nav-drawer], [data-menu-tree]'

/** The mark that names a group's cover in the style sheet the script writes. */
const COVER_MARK = 'treeCover'

/**
 * The rows of the first level of each copy of the tree, which stand under no name and go out at the top edge of the box
 * that scrolls the tree: the links and the groups' names of the sidebar's first list and of the menu's.
 */
const FIRST_LEVEL_ROW = [
  '[data-blume-nav-tree] > div > ul > li > a.blume-nav-link',
  '[data-blume-nav-tree] > div > ul > li > details > summary.blume-nav-summary',
  '[data-menu-tree] > ul > li > a.blume-nav-link',
  '[data-menu-tree] > ul > li > details > summary.blume-nav-summary',
].join(', ')

/**
 * A row of an open group, which its group's stuck name covers while the names' foot lies across it: a link, or the name
 * of a closed group inside it.
 */
const GROUP_ROW = [
  '[data-blume-nav-tree] details[open] a.blume-nav-link',
  '[data-blume-nav-tree] details[open] details:not([open]) > summary.blume-nav-summary',
].join(', ')

/** The mark that names the cover a row of the first level draws over itself, in the style sheet the script writes. */
const EDGE_MARK = 'treeEdgeCover'

/** The mark of the style element in the page's head that holds the covers' keyframes. */
const COVERS_STYLE_MARK = 'data-tree-covers'

/** The Astro router's event that fires once a new page's document has replaced the old one. */
const AFTER_SWAP_EVENT = 'astro:after-swap'

/** The mark of a stuck name while the pointer lies on its cover and not on the name itself: the name takes no shade. */
const POINTER_ON_COVER = 'data-pointer-on-cover'

/**
 * The mark of a stuck name's cover while a scroll of the box has taken the name away from the box's top, until the next
 * frame: a cover's height follows the box's scroll from the next frame on, and a script that scrolls the tree and reads
 * the page in the same task (the tests' measure of a hit area) would meet the cover of the place the tree had.
 */
const COVER_PAUSED = 'data-tree-cover-paused'

/** The page tree's panel, the sidebar from 64rem and the menu below it, whose boxes scroll the tree. */
const TREE_PANEL = '[data-blume-nav-drawer]'

/**
 * The entry stage's view while its frame loads the specimen page (`data-phase` of `features/entry/stage/StageView.tsx`).
 * Firefox lays out every document of the tab, the loading frame's too, before each turn of any `ResizeObserver` of the
 * page, and so laid the specimen page out before its style sheet had loaded (#542, #776): no observer of the page's sizes
 * runs meanwhile (`DESIGN.md`, "The stage").
 */
const LOADING_STAGE = '.stage-view[data-phase="loading"]'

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
 * Turns a place of the scroll into the place of a keyframe: a percent of the scroll the keyframes span.
 *
 * {@link coverKeyframes} and {@link edgeCoverKeyframes} call it for each keyframe they write.
 *
 * @param scroll - The place of the scroll, in px of the box's `scrollTop`.
 * @param scrollLength - The length of the scroll the keyframes span, from 0 (the box's `scrollHeight`).
 * @returns The keyframe's place, no further than the end of the scroll.
 *
 * @example
 * ```ts
 * keyframePlaceOf(100, 1000) // => '10.0000%'
 * ```
 */
function keyframePlaceOf(scroll: number, scrollLength: number): string {
  return `${((Math.min(scroll, scrollLength) / scrollLength) * 100).toFixed(OFFSET_DECIMALS)}%`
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
    keyframePlaceOf(scroll, scrollLength)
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
 * Writes the keyframes of the cover a row of the first level draws over itself on the scroll of the box that holds the
 * tree: over the stretch in which the box's top edge cuts the row, the cover is the whole row, and everywhere else it has
 * no height. The box clips the part above its edge, so the reader sees the cover from the edge down to the row's foot,
 * as a cover that followed the edge would show; but its own top stands at the row's top, as far above the edge as the
 * row has gone, never at the edge itself. A cover as tall as the part under the edge left the words in the box's first
 * line of pixels whenever the rows stood a fraction of a pixel off the place its height was worked out for, as Chromium
 * draws a tree that a finger or a wheel left between two whole pixels: "Decisions" showed the foot of its letters under
 * the menu's sections while the finger rested (#901).
 *
 * {@link edgeCoversStyle} calls it once for each row of the first level, whenever the tree is laid out anew.
 *
 * @param stretch - The stretch of the scroll in which the box's edge cuts the row ({@link cutStretchOf} at a foot of 0).
 * @param scrollLength - The length of the scroll the keyframes span, from 0 (the box's `scrollHeight`).
 * @returns The body of an `@keyframes` rule, whose places are percents of `scrollLength`.
 *
 * @example
 * ```ts
 * edgeCoverKeyframes({ from: 96, to: 126, shownAtFrom: 30 }, 4000)
 * // => '0%{transform:scaleY(0);animation-timing-function:step-end}2.4000%{transform:scaleY(1);…'
 * ```
 */
export function edgeCoverKeyframes(
  stretch: CutStretch,
  scrollLength: number,
): string {
  const none = '0%{transform:scaleY(0);animation-timing-function:step-end}'
  // A row that has gone past the edge before the scroll can begin is never cut
  if (stretch.to <= 0) {
    return `${none}100%{transform:scaleY(0)}`
  }
  return (
    `${none}${keyframePlaceOf(Math.max(stretch.from, 0), scrollLength)}{transform:scaleY(1);animation-timing-function:step-end}` +
    `${keyframePlaceOf(stretch.to, scrollLength)}{transform:scaleY(0);animation-timing-function:step-end}100%{transform:scaleY(0)}`
  )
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
 * Works out where a row of the first level stands where the top edge of its box can cut it: a link and a closed group's
 * name where they stand, an open group's name where the end of its group pushes it up, since until then it sticks at
 * the box's top.
 *
 * @param row - A link or a group's name of the first level.
 * @param contentTopOf - Turns a place in the window into a place in the content of the box that scrolls the tree.
 * @returns The row's place.
 */
function edgePlaceOf(
  row: Element,
  contentTopOf: (windowTop: number) => number,
): RowPlace {
  const height = row.getBoundingClientRect().height
  const group = row.parentElement
  const isOpenGroupName =
    row.tagName === 'SUMMARY' &&
    group instanceof HTMLDetailsElement &&
    group.open
  return {
    top: isOpenGroupName
      ? contentTopOf(group.getBoundingClientRect().bottom) - height
      : contentTopOf(row.getBoundingClientRect().top),
    height,
    wordsOffset: wordsOffsetOf(row),
  }
}

/**
 * Writes the style sheet of the covers that the rows of the first level draw over themselves: each row's keyframes on
 * the scroll of the box that holds it, over the stretch in which the box's top edge cuts it (no name stands above such
 * a row), the whole row, which the box clips at its edge. It marks each such row with the number its rules use.
 *
 * {@link writeTreeCovers} calls it.
 *
 * @param root - The document that holds the tree.
 * @returns The style sheet's text: empty when no tree is drawn.
 */
function edgeCoversStyle(root: Document): string {
  let text = ''
  let count = 0
  // Each row of the first level
  for (const row of root.querySelectorAll<HTMLElement>(FIRST_LEVEL_ROW)) {
    const box = scrollContainerOf(row)
    // A row of a copy that is not drawn, or that no box holds, has nothing to cover
    if (!box || row.getClientRects().length === 0) {
      delete row.dataset[EDGE_MARK]
      continue
    }
    const boxTop = box.getBoundingClientRect().top + box.clientTop
    const place = edgePlaceOf(
      row,
      (windowTop) => windowTop - boxTop + box.scrollTop,
    )
    const part = row.tagName === 'SUMMARY' ? 'before' : 'after'
    count += 1
    row.dataset[EDGE_MARK] = String(count)
    text +=
      `[data-tree-edge-cover="${String(count)}"]::${part}{animation-name:tree-edge-cover-${String(count)};` +
      `animation-range:0px ${String(box.scrollHeight)}px}` +
      `@keyframes tree-edge-cover-${String(count)}{${edgeCoverKeyframes(cutStretchOf(place, 0), box.scrollHeight)}}`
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
  const text = treeCoversStyle(page) + edgeCoversStyle(page)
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
  FIRST_LEVEL_ROW,
  EDGE_MARK,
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
    keyframePlaceOf,
    coverKeyframes,
    edgeCoverKeyframes,
    scrollContainerOf,
    wordsOffsetOf,
    rowPlacesOf,
    treeCoversStyle,
    edgePlaceOf,
    edgeCoversStyle,
    writeTreeCovers,
  ].map(String),
  'writeTreeCovers(document)',
  '})()',
].join('\n')

/**
 * Tells whether a row of an open group lies under its group's cover: its stuck name's foot lies across the row's words
 * or below them, as {@link cutStretchOf} has it for the keyframes. It reads where the row stands now, so that it holds in
 * the frame of a scroll too, before the browser has drawn the cover there: WebKit moves a cover with the scroll only from
 * the next frame on, and a press in that frame reached the hidden row (#773).
 *
 * @param row - A link or a closed group's name of an open group.
 * @returns Whether the row's group's stuck name covers it.
 */
function isUnderItsGroupsCover(row: Element): boolean {
  const group = (
    row.tagName === 'SUMMARY' ? row.parentElement?.parentElement : row
  )?.closest('details[open]')
  const name = group?.querySelector(':scope > summary.blume-nav-summary')
  const box = name ? scrollContainerOf(name) : null
  // A row whose group has no name that sticks, or no box that scrolls it, is covered by nothing
  if (!name || !box || getComputedStyle(name).position !== 'sticky') {
    return false
  }
  const foot =
    box.getBoundingClientRect().top +
    box.clientTop +
    Number.parseFloat(getComputedStyle(name).top) +
    name.getBoundingClientRect().height
  const rowBox = row.getBoundingClientRect()
  return rowBox.top + wordsOffsetOf(row) < foot && rowBox.bottom > foot
}

/**
 * Tells whether a row of the first level lies under its own cover: the top edge of the box that scrolls it has reached
 * its words and not yet passed its foot.
 *
 * @param row - A link or a group's name of the first level.
 * @returns Whether the row's own cover hides it.
 */
function isCutByItsBoxEdge(row: Element): boolean {
  const box = scrollContainerOf(row)
  // A row that no box scrolls has no edge to cut it
  if (box === null) {
    return false
  }
  const edge = box.getBoundingClientRect().top + box.clientTop
  const rowBox = row.getBoundingClientRect()
  return rowBox.top + wordsOffsetOf(row) < edge && rowBox.bottom > edge
}

/**
 * Tells whether a pointer's event lies on a cover: the band under a stuck name (the name's own part, so the name is the
 * event's target there, and the event lies below the name's box), a row of an open group that its group's cover hides
 * ({@link isUnderItsGroupsCover}), or a row of the first level that the top edge of its box cuts, which its own cover
 * hides whole ({@link isCutByItsBoxEdge}). A row that has the keyboard is drawn above the names and its cover.
 *
 * @param event - A pointer's event.
 * @returns Whether the event lies on a cover.
 */
function isOnACover(event: MouseEvent): boolean {
  const target = event.target instanceof Element ? event.target : null
  // A press on no element lies on no cover
  if (target === null) {
    return false
  }
  const name = target.closest(OPEN_GROUP_NAME)
  // Under a stuck name, the band below the name's box is its cover
  if (name !== null && event.clientY >= name.getBoundingClientRect().bottom) {
    return true
  }
  const groupRow = target.closest(GROUP_ROW)
  // A row of an open group is hidden while its group's names cut it
  if (groupRow !== null) {
    return (
      !groupRow.matches(':focus-visible') && isUnderItsGroupsCover(groupRow)
    )
  }
  const row = target.closest(FIRST_LEVEL_ROW)
  // Only a row of the first level that has no keyboard on it draws a cover of its own
  return (
    row !== null && !row.matches(':focus-visible') && isCutByItsBoxEdge(row)
  )
}

/**
 * Marks the cover of each open group's name that does not stick at its place in its box, so that it is no cover until
 * the next frame: a scroll moves the name at once, and the cover's height, which follows the box's scroll timeline,
 * only from the next frame on, so that a name a script's scroll took away from the box's top would carry the height of
 * the place the tree had over the rows under it. A name that sticks keeps its cover, which is right within a frame.
 *
 * @param page - The document that holds the tree.
 */
function pauseCoversOfNamesNotStuck(page: Document): void {
  // Each name that draws a cover
  for (const name of page.querySelectorAll(`[data-tree-cover]`)) {
    const box = scrollContainerOf(name)
    const stuckTop =
      (box?.getBoundingClientRect().top ?? 0) +
      (box?.clientTop ?? 0) +
      Number.parseFloat(getComputedStyle(name).top)
    // A name away from the place it sticks at has no rows under it that the names cut
    if (Math.abs(name.getBoundingClientRect().top - stuckTop) > 0.5) {
      name.setAttribute(COVER_PAUSED, '')
    }
  }
}

/**
 * Keeps the page tree's covers in step with the tree: writes their keyframes now, after each change of page, whenever a
 * list of the tree or a box that can scroll it changes size, once the page's faces have loaded, and once a box of the
 * tree has come to rest after a transition that moved it (the
 * menu's tree box comes down 8px as it opens, and a box measured on its way puts every cover 8px off); and keeps the
 * band a cover draws no part of the name above it, so that a press there opens and closes nothing, takes no focus, and
 * the pointer there gives the name no shade, whether the pointer moved onto the band or the tree scrolled a cover under
 * a pointer at rest. On a scroll of the tree, until the next frame, the cover of a name that the scroll took away from
 * the box's top is no cover ({@link pauseCoversOfNamesNotStuck}). While the entry stage's frame loads its specimen page
 * no size is followed ({@link LOADING_STAGE} says why): a group that opens or shuts, the rows a fragment brings and a
 * change of the window's size write the keyframes meanwhile, and the observer, given the boxes again once the frame has
 * loaded, reports their sizes at once, so that the keyframes are written anew.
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
  // While no size is followed, a change of the tree itself writes the covers anew: a group that opens or shuts, and the
  // rows that a fragment brings into it (a mutation observer is no part of a rendering's turn, which lays out the frames)
  const treeChanges = new MutationObserver(write)
  /** Whether the stage's frame loads its page, while no size is followed. */
  let isHeld = false
  const observeBoxes = (): void => {
    observer.disconnect()
    treeChanges.disconnect()
    isHeld = document.querySelector(LOADING_STAGE) !== null
    // While a frame loads its page the tree's own changes are followed, and no size is
    if (isHeld) {
      // Each panel that holds a copy of the tree
      for (const panel of document.querySelectorAll(TREE_PANEL)) {
        treeChanges.observe(panel, {
          attributeFilter: ['open'],
          childList: true,
          subtree: true,
        })
      }
      return
    }
    // Each list of the first level and each box that can scroll the tree
    for (const box of document.querySelectorAll(MEASURED_BOXES)) {
      observer.observe(box)
    }
  }
  observeBoxes()
  write()
  // The stage's view says by its phase when its frame starts and ends loading, on the router's new pages too
  const phases = new MutationObserver(() => {
    // Only a frame that starts or ends loading changes what is followed
    if ((document.querySelector(LOADING_STAGE) !== null) !== isHeld) {
      observeBoxes()
    }
  })
  phases.observe(document, { attributeFilter: ['data-phase'], subtree: true })
  document.addEventListener(
    AFTER_SWAP_EVENT,
    () => {
      observeBoxes()
      write()
    },
    { signal },
  )
  signal.addEventListener('abort', () => {
    observer.disconnect()
    treeChanges.disconnect()
    phases.disconnect()
  })
  browserWindow.addEventListener(
    'resize',
    () => {
      // A window that changes its size changes the boxes that scroll the tree, which no observer follows meanwhile
      if (isHeld) {
        write()
      }
    },
    { signal },
  )
  // A face that arrives late moves the rows' words within their rows by a pixel or so, and no size with them
  document.fonts.addEventListener('loadingdone', write, { signal })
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
  /** Whether the frame that resumes the covers and marks the name under the pointer has been asked for. */
  let isFrameAsked = false
  document.addEventListener(
    'scroll',
    (event) => {
      // Only a box of the tree moves its rows under the names
      if (
        !(event.target instanceof Element) ||
        event.target.closest(TREE_PANEL) === null
      ) {
        return
      }
      pauseCoversOfNamesNotStuck(document)
      // One frame for however many scrolls come before it
      if (isFrameAsked) {
        return
      }
      isFrameAsked = true
      browserWindow.requestAnimationFrame(() => {
        isFrameAsked = false
        // The covers follow the scroll from this frame on
        for (const name of document.querySelectorAll(`[${COVER_PAUSED}]`)) {
          name.removeAttribute(COVER_PAUSED)
        }
        // A scroll under a pointer at rest may have brought a cover under it, or taken one away
        if (pointer !== null) {
          markNameUnder(
            document.elementFromPoint(pointer.x, pointer.y),
            pointer.y,
          )
        }
      })
    },
    { capture: true, passive: true, signal },
  )
}
