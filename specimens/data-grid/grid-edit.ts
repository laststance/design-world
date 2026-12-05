/**
 * Editing a cell in place: opening an editor, typing, saving with Enter, cancelling with Escape, and what happens to a
 * value that is not allowed. Each function is one change of the grid's state, as a plain function from a state to the
 * next, with no DOM.
 */
import { displayOf, draftOf, validateDraft } from './cell-values.ts'
import type { CellDraft } from './cell-values.ts'
import { columnById } from './columns.ts'
import type { ColumnId } from './columns.ts'
import { recordOf, withOrder } from './grid-state.ts'
import type { GridState } from './grid-state.ts'
import type { GridRecord } from './records.ts'

/**
 * Says what the live region says while a cell is being edited.
 *
 * @param record - The record being edited.
 * @param columnId - The edited column.
 * @returns The sentence, which names the cell and the keys that end the edit.
 */
function editingMessage(record: GridRecord, columnId: ColumnId): string {
  return `Editing ${columnById(columnId).title} of ${record.item}. Enter saves, Escape cancels.`
}

/**
 * Opens the editor of a cell.
 *
 * Enter and F2 on a cell, a double click, a double tap and a character typed on a cell call it. A cell of a read-only
 * column opens no editor and says so. The editor starts from the cell's value, or from the typed character.
 *
 * @param state - The state before.
 * @param rowId - The record's id.
 * @param columnId - The column.
 * @param seed - The character that was typed to open the editor, which replaces the value; none keeps the value.
 * @returns The state with the editor open, the same state while that cell is already being edited, or a state that
 * says the column is read-only.
 *
 * @example
 * ```ts
 * startEdit(initialGridState(), 'PT-0001', 'quantity').editing?.draft // => '17'
 * ```
 */
export function startEdit(
  state: GridState,
  rowId: string,
  columnId: ColumnId,
  seed?: string,
): GridState {
  const record = recordOf(state, rowId)
  const column = columnById(columnId)
  // A cell that is not there cannot be edited
  if (record === undefined) {
    return state
  }
  // A column with no editor says so, and nothing opens
  if (column.editor === null) {
    return { ...state, message: `${column.title} is read-only.` }
  }
  // A second request for the cell that is already open keeps what the reader has typed
  if (state.editing?.rowId === rowId && state.editing.columnId === columnId) {
    return state
  }
  return {
    ...state,
    focus: { rowId, columnId },
    editing: {
      rowId,
      columnId,
      draft: seed ?? draftOf(record, columnId),
      error: null,
      isSeeded: seed !== undefined,
    },
    message: editingMessage(record, columnId),
  }
}

/**
 * Gives the editor what the reader typed or chose, and takes back a refusal the last attempt to save made.
 *
 * @param state - The state before.
 * @param draft - The text of the field, or the state of the check box.
 * @returns The state with the new draft; the same state when no cell is being edited.
 *
 * @example
 * ```ts
 * setDraft(startEdit(initialGridState(), 'PT-0001', 'quantity'), '30').editing?.draft // => '30'
 * ```
 */
export function setDraft(state: GridState, draft: CellDraft): GridState {
  const { editing } = state
  // Nothing is being edited, so a late change of an editor that has gone is ignored
  if (editing === null) {
    return state
  }
  const record = recordOf(state, editing.rowId)
  return {
    ...state,
    editing: { ...editing, draft, error: null },
    message:
      editing.error === null || record === undefined
        ? state.message
        : editingMessage(record, editing.columnId),
  }
}

/**
 * Saves the value of the editor when it is allowed, and refuses it, in words, when it is not.
 *
 * Enter, F2 and Tab in an editor call it. A refused value keeps the editor open with the error on the cell, so that the
 * reader can fix it or press Escape. An allowed value ends the edit, and the records are sorted again, since the
 * edited cell may be the one the grid is sorted by.
 *
 * @param state - The state before.
 * @returns The state after: saved, refused, or the same state when no cell is being edited.
 *
 * @example
 * ```ts
 * commitEdit(setDraft(startEdit(initialGridState(), 'PT-0001', 'quantity'), '30')).byId.get('PT-0001')?.quantity // => 30
 * ```
 */
