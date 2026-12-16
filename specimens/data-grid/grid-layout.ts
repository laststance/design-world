import { countWords } from '../../lib/count-words.ts'

/**
 * What changes the shape of the grid rather than a value in it: sorting a column, resizing it, hiding and showing the
 * columns, pinning the first, filtering the records and loading them. Each function is one change of the grid's state,
 * as a plain function from a state to the next, with no DOM.
 */
import {
  COLUMNS,
  columnById,
  MAX_COLUMN_WIDTH_PX,
  MIN_COLUMN_WIDTH_PX,
} from './columns.ts'
import type { ColumnId } from './columns.ts'
import { withOrder } from './grid-state.ts'
import type { GridState, SortDirection, SortState } from './grid-state.ts'

/**
 * Keeps a width between the narrowest and the widest a column may be, in whole pixels.
 *
 * @param widthPx - A width.
 * @returns The width, or the nearer end of the range.
 *
 * @example
 * ```ts
 * clampWidth(20) // => 96
 * ```
 */
export function clampWidth(widthPx: number): number {
  return Math.round(
    Math.min(Math.max(widthPx, MIN_COLUMN_WIDTH_PX), MAX_COLUMN_WIDTH_PX),
  )
}

/**
 * Gives the sort that follows a press on a column's header: ascending, then descending, then none again.
 *
 * @param current - The sort before.
 * @param columnId - The column that was pressed.
 * @returns The next sort, or `null` when the column goes back to the order the records came in.
 *
 * @example
 * ```ts
 * nextSort(null, 'quantity') // => { columnId: 'quantity', direction: 'ascending' }
 * ```
 */
export function nextSort(
  current: SortState | null,
  columnId: ColumnId,
): SortState | null {
  const direction: SortDirection | null =
    current?.columnId === columnId ? current.direction : null
  // Another column starts ascending, and the same column steps on: ascending, descending, none
  if (direction === null) {
    return { columnId, direction: 'ascending' }
  }
  return direction === 'ascending'
    ? { columnId, direction: 'descending' }
    : null
}

/**
 * Sorts the records by a column, or steps the column's sort on.
 *
 * A click on a header and Enter or Space on a focused header call it.
 *
 * @param state - The state before.
 * @param columnId - The column.
 * @returns The state with the records in their new order and a sentence that names the sort.
 *
 * @example
 * ```ts
 * toggleSort(initialGridState(), 'quantity').sort?.direction // => 'ascending'
 * ```
 */
export function toggleSort(state: GridState, columnId: ColumnId): GridState {
  const sort = nextSort(state.sort, columnId)
  const title = columnById(columnId).title
  return withOrder({
    ...state,
    sort,
    message:
      sort === null
        ? `Sort cleared. The records are in the order they came.`
        : `Sorted by ${title}, ${sort.direction}.`,
  })
}

/**
 * Starts the drag of a column's handle.
 *
 * @param state - The state before.
 * @param columnId - The column whose handle is pressed.
 * @returns The state that names the column as the one being resized.
 *
 * @example
 * ```ts
 * beginResize(initialGridState(), 'note').resizing // => 'note'
 * ```
 */
export function beginResize(state: GridState, columnId: ColumnId): GridState {
  return {
    ...state,
    resizing: columnId,
    message: `Resizing ${columnById(columnId).title}.`,
  }
}

/**
 * Gives a column the reader's width, kept between the narrowest and the widest.
 *
 * Every move of a dragged handle calls it, with no sentence of its own: a drag would say a new width at each pixel.
 *
 * @param state - The state before.
 * @param columnId - The column.
 * @param widthPx - The width to give.
 * @returns The state with the new width among the reader's.
 *
 * @example
 * ```ts
 * resizeColumn(initialGridState(), 'note', 300).readerWidths.note // => 300
 * ```
 */
export function resizeColumn(
  state: GridState,
  columnId: ColumnId,
  widthPx: number,
): GridState {
  return {
    ...state,
    readerWidths: { ...state.readerWidths, [columnId]: clampWidth(widthPx) },
  }
}

/**
 * Ends the drag of a handle and says the width the column came to.
 *
 * @param state - The state before.
 * @param drawnWidthPx - The width the grid draws the column at, which the sentence says for a drag that never moved.
 * @returns The state with no column being resized; the same state when none was.
 *
 * @example
 * ```ts
 * endResize(beginResize(initialGridState(), 'note'), 240).message // => 'Note column is 240 px wide.'
 * ```
 */
export function endResize(state: GridState, drawnWidthPx: number): GridState {
  const { resizing } = state
  // A pointer that comes up with no drag begun has nothing to end
  if (resizing === null) {
    return state
  }
  return {
    ...state,
    resizing: null,
    message: `${columnById(resizing).title} column is ${String(state.readerWidths[resizing] ?? drawnWidthPx)} px wide.`,
  }
}

/**
 * Widens or narrows a column by a step and says the width it came to: Shift and an arrow key on a header call it.
 *
 * @param state - The state before.
 * @param columnId - The column.
 * @param deltaPx - How far to move the column's right edge; negative narrows it.
 * @param fromWidthPx - The width the step starts from: the one the grid draws, which a phone's narrow scroller makes
 * narrower than the column's own.
 * @returns The state with the new width and a sentence that says it.
 *
 * @example
 * ```ts
 * resizeByStep(initialGridState(), 'item', 16, 168).readerWidths.item // => 184
 * resizeByStep(initialGridState(), 'item', -16, 96).readerWidths.item // => 96
 * ```
 */
