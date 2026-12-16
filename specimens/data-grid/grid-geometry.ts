/**
 * Where things stand in the grid's scroller, in CSS pixels: which rows are drawn for a scroll position, how far to
 * scroll to show a cell the keyboard moved to, and how wide the columns are together. The grid draws only the rows
 * near the screen (there are 240 records), so the arithmetic of that window and of the scroll that follows the focus
 * lives here as plain numbers, tested without a browser.
 */
import {
  DEFAULT_WIDTHS_PX,
  EDGE_FADE_WIDTH_PX,
  HEADER_HEIGHT_PX,
  MIN_COLUMN_WIDTH_PX,
  OVERSCAN_ROWS,
  ROW_HEIGHT_PX,
  SELECT_WIDTH_PX,
} from './columns.ts'
import type { ColumnDefinition, ColumnId, GridColumnId } from './columns.ts'

/** A run of rows by their 0-based place among the records shown: from `start` up to, and not including, `end`. */
interface RowWindow {
  readonly start: number
  readonly end: number
}

/**
 * Works out which rows a scroll position shows, with a few more on each side so that a scroll shows no gap.
 *
 * The grid calls it at every scroll and every change of its height.
 *
 * @param scrollTop - How far the scroller is scrolled down.
 * @param viewportHeight - The scroller's height, the sticky header included.
 * @param rowCount - How many records are shown.
 * @returns The window.
 *
 * @example
 * ```ts
 * rowWindow(0, 416, 240) // => { start: 0, end: 13 }
 * ```
 */
export function rowWindow(
  scrollTop: number,
  viewportHeight: number,
  rowCount: number,
): RowWindow {
  const bodyHeight = Math.max(viewportHeight - HEADER_HEIGHT_PX, 0)
  const first = Math.floor(scrollTop / ROW_HEIGHT_PX) - OVERSCAN_ROWS
  const last =
    Math.ceil((scrollTop + bodyHeight) / ROW_HEIGHT_PX) + OVERSCAN_ROWS
  return {
    start: Math.min(Math.max(first, 0), rowCount),
    end: Math.min(Math.max(last, 0), rowCount),
  }
}

/**
 * Lists the rows to draw: the window, and the row that holds the focus or an edit, wherever it is. A row that holds the
 * focus is always on the page, so that the grid's one Tab stop never goes away with a scroll.
 *
 * @param rows - The rows near the screen.
 * @param keep - The places of the rows that must be drawn whatever the scroll; `-1` for none.
 * @returns The places, in ascending order, each once.
 *
 * @example
 * ```ts
 * indexesToDraw({ start: 0, end: 3 }, [10, -1]) // => [0, 1, 2, 10]
 * ```
 */
export function indexesToDraw(
  rows: RowWindow,
  keep: readonly number[],
): number[] {
  const inWindow = Array.from(
    { length: Math.max(rows.end - rows.start, 0) },
    (_unused, offset) => rows.start + offset,
  )
  const extra = keep.filter(
    (place) => place >= 0 && (place < rows.start || place >= rows.end),
  )
  return [...new Set([...inWindow, ...extra])].toSorted(
    (first, second) => first - second,
  )
}

/**
 * Tells how far to scroll down so that a row is whole on screen under the sticky header.
 *
 * @param rowIndex - The row's 0-based place among the records shown.
 * @param scrollTop - How far the scroller is scrolled now.
 * @param viewportHeight - The scroller's height, the sticky header included.
 * @returns The scroll position that shows the row; the one it has when the row is on screen already.
 *
 * @example
 * ```ts
 * scrollTopToReveal(20, 0, 416) // => 552
 * ```
 */
export function scrollTopToReveal(
  rowIndex: number,
  scrollTop: number,
  viewportHeight: number,
): number {
  const rowTop = rowIndex * ROW_HEIGHT_PX
  const bodyHeight = Math.max(viewportHeight - HEADER_HEIGHT_PX, ROW_HEIGHT_PX)
  // A row above the first visible one scrolls up to the top of the body
  if (rowTop < scrollTop) {
    return rowTop
  }
  // A row below the last visible one scrolls down until its bottom meets the bottom of the scroller
  if (rowTop + ROW_HEIGHT_PX > scrollTop + bodyHeight) {
    return rowTop + ROW_HEIGHT_PX - bodyHeight
  }
  return scrollTop
}

