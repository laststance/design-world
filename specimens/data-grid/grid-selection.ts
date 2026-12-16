import { countWords } from '../../lib/count-words.ts'

/**
 * Selecting rows: one by one with their check boxes, a range with Shift, all of the shown rows with the header's check
 * box, and the count the page shows. Each function is one change of the grid's state, as a plain function from a state
 * to the next, with no DOM.
 */
import type { GridState } from './grid-state.ts'

/** What the header's check box shows: no row selected, some of the rows shown, or all of them. */
export type SelectAllState = 'none' | 'some' | 'all'

/**
 * Says how many rows are selected, in words, for the live region and the toolbar.
 *
 * @param state - The state.
 * @returns A sentence such as "3 of 240 rows selected.", or "No rows selected." when none is.
 *
 * @example
 * ```ts
 * selectionSentence(initialGridState()) // => 'No rows selected.'
 * ```
 */
export function selectionSentence(state: GridState): string {
  // Words for none, and the count for the rest
  return state.selected.size === 0
    ? 'No rows selected.'
    : `${String(state.selected.size)} of ${countWords(state.allIds.length, 'row', 'rows')} selected.`
}

/**
 * Tells what the header's check box shows: whether none, some or all of the rows that are shown are selected.
 *
 * @param state - The state.
 * @returns `all` when every row shown is selected, `some` when at least one is, and `none` otherwise.
 *
 * @example
 * ```ts
 * selectAllStateOf(initialGridState()) // => 'none'
 * ```
 */
export function selectAllStateOf(state: GridState): SelectAllState {
  const selectedShown = state.order.filter((id) => state.selected.has(id))
  // Every row shown is selected, which an empty list never is
  if (selectedShown.length > 0 && selectedShown.length === state.order.length) {
    return 'all'
  }
  return selectedShown.length > 0 ? 'some' : 'none'
}

/**
 * Selects a row, or takes it out of the selection, and makes it the row a Shift range starts from.
 *
 * Space on a row's selection cell, Shift and Space anywhere in the row, and a click on its check box call it.
 *
 * @param state - The state before.
 * @param rowId - The record's id.
 * @returns The state with the row's selection turned over.
 *
 * @example
 * ```ts
 * toggleRow(initialGridState(), 'PT-0001').selected.has('PT-0001') // => true
 * ```
 */
export function toggleRow(state: GridState, rowId: string): GridState {
  const selected = new Set(state.selected)
  // A selected row is let go, and a free one is taken
  if (selected.has(rowId)) {
    selected.delete(rowId)
  } else {
    selected.add(rowId)
  }
  const next = { ...state, selected, anchorId: rowId }
  return { ...next, message: selectionSentence(next) }
}

/**
 * Selects every row between a starting row and an end row, both included, in the order the rows are shown.
 *
 * Shift and a click on a check box, and Shift and the Up or Down arrow, call it. The rows already selected stay
 * selected, and the end row becomes the row the next range starts from.
 *
 * @param state - The state before.
 * @param fromId - The record the range starts at.
 * @param toId - The record it ends at.
 * @returns The state with the range selected; the same state when either record is not shown.
 *
 * @example
 * ```ts
 * selectRange(initialGridState(), 'PT-0002', 'PT-0004').selected.size // => 3
 * ```
 */
export function selectRange(
  state: GridState,
  fromId: string,
  toId: string,
): GridState {
  const from = state.order.indexOf(fromId)
  const to = state.order.indexOf(toId)
  // A row that is not shown is in no range
  if (from < 0 || to < 0) {
    return state
  }
  const selected = new Set(state.selected)
  const first = Math.min(from, to)
  const last = Math.max(from, to)
  // Every row from one end to the other, in the order they are shown
  for (const id of state.order.slice(first, last + 1)) {
    selected.add(id)
  }
  const next = { ...state, selected, anchorId: toId }
  return { ...next, message: selectionSentence(next) }
}

/**
 * Selects the row a click on a check box meant: with Shift it is the range from the row chosen last, without it the
 * one row.
 *
 * @param state - The state before.
 * @param rowId - The record whose check box was pressed.
 * @param isRange - Whether Shift was held.
 * @returns The state with the selection changed.
 *
 * @example
 * ```ts
 * clickRowBox(initialGridState(), 'PT-0003', true).selected.size // => 1
 * ```
 */
export function clickRowBox(
  state: GridState,
  rowId: string,
  isRange: boolean,
): GridState {
  // A range needs a row chosen before it; the first click of a range is a plain click
  return isRange && state.anchorId !== null
    ? selectRange(state, state.anchorId, rowId)
    : toggleRow(state, rowId)
}

/**
 * Selects every row that is shown, or clears the selection.
 *
 * The header's check box and Control or Command with A call it.
 *
 * @param state - The state before.
 * @param isSelected - Whether to select the rows shown; `false` clears the whole selection.
 * @returns The state with the selection changed.
 *
 * @example
 * ```ts
 * selectAllRows(initialGridState(), true).selected.size // => 240
 * ```
 */
export function selectAllRows(
  state: GridState,
  isSelected: boolean,
): GridState {
  const next = {
    ...state,
    selected: isSelected
      ? new Set([...state.selected, ...state.order])
      : new Set<string>(),
    anchorId: null,
  }
  return { ...next, message: selectionSentence(next) }
}
