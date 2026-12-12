/**
 * Where things stand in the grid's scroller, in CSS pixels: which rows are drawn for a scroll position, how far to
 * scroll to show a cell the keyboard moved to, and how wide the columns are together. The grid draws only the rows
 * near the screen (there are 240 records), so the arithmetic of that window and of the scroll that follows the focus
 * lives here as plain numbers, tested without a browser.
 */
import {
  EDGE_FADE_WIDTH_PX,
  HEADER_HEIGHT_PX,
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
 * the grid, where no fade is. On a phone it has none (the stage's 342px window: 308px of scroller, 216px of it pinned,
 * and 52px left beside the fade for columns of 110 to 240px), and a cell the keyboard brought in lay half under the
 * pinned Item or half under the fade (#783): there the first column scrolls with the rest.
 *
 * The grid asks it at each change of the scroller's width, and so does the scroll that follows the focus.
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
  // The width is known once the scroller is on the page
  if (viewportWidth === null) {
    return true
  }
  const room = viewportWidth - pinnedWidthOf(shown, widths, true)
  const scrolling = shown.slice(1)
  return scrolling.every((column, place) => {
    // The last column stands at the end of the grid, where the fade is gone
    const fade = place === scrolling.length - 1 ? 0 : EDGE_FADE_WIDTH_PX
    return widths[column.id] <= room - fade
  })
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