/** What {@link scrollLeftToReveal} needs to know of a column and the scroller. */
interface ColumnPlace {
  /** The column's left edge in the scrolled content, in CSS pixels. */
  readonly left: number
  readonly width: number
  /** Whether the column is pinned: it never scrolls away, so there is nothing to reveal. */
  readonly isPinned: boolean
  readonly scrollLeft: number
  readonly viewportWidth: number
  /** How wide the pinned columns are together: what lies over the left edge of the scroller. */
  readonly pinnedWidth: number
  /** How wide everything the scroller holds is: it scrolls no further than its end. */
  readonly contentWidth: number
}

/**
 * Tells how far to scroll sideways so that a column is whole on screen beside the pinned ones, and clear of the fade at
 * the right edge ({@link EDGE_FADE_WIDTH_PX}) while more lies past it. At the end of the grid there is no fade, so the
 * last column stops at the edge. A column wider than the room between the pinned ones and the fade (a phone's grid, where
 * no column fits that room in the stage's 342px window) stops at the fade, so that its focus ring is never under it, and
 * its start lies under the pinned columns (#684: started where they end, its ring's far side lay under the fade).
 *
 * @param place - Where the column and the scroller stand.
 * @returns The scroll position that shows the column; the one it has when the column is on screen already.
 *
 * @example
 * ```ts
 * scrollLeftToReveal({ left: 1000, width: 100, isPinned: false, scrollLeft: 0, viewportWidth: 800, pinnedWidth: 268, contentWidth: 1226 }) // => 340
 * ```
 */
export function scrollLeftToReveal(place: ColumnPlace): number {
  // A pinned column is always on screen
  if (place.isPinned) {
    return place.scrollLeft
  }
  const isUnderPinned = place.left < place.scrollLeft + place.pinnedWidth
  const isUnderFade =
    place.left + place.width >
    place.scrollLeft + place.viewportWidth - EDGE_FADE_WIDTH_PX
  // A column on screen between the pinned ones and the fade needs no scroll
  if (!isUnderPinned && !isUnderFade) {
    return place.scrollLeft
  }
  // The scroll at which the column's left edge meets the pinned ones, and the one at which its right edge stands clear
  // of the fade
  const startClear = place.left - place.pinnedWidth
  const endClear =
    place.left + place.width + EDGE_FADE_WIDTH_PX - place.viewportWidth
  // A column under the pinned ones scrolls right until it meets them, unless its end would then lie under the fade; a
  // column under the fade or past the edge scrolls left until its end stands clear of the fade
  const target = isUnderPinned ? Math.max(startClear, endClear) : endClear
  // No further than the end of the grid, where no fade is drawn and the last column stops at the edge
  return Math.max(Math.min(target, place.contentWidth - place.viewportWidth), 0)
}

/** What {@link hasMoreToTheRight} needs to know of the scroller: its scroll and its two widths. */
interface SideScroll {
  /** How far the scroller is scrolled sideways. */
  readonly scrollLeft: number
  /** The width the scroller shows, without its border and its scroll bar. */
  readonly clientWidth: number
  /** The width of everything it holds. */
  readonly scrollWidth: number
}

/**
 * Tells whether columns lie past the scroller's right edge, so that the grid fades that edge (`DESIGN.md`, "A scroll area
 * shows that more lies beyond its edge"): a column that ends flush with the edge says nothing of the ones behind it. A
 * browser may scroll by a fraction of a pixel short of the end, so less than one pixel more is none.
 *
 * {@link useGridScroll} asks it at every scroll and every change of the scroller's width or of the columns'.
 *
 * @param scroll - The scroller's scroll and widths.
 * @returns Whether more of the grid lies to the right of what it shows.
 *
 * @example
 * ```ts
 * hasMoreToTheRight({ scrollLeft: 0, clientWidth: 918, scrollWidth: 1226 }) // => true
 * hasMoreToTheRight({ scrollLeft: 308, clientWidth: 918, scrollWidth: 1226 }) // => false
 * ```
 */