export function commitEdit(state: GridState): GridState {
  const { editing } = state
  const record = recordOf(state, editing?.rowId ?? null)
  // Nothing is being edited
  if (editing === null || record === undefined) {
    return state
  }
  const validation = validateDraft(editing.columnId, editing.draft)
  // A value that is not allowed stays in the editor, with the reason on the cell and in the live region
  if (!validation.isValid) {
    return {
      ...state,
      editing: { ...editing, error: validation.message },
      message: `Not saved. ${validation.message}`,
    }
  }
  const saved: GridRecord = { ...record, [editing.columnId]: validation.value }
  const title = columnById(editing.columnId).title
  return withOrder({
    ...state,
    byId: new Map(state.byId).set(saved.id, saved),
    editing: null,
    message:
      editing.columnId === 'item'
        ? `Saved Item: ${saved.item}.`
        : `Saved ${title} of ${saved.item}: ${displayOf(saved, editing.columnId)}.`,
  })
}

/**
 * Ends an edit and keeps the value the cell had.
 *
 * Escape in an editor calls it.
 *
 * @param state - The state before.
 * @returns The state with no editor open and a sentence that names the value that stayed; the same state when no cell
 * is being edited.
 *
 * @example
 * ```ts
 * cancelEdit(startEdit(initialGridState(), 'PT-0001', 'quantity')).editing // => null
 * ```
 */
export function cancelEdit(state: GridState): GridState {
  const { editing } = state
  const record = recordOf(state, editing?.rowId ?? null)
  // Nothing is being edited
  if (editing === null || record === undefined) {
    return state
  }
  return {
    ...state,
    editing: null,
    message: `Cancelled. ${columnById(editing.columnId).title} of ${record.item} is still ${displayOf(record, editing.columnId) || 'empty'}.`,
  }
}

/**
 * Settles an edit when the focus leaves its editor for somewhere else: a value that is allowed is saved, and one that is
 * not is dropped, with the reason said, since an editor nobody has the focus in cannot be fixed.
 *
 * The editor's blur calls it. After Enter or Escape it finds no edit and changes nothing, so a blur that the browser
 * sends when the editor is removed does no harm.
 *
 * @param state - The state before.
 * @returns The state after.
 *
 * @example
 * ```ts
 * leaveEdit(setDraft(startEdit(initialGridState(), 'PT-0001', 'quantity'), 'x')).editing // => null
 * ```
 */
export function leaveEdit(state: GridState): GridState {
  const { editing } = state
  // Nothing is being edited, so there is nothing to settle
  if (editing === null) {
    return state
  }
  const validation = validateDraft(editing.columnId, editing.draft)
  // An allowed value is saved as Enter would save it
  if (validation.isValid) {
    return commitEdit(state)
  }
  return {
    ...state,
    editing: null,
    message: `Not saved. ${validation.message}`,
  }
}

/**
 * Turns the In stock check box of a record over without opening an editor: Space on the cell and a tap on its box call
 * it.
 *
 * @param state - The state before.
 * @param rowId - The record's id.
 * @returns The state with the check box turned over and a sentence that says what it is now.
 *
 * @example
 * ```ts
 * toggleStock(initialGridState(), 'PT-0001').byId.get('PT-0001')?.inStock // => false
 * ```
 */
export function toggleStock(state: GridState, rowId: string): GridState {
  const record = recordOf(state, rowId)
  // A record that is not there has no check box
  if (record === undefined) {
    return state
  }
  const saved: GridRecord = { ...record, inStock: !record.inStock }
  return withOrder({
    ...state,
    byId: new Map(state.byId).set(saved.id, saved),
    message: `${saved.item} is ${saved.inStock ? 'in stock' : 'out of stock'}.`,
  })
}
