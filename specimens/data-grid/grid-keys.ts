/**
 * The keyboard of the grid, after the WAI-ARIA Authoring Practices grid pattern: the arrow keys move from cell to cell,
 * Home, End, Page Up and Page Down jump, Enter and F2 open an editor, Space acts on a header, a check box or a row,
 * Shift with the arrows extends the selection or resizes a column. Each function reads a key press and gives the next
 * state, with no DOM.
 */
import { KEY_RESIZE_STEP_PX, columnById, isDataColumn } from './columns.ts'
import type { GridColumnId } from './columns.ts'
import { startEdit, toggleStock } from './grid-edit.ts'
import { columnLayoutOf } from './grid-geometry.ts'
import { resizeByStep, toggleSort } from './grid-layout.ts'
import {
  selectAllRows,
  selectAllStateOf,
  selectRange,
  toggleRow,
} from './grid-selection.ts'
import {
  columnIdsOf,
  rowIdAt,
  rowIndexOf,
  sameAddress,
  shownColumns,
} from './grid-state.ts'
import type { CellAddress, GridState } from './grid-state.ts'

/** A key press, with the three modifiers the grid reads. Control and Command are one: `modKey`. */
export interface KeyPress {
  /** The `KeyboardEvent.key` of the press. */
  readonly key: string
  readonly shiftKey: boolean
  /** Whether Control or Command was held. */
  readonly modKey: boolean
  readonly altKey: boolean
}

/** Where a cell stands in the rows and columns of the grid, from 0 at the header and at the selection column. */
interface Place {
  readonly row: number
  readonly column: number
}

/** What a move needs to know of the grid's size. */
interface Extent extends Place {
  readonly lastRow: number
  readonly lastColumn: number
  /** How many rows Page Up and Page Down jump. */
  readonly pageSize: number
}

/** How far each arrow key moves the focus: down the rows, then along the columns. */
const ARROW_STEPS: ReadonlyMap<string, readonly [number, number]> = new Map([
  ['ArrowUp', [-1, 0]],
  ['ArrowDown', [1, 0]],
  ['ArrowLeft', [0, -1]],
  ['ArrowRight', [0, 1]],
])

/** The keys that move a column's edge from its header with Shift, and the way each moves it. */
const RESIZE_KEYS: ReadonlyMap<string, number> = new Map([
  ['ArrowLeft', -1],
  ['ArrowRight', 1],
])

/** The keys that move the focus, and so keep acting while they are held down. */
const REPEATING_KEYS: ReadonlySet<string> = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Home',
  'End',
  'PageUp',
  'PageDown',
])

/** The keys that act once for each press, held or not: they open, turn over or sort. */
const ACTION_KEYS: ReadonlySet<string> = new Set(['Enter', 'F2', ' '])

/**
 * Keeps a number within a range.
 *
 * @param value - The number.
 * @param least - The smallest it may be.
 * @param most - The largest it may be.
 * @returns The number, or the nearer end of the range.
 */
function clamp(value: number, least: number, most: number): number {
  return Math.min(Math.max(value, least), most)
}

/**
 * Moves the focus to a cell.
 *
 * The grid's own focus event calls it for a click, a tap and a key, so that the one Tab stop is always the cell the focus
 * is in.
 *
 * @param state - The state before.
 * @param address - The cell.
 * @returns The state with the focus there; the same state when it is there already.
 *
 * @example
 * ```ts
 * focusCell(initialGridState(), { rowId: 'PT-0001', columnId: 'item' }).focus.columnId // => 'item'
 * ```
 */
export function focusCell(state: GridState, address: CellAddress): GridState {
  // A focus that is where it was changes nothing, so a render is not made for it
  return sameAddress(state.focus, address)
    ? state
    : { ...state, focus: address }
}

/**
 * Tells whether a key press is the repeat of a key held down that must act once.
 *
 * @param key - The `KeyboardEvent.key` of a press whose `repeat` is true.
 * @returns Whether the press is to be ignored: opening, turning over and sorting happen once for each press.
 *
 * @example
 * ```ts
 * isRepeatToIgnore('Enter') // => true
 * isRepeatToIgnore('ArrowDown') // => false
 * ```
 */
export function isRepeatToIgnore(key: string): boolean {
  return !REPEATING_KEYS.has(key)
}

/**
 * Tells whether a press types a character that opens an editor: one printable character, with no Control, Command or
 * Alt, which would be a shortcut of the browser.
 *
 * @param press - The key press.
 * @returns Whether it is a typed character other than a space.
 */
function isTypedCharacter(press: KeyPress): boolean {
  return (
    press.key.length === 1 &&
    press.key !== ' ' &&
    !press.modKey &&
    !press.altKey
  )
}