export function hasMoreToTheRight(scroll: SideScroll): boolean {
  return scroll.scrollLeft + scroll.clientWidth < scroll.scrollWidth - 1
}

/**
 * Gives how many rows Page Up and Page Down jump: the rows a screenful of the body holds, and at least one.
 *
 * @param viewportHeight - The scroller's height, the sticky header included.
 * @returns The number of rows.
 *
 * @example
 * ```ts
 * pageSizeOf(416) // => 8
 * ```
 */
export function pageSizeOf(viewportHeight: number): number {
  return Math.max(
    Math.floor((viewportHeight - HEADER_HEIGHT_PX) / ROW_HEIGHT_PX),
    1,
  )
}

/**
 * Gives where a column's left edge stands in the scrolled content: after the selection column and every shown column
 * before it.
 *
 * @param shown - The shown data columns, left to right.
 * @param widths - The width of each data column.
 * @param columnId - The column.
 * @returns The distance in CSS pixels; the selection column's width for a column that is not shown.
 *
 * @example
 * ```ts
 * columnLeft(COLUMNS, { item: 220, sku: 120 }, 'sku') // => 268
 * ```
 */
export function columnLeft(
  shown: readonly ColumnDefinition[],
  widths: Readonly<Record<ColumnId, number>>,
  columnId: ColumnId,
): number {
  const before = shown.slice(
    0,
    Math.max(
      shown.findIndex((column) => column.id === columnId),
      0,
    ),
  )
  return before.reduce(
    (sum, column) => sum + widths[column.id],
    SELECT_WIDTH_PX,
  )
}

/**
 * Tells where a pinned column stays: the distance from the scroller's left edge at which it sticks while the others
 * scroll under it.
 *
 * The selection column is always pinned, and the first shown data column is when the grid pins it.
 *
 * @param columnId - A column of the grid.
 * @param firstShownId - The first shown data column, or `undefined` when none is shown.
 * @param isFirstPinned - Whether the grid pins its first data column.
 * @returns 0 for the selection column, the selection column's width for the pinned first column, `null` for a column
 * that scrolls.
 *
 * @example
 * ```ts
 * pinnedLeft('item', 'item', true) // => 48
 * pinnedLeft('sku', 'item', true) // => null
 * ```
 */
export function pinnedLeft(
  columnId: GridColumnId,
  firstShownId: ColumnId | undefined,
  isFirstPinned: boolean,
): number | null {
  // The selection column never scrolls away
  if (columnId === 'select') {
    return 0
  }
  return isFirstPinned && columnId === firstShownId ? SELECT_WIDTH_PX : null
}

/**
 * Gives how wide the pinned columns are together: what lies over the scroller's left edge while the rest scrolls.
 *
 * @param shown - The shown data columns.
 * @param widths - The width of each data column.
 * @param isFirstPinned - Whether the grid pins its first data column.
 * @returns The width in CSS pixels.
 *
 * @example
 * ```ts
 * pinnedWidthOf([], {}, true) // => 48
 * ```
 */
export function pinnedWidthOf(
  shown: readonly ColumnDefinition[],
  widths: Readonly<Record<ColumnId, number>>,
  isFirstPinned: boolean,
): number {
  const first = shown[0]
  return isFirstPinned && first !== undefined
    ? SELECT_WIDTH_PX + widths[first.id]
    : SELECT_WIDTH_PX
}