export function resizeByStep(
  state: GridState,
  columnId: ColumnId,
  deltaPx: number,
  fromWidthPx: number,
): GridState {
  const widthPx = clampWidth(fromWidthPx + deltaPx)
  return {
    ...resizeColumn(state, columnId, widthPx),
    message: `${columnById(columnId).title} column is ${String(widthPx)} px wide.`,
  }
}

/**
 * Finds the shown column nearest to a hidden one, for a focus that stood in it.
 *
 * @param hidden - The data columns hidden after the change.
 * @param columnId - The column that was hidden.
 * @returns The nearest shown column to the left, else the nearest to the right, else the selection column.
 */
function nearestShownColumn(
  hidden: readonly ColumnId[],
  columnId: ColumnId,
): ColumnId | 'select' {
  const ids = COLUMNS.map((column) => column.id)
  const index = ids.indexOf(columnId)
  const isShown = (id: ColumnId): boolean => !hidden.includes(id)
  const before = ids.slice(0, index).reverse().find(isShown)
  return before ?? ids.slice(index + 1).find(isShown) ?? 'select'
}

/**
 * Hides a column, or shows it again.
 *
 * The check boxes of the Columns list call it. The last shown column cannot be hidden. Hiding the column a focus, an
 * edit or a sort stood in moves the focus to the next shown column and ends the edit and the sort.
 *
 * @param state - The state before.
 * @param columnId - The column.
 * @returns The state with the column hidden or shown, and a sentence that says how many columns are shown.
 *
 * @example
 * ```ts
 * toggleColumn(initialGridState(), 'note').hidden // => ['note']
 * ```
 */
export function toggleColumn(state: GridState, columnId: ColumnId): GridState {
  const title = columnById(columnId).title
  const isHidden = state.hidden.includes(columnId)
  // A hidden column comes back where it was
  if (isHidden) {
    const hidden = state.hidden.filter((id) => id !== columnId)
    return {
      ...state,
      hidden,
      message: `${title} column shown. ${String(COLUMNS.length - hidden.length)} of ${String(COLUMNS.length)} columns shown.`,
    }
  }
  // The grid keeps at least one data column
  if (state.hidden.length === COLUMNS.length - 1) {
    return { ...state, message: 'At least one column stays shown.' }
  }
  const hidden = [...state.hidden, columnId]
  const nearest = nearestShownColumn(hidden, columnId)
  return withOrder({
    ...state,
    hidden,
    sort: state.sort?.columnId === columnId ? null : state.sort,
    editing: state.editing?.columnId === columnId ? null : state.editing,
    focus:
      state.focus.columnId === columnId
        ? { rowId: state.focus.rowId, columnId: nearest }
        : state.focus,
    message: `${title} column hidden. ${String(COLUMNS.length - hidden.length)} of ${String(COLUMNS.length)} columns shown.`,
  })
}

/**
 * Pins the first shown data column, or lets it scroll with the rest.
 *
 * @param state - The state before.
 * @param isPinned - Whether the column stays in place.
 * @returns The state with the pin set and a sentence that says so.
 *
 * @example
 * ```ts
 * setFirstPinned(initialGridState(), false).isFirstPinned // => false
 * ```
 */
export function setFirstPinned(state: GridState, isPinned: boolean): GridState {
  return {
    ...state,
    isFirstPinned: isPinned,
    message: isPinned
      ? 'The first column stays in place while the others scroll.'
      : 'The first column scrolls with the others.',
  }
}

/**
 * Keeps only the records that hold some words, and says how many do.
 *
 * The filter field calls it at every change.
 *
 * @param state - The state before.
 * @param filter - What the field holds.
 * @returns The state with the records shown and a sentence that counts them.
 *
 * @example
 * ```ts
 * setFilter(initialGridState(), 'zzz').order // => []
 * ```
 */
export function setFilter(state: GridState, filter: string): GridState {
  const filtered = withOrder({ ...state, filter })
  const total = state.allIds.length
  return {
    ...filtered,
    message:
      filter.trim() === ''
        ? `All ${countWords(total, 'record', 'records')} shown.`
        : `${String(filtered.order.length)} of ${countWords(total, 'record', 'records')} match.`,
  }
}

/**
 * Begins loading the records: the body shows rows of placeholders until {@link finishLoading}.
 *
 * The Reload button calls it. A focus in the body goes back to the header, since the cell it stood in is gone for a
 * moment, and an edit is dropped.
 *
 * @param state - The state before.
 * @returns The state that is loading.
 *
 * @example
 * ```ts
 * beginLoading(initialGridState()).isLoading // => true
 * ```
 */
export function beginLoading(state: GridState): GridState {
  return {
    ...state,
    isLoading: true,
    editing: null,
    focus: { rowId: null, columnId: state.focus.columnId },
    message: 'Loading records.',
  }
}

/**
 * Ends loading: the records are back.
 *
 * The Reload button's timer calls it.
 *
 * @param state - The state before.
 * @returns The state that is no longer loading, with a sentence that counts the records.
 *
 * @example
 * ```ts
 * finishLoading(beginLoading(initialGridState())).message // => 'Loaded 240 records.'
 * ```
 */
export function finishLoading(state: GridState): GridState {
  return {
    ...state,
    isLoading: false,
    message: `Loaded ${countWords(state.allIds.length, 'record', 'records')}.`,
  }
}