/**
 * Tells whether the cell in focus takes a typed character: a body cell of a column with a text or a number editor.
 *
 * @param state - The state.
 * @returns Whether typing on the cell opens its editor.
 */
function takesTyping(state: GridState): boolean {
  const { rowId, columnId } = state.focus
  // The header and the selection column have no editor
  if (rowId === null || !isDataColumn(columnId)) {
    return false
  }
  const editor = columnById(columnId).editor
  return editor === 'text' || editor === 'number'
}

/**
 * Tells whether the grid takes a key press, so that the page keeps it from scrolling or typing: the grid's own keys, and
 * a typed character on a cell that a typed character opens.
 *
 * The grid's key handler calls it before it calls {@link pressKey}; a key the grid does not take stays the page's (Tab
 * leaves the grid, Escape leaves the stage, Control or Command with C copies).
 *
 * @param state - The state.
 * @param press - The key press.
 * @returns Whether the grid acts on it.
 *
 * @example
 * ```ts
 * isKeyHandled(initialGridState(), { key: 'ArrowDown', shiftKey: false, modKey: false, altKey: false }) // => true
 * ```
 */
export function isKeyHandled(state: GridState, press: KeyPress): boolean {
  const { key } = press
  const isGridKey =
    REPEATING_KEYS.has(key) ||
    ACTION_KEYS.has(key) ||
    (press.modKey && key.toLowerCase() === 'a')
  return isGridKey || (isTypedCharacter(press) && takesTyping(state))
}

/**
 * Gives the place a movement key goes to, before it is held to the grid's edges.
 *
 * @param press - The key press.
 * @param at - Where the focus stands and how large the grid is.
 * @returns The place, or `null` for a key that moves nothing.
 */
function placeAfter(press: KeyPress, at: Extent): Place | null {
  const step = ARROW_STEPS.get(press.key)
  // An arrow moves one cell
  if (step !== undefined) {
    return { row: at.row + step[0], column: at.column + step[1] }
  }
  // Each other key jumps: Home and End along the row (the whole grid with Control or Command), Page Up and Down by a page
  switch (press.key) {
    case 'Home':
      return { row: press.modKey ? 0 : at.row, column: 0 }
    case 'End':
      return {
        row: press.modKey ? at.lastRow : at.row,
        column: at.lastColumn,
      }
    case 'PageDown':
      return { row: at.row + at.pageSize, column: at.column }
    case 'PageUp':
      return { row: at.row - at.pageSize, column: at.column }
    default:
      return null
  }
}

/**
 * Finds the cell a movement key goes to: one cell by an arrow, to the ends by Home and End, a page by Page Up and Page
 * Down. The focus stops at the edges and never wraps, as a data grid's does.
 *
 * @param state - The state.
 * @param press - The key press.
 * @param pageSize - How many rows Page Up and Page Down jump.
 * @returns The cell, or `null` for a key that moves nothing.
 */
function moveTarget(
  state: GridState,
  press: KeyPress,
  pageSize: number,
): CellAddress | null {
  const columns = columnIdsOf(state)
  const lastRow = state.order.length
  const lastColumn = columns.length - 1
  const place = placeAfter(press, {
    row: rowIndexOf(state, state.focus.rowId),
    column: Math.max(columns.indexOf(state.focus.columnId), 0),
    lastRow,
    lastColumn,
    pageSize,
  })
  // A key that moves nothing leaves the focus where it is
  if (place === null) {
    return null
  }
  return {
    rowId: rowIdAt(state, clamp(place.row, 0, lastRow)),
    columnId: columns[clamp(place.column, 0, lastColumn)] ?? 'select',
  }
}

/**
 * Moves the focus, and with Shift and the Up or Down arrow also selects the rows it passes over.
 *
 * @param state - The state before.
 * @param press - The key press.
 * @param target - The cell the key goes to.
 * @returns The state with the focus moved, and the rows between the row chosen last and the target selected.
 */
function moveTo(
  state: GridState,
  press: KeyPress,
  target: CellAddress,
): GridState {
  const moved = focusCell(state, target)
  const from = state.anchorId ?? state.focus.rowId
  const isExtending =
    press.shiftKey &&
    (press.key === 'ArrowUp' || press.key === 'ArrowDown') &&
    from !== null &&
    target.rowId !== null
  // Without Shift, or from the header, the key only moves
  if (!isExtending) {
    return moved
  }
  return { ...selectRange(moved, from, target.rowId), focus: target }
}