/**
 * Tells whether the scroller has room to pin the first column: beside the pinned columns it holds each column that
 * scrolls whole, clear of the fade at its right edge ({@link EDGE_FADE_WIDTH_PX}), and the last one whole at the end of
 * the grid, where no fade is. At the widths the grid starts with a phone has none (the stage's 342px window: 308px of
 * scroller, 216px of it pinned, and 52px left beside the fade for columns of 110 to 240px), so the grid draws narrower
 * columns there ({@link columnLayoutOf}); a cell the keyboard brought in must never lie half under the pinned Item or
 * half under the fade (#783).
 *
 * {@link columnLayoutOf} asks it of the widths the reader set and of the widths it draws.
 *
 * @param viewportWidth - The scroller's width inside its border, none before the page has measured it.
 * @param shown - The shown data columns, left to right.
 * @param widths - The width of each data column.
 * @returns Whether a pinned first column leaves every other column whole on screen; `true` before the scroller is
 * measured, so that the first frame draws the grid as a wide window does.
 *
 * @example
 * ```ts
 * hasRoomToPin(308, COLUMNS, DEFAULT_WIDTHS_PX) // => false
 * hasRoomToPin(670, COLUMNS, DEFAULT_WIDTHS_PX) // => true
 * ```
 */
export function hasRoomToPin(
  viewportWidth: number | null,
  shown: readonly ColumnDefinition[],
  widths: Readonly<Record<ColumnId, number>>,
): boolean {
  return columnTooWideOf(viewportWidth, shown, widths) === undefined
}

/**
 * Finds the first column that does not stand whole beside a pinned first column: the one a waiting pin names.
 *
 * @param viewportWidth - The scroller's width inside its border, none before the page has measured it.
 * @param shown - The shown data columns, left to right.
 * @param widths - The width of each data column.
 * @returns The column, or `undefined` where each fits, and before the scroller is measured.
 */
function columnTooWideOf(
  viewportWidth: number | null,
  shown: readonly ColumnDefinition[],
  widths: Readonly<Record<ColumnId, number>>,
): ColumnDefinition | undefined {
  // The width is known once the scroller is on the page
  if (viewportWidth === null) {
    return undefined
  }
  const room = viewportWidth - pinnedWidthOf(shown, widths, true)
  const scrolling = shown.slice(1)
  return scrolling.find((column, place) => {
    // The last column stands at the end of the grid, where the fade is gone
    const fade = place === scrolling.length - 1 ? 0 : EDGE_FADE_WIDTH_PX
    return widths[column.id] > room - fade
  })
}

/**
 * Why the pin waits, which the sentence beside the selection count says: a column that scrolls is too wide to stand
 * whole beside the pinned first column (`column`), the first column the reader widened leaves no room for one (`first`),
 * or the scroller holds no column beside even the narrowest first column (`window`).
 */
export type PinWait =
  | { readonly kind: 'column'; readonly column: ColumnDefinition }
  | { readonly kind: 'first'; readonly column: ColumnDefinition }
  | { readonly kind: 'window' }

/** How the grid lays its columns out in its scroller: what {@link columnLayoutOf} gives. */
interface ColumnLayout {
  /** The width the grid draws each data column at. */
  readonly widths: Readonly<Record<ColumnId, number>>
  /** Whether the scroller holds every other column whole beside a pinned first column at those widths. */
  readonly canPin: boolean
  /** Whether the first column stays in place: the reader's pin, where the scroller has room for it. */
  readonly isFirstPinned: boolean
  /** Why the pin waits, where the scroller has no room for it; none where it holds. */
  readonly pinWait: PinWait | undefined
}

/** What {@link widthsThatFit} gives: the widths, and whether the first column leaves the room no column fits in. */
interface FittedWidths {
  readonly widths: Readonly<Record<ColumnId, number>>
  readonly leavesNoRoom: boolean
}

/**
 * Gives the widths the grid draws its columns at, and whether its first column stays pinned. A scroller that holds
 * every column whole beside the pinned ones draws each column at its own width, or at the one the reader gave it. A
 * narrower one (a phone, where the select box and Item took 216px of 308 or 356px) keeps the first column pinned, as the
 * entry's check says a grid does on a 390px screen, and narrows columns instead (#1021; #783 had let the first column
 * scroll away there): the first column gives up what the widest of the columns between it and the last needs at their
 * own widths, and at least what the narrowest column needs, down to {@link MIN_COLUMN_WIDTH_PX}, and each column that
 * scrolls narrows to the room left beside the pinned ones and the fade (the last one to that room and the fade's, since
 * no fade is drawn at the end of the grid), so that a cell the keyboard brings in is whole. A column the reader resized
 * is drawn at the reader's width; a resize of a column that scrolls moves no other, so that a dragged edge keeps up with
 * the pointer, and the pinned first column the reader widens narrows the columns to its right to the room it leaves. A
 * column wider than its room makes the pin wait, and so does a first column that leaves no room for the narrowest
 * column; the wait says which. The widths follow the scroller alone, so turning the pin off keeps them.
 *
 * The grid calls it at every render, and so do the scroll that follows the focus and a resize by the keyboard, which
 * starts from the width drawn, as a drag does.
 *
 * @param viewportWidth - The scroller's width inside its border, none before the page has measured it.
 * @param shown - The shown data columns, left to right.
 * @param readerWidths - The widths the reader has given columns; a column that is absent was not resized.
 * @param isPinAsked - Whether the reader asks for the first column to be pinned.
 * @returns The widths to draw, whether the scroller can pin the first column, whether it is pinned, and why it waits.
 *
 * @example
 * ```ts
 * columnLayoutOf(308, COLUMNS, {}, true).widths.item // => 96
 * columnLayoutOf(308, COLUMNS, {}, true).isFirstPinned // => true
 * columnLayoutOf(670, COLUMNS, {}, true).widths.item // => 168
 * columnLayoutOf(308, COLUMNS, { category: 200 }, true).pinWait // => { kind: 'column', column: Category }
 * columnLayoutOf(308, COLUMNS, { item: 128 }, true).pinWait // => { kind: 'first', column: Item }
 * ```
 */
export function columnLayoutOf(
  viewportWidth: number | null,
  shown: readonly ColumnDefinition[],
  readerWidths: Readonly<Partial<Record<ColumnId, number>>>,
  isPinAsked: boolean,
): ColumnLayout {
  const { widths, leavesNoRoom } = widthsThatFit(
    viewportWidth,
    shown,
    readerWidths,
  )
  const pinWait = pinWaitOf(
    leavesNoRoom,
    shown,
    readerWidths,
    columnTooWideOf(viewportWidth, shown, widths),
  )
  const canPin = pinWait === undefined
  return { widths, canPin, isFirstPinned: isPinAsked && canPin, pinWait }
}

/**
 * Says why the pin waits, from what the arithmetic of {@link columnLayoutOf} found.
 *
 * @param leavesNoRoom - Whether the first column leaves less room than the narrowest column needs.
 * @param shown - The shown data columns, left to right.
 * @param readerWidths - The widths the reader has given columns.
 * @param tooWide - The first column that does not stand whole beside the pinned ones, if one does not.
 * @returns The wait, or `undefined` where the pin holds.
 */
function pinWaitOf(
  leavesNoRoom: boolean,
  shown: readonly ColumnDefinition[],
  readerWidths: Readonly<Partial<Record<ColumnId, number>>>,
  tooWide: ColumnDefinition | undefined,
): PinWait | undefined {
  const [first] = shown
  // A first column that leaves no room is the reader's when they widened it, else the window is too narrow
  if (leavesNoRoom && first !== undefined) {
    return readerWidths[first.id] === undefined
      ? { kind: 'window' }
      : { kind: 'first', column: first }
  }
  return tooWide === undefined ? undefined : { kind: 'column', column: tooWide }
}

/**
 * Narrows the columns a reader has not resized until each stands whole beside a pinned first column, where the
 * scroller cannot hold them at their own widths: the arithmetic of {@link columnLayoutOf}.
 *
 * @param viewportWidth - The scroller's width inside its border, none before the page has measured it.
 * @param shown - The shown data columns, left to right.
 * @param readerWidths - The widths the reader has given columns.
 * @returns The widths to draw: each column's own or the reader's where nothing needs to narrow, or where even the
 * narrowest first column leaves less room than the narrowest column needs, which it then says.
 */