/**
 * Resizes the column of the focused header with Shift and the Left or Right arrow, from the width the grid draws it at:
 * on a phone the grid draws a column narrower than its own width, and a step must move the edge the reader sees.
 *
 * @param state - The state before.
 * @param press - The key press.
 * @param viewportWidth - The scroller's width inside its border, which decides the widths the grid draws.
 * @returns The state with the column resized, or `null` when the press is not that: not on a header, not a data column,
 * or no Shift.
 */
function resizeByKey(
  state: GridState,
  press: KeyPress,
  viewportWidth: number | null,
): GridState | null {
  const { rowId, columnId } = state.focus
  const direction = RESIZE_KEYS.get(press.key)
  // A resize needs the header of a data column, Shift and a side
  if (
    rowId !== null ||
    !press.shiftKey ||
    !isDataColumn(columnId) ||
    direction === undefined
  ) {
    return null
  }
  const { widths } = columnLayoutOf(
    viewportWidth,
    shownColumns(state),
    state.readerWidths,
    state.isFirstPinned,
  )
  return resizeByStep(
    state,
    columnId,
    direction * KEY_RESIZE_STEP_PX,
    widths[columnId],
  )
}

/**
 * Does what Enter or Space on a header does: sorts the column, or selects or clears every row shown.
 *
 * @param state - The state before.
 * @param columnId - The header's column.
 * @returns The state after.
 */
function activateHeader(state: GridState, columnId: GridColumnId): GridState {
  // The selection column's header holds the check box that selects them all
  if (!isDataColumn(columnId)) {
    return selectAllRows(state, selectAllStateOf(state) !== 'all')
  }
  return toggleSort(state, columnId)
}

/**
 * Does what a key does on a cell of a record.
 *
 * @param state - The state before.
 * @param press - The key press.
 * @param rowId - The cell's record.
 * @param columnId - The cell's column.
 * @returns The state after.
 */
function pressOnRecord(
  state: GridState,
  press: KeyPress,
  rowId: string,
  columnId: GridColumnId,
): GridState {
  const { key } = press
  // Shift and Space turn the row's selection over from any of its cells
  if (press.shiftKey && key === ' ') {
    return toggleRow(state, rowId)
  }
  // The selection column's cell takes Space and Enter as its check box does
  if (!isDataColumn(columnId)) {
    return key === ' ' || key === 'Enter' ? toggleRow(state, rowId) : state
  }
  // A check box cell turns over with Space, with no editor
  if (key === ' ') {
    return columnId === 'inStock' ? toggleStock(state, rowId) : state
  }
  // Enter and F2 open the editor, and so does a character typed on a cell that takes text or a number
  if (key === 'Enter' || key === 'F2') {
    return startEdit(state, rowId, columnId)
  }
  return isTypedCharacter(press) && takesTyping(state)
    ? startEdit(state, rowId, columnId, key)
    : state
}

/**
 * Applies a key press to the grid.
 *
 * The grid's key handler calls it after {@link isKeyHandled} said yes, with the number of rows a page holds from the
 * scroller's height and the scroller's width. A press changes nothing while the records are loading.
 *
 * @param state - The state before.
 * @param press - The key press.
 * @param pageSize - How many rows Page Up and Page Down jump.
 * @param viewportWidth - The scroller's width inside its border, from which a resize by the keyboard knows the width the
 * grid draws; none when it is not measured, and then a resize starts from the width the column is set at.
 * @returns The state after the key.
 *
 * @example
 * ```ts
 * const press = { key: 'ArrowDown', shiftKey: false, modKey: false, altKey: false }
 * pressKey(initialGridState(), press, 8).focus // => { rowId: 'PT-0001', columnId: 'select' }
 * ```
 */
export function pressKey(
  state: GridState,
  press: KeyPress,
  pageSize: number,
  viewportWidth: number | null = null,
): GridState {
  // The body is not there while the records are on their way
  if (state.isLoading) {
    return state
  }
  const resized = resizeByKey(state, press, viewportWidth)
  // Shift and a side arrow on a header is a resize and not a move
  if (resized !== null) {
    return resized
  }
  const target = moveTarget(state, press, pageSize)
  // A movement key moves the focus
  if (target !== null) {
    return moveTo(state, press, target)
  }
  const { rowId, columnId } = state.focus
  // Control or Command with A selects every row shown, wherever the focus is
  if (press.modKey && press.key.toLowerCase() === 'a') {
    return selectAllRows(state, true)
  }
  // On the header Enter and Space act, and no other key does
  if (rowId === null) {
    return press.key === 'Enter' || press.key === ' '
      ? activateHeader(state, columnId)
      : state
  }
  return pressOnRecord(state, press, rowId, columnId)
}