function widthsThatFit(
  viewportWidth: number | null,
  shown: readonly ColumnDefinition[],
  readerWidths: Readonly<Partial<Record<ColumnId, number>>>,
): FittedWidths {
  const set = { ...DEFAULT_WIDTHS_PX, ...readerWidths }
  const [first, ...scrolling] = shown
  // A scroller not measured yet, and a grid of one column with nothing beside it, draw the widths as they are set
  if (viewportWidth === null || first === undefined || scrolling.length === 0) {
    return { widths: set, leavesNoRoom: false }
  }
  const firstWidth =
    readerWidths[first.id] ??
    firstWidthThatFits(viewportWidth, first, scrolling)
  const room = viewportWidth - SELECT_WIDTH_PX - firstWidth - EDGE_FADE_WIDTH_PX
  // The room of the narrowest place: beside the fade, or, for a lone column that scrolls, the last, where none is drawn
  const smallestRoom = scrolling.length > 1 ? room : room + EDGE_FADE_WIDTH_PX
  // Narrower than the narrowest column, the room holds no column whole: the widths stay, and the pin waits
  if (smallestRoom < MIN_COLUMN_WIDTH_PX) {
    return { widths: set, leavesNoRoom: true }
  }
  const fitted: Record<ColumnId, number> = { ...set, [first.id]: firstWidth }
  // Each column the reader has not resized narrows to the room; the last one has the fade's room too
  for (const [place, column] of scrolling.entries()) {
    const roomOfColumn =
      place === scrolling.length - 1 ? room + EDGE_FADE_WIDTH_PX : room
    fitted[column.id] =
      readerWidths[column.id] ??
      Math.min(DEFAULT_WIDTHS_PX[column.id], roomOfColumn)
  }
  return { widths: fitted, leavesNoRoom: false }
}

/**
 * Gives the width a first column the reader has not resized is drawn at: its own, where the scroller holds every shown
 * column at its own width beside it; else what is left once the widest column between it and the last has its own
 * width beside it and the fade, and at least the narrowest column has its room, down to {@link MIN_COLUMN_WIDTH_PX}. It
 * reads the columns' own widths and never the reader's, so that a resize of another column never moves it.
 *
 * @param viewportWidth - The scroller's width inside its border.
 * @param first - The first shown data column.
 * @param scrolling - The shown data columns after it.
 * @returns The width in CSS pixels.
 */
function firstWidthThatFits(
  viewportWidth: number,
  first: ColumnDefinition,
  scrolling: readonly ColumnDefinition[],
): number {
  // A scroller that holds every column at its own width leaves the first one at its own
  if (hasRoomToPin(viewportWidth, [first, ...scrolling], DEFAULT_WIDTHS_PX)) {
    return DEFAULT_WIDTHS_PX[first.id]
  }
  const roomToLeave = Math.max(
    MIN_COLUMN_WIDTH_PX,
    ...scrolling.slice(0, -1).map((column) => DEFAULT_WIDTHS_PX[column.id]),
  )
  return Math.min(
    Math.max(
      viewportWidth - SELECT_WIDTH_PX - EDGE_FADE_WIDTH_PX - roomToLeave,
      MIN_COLUMN_WIDTH_PX,
    ),
    DEFAULT_WIDTHS_PX[first.id],
  )
}

/**
 * Gives how wide the shown columns are together, the selection column included: the width of every row.
 *
 * @param shown - The shown data columns.
 * @param widths - The width of each data column.
 * @returns The width in CSS pixels.
 *
 * @example
 * ```ts
 * totalWidthOf([], {}) // => 48
 * ```
 */
export function totalWidthOf(
  shown: readonly ColumnDefinition[],
  widths: Readonly<Record<ColumnId, number>>,
): number {
  return shown.reduce((sum, column) => sum + widths[column.id], SELECT_WIDTH_PX)
}
