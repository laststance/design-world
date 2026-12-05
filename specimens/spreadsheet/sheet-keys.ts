import { SHEET_COLUMNS, SHEET_ROWS } from './cell-address.ts'
import { isBlockSelected } from './sheet-state.ts'
import type {
  CommitMove,
  JumpTarget,
  KeyPress,
  SheetAction,
  SheetState,
} from './sheet-state.ts'

/** How far each arrow key moves, in rows and columns. */
const ARROW_STEPS: Readonly<
  Record<string, { readonly rows: number; readonly columns: number }>
> = {
  ArrowUp: { rows: -1, columns: 0 },
  ArrowDown: { rows: 1, columns: 0 },
  ArrowLeft: { rows: 0, columns: -1 },
  ArrowRight: { rows: 0, columns: 1 },
}

/** What Home and End do alone, and with Control or Command. */
const JUMPS: Readonly<
  Record<string, { readonly plain: JumpTarget; readonly command: JumpTarget }>
> = {
  Home: { plain: 'row-start', command: 'sheet-start' },
  End: { plain: 'row-end', command: 'sheet-end' },
}

/** The move an arrow key makes after it ends a cell edit. */
const ARROW_COMMITS: Readonly<Record<string, CommitMove>> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
}

/**
 * Tells whether an Escape would put something away on the sheet: an edit in hand, a block selected, or a copied block
 * still marked. While it would, the stage must not read the Escape as "leave the specimen".
 *
 * The grid marks itself open for the stage's frame by it, and the Escape key handlers ask it.
 *
 * @param state - The sheet's state.
 * @returns Whether Escape has something to dismiss.
 *
 * @example
 * ```ts
 * isEscapeUsed(initialSheetState()) // => false
 * ```
 */
export function isEscapeUsed(state: SheetState): boolean {
  return state.edit !== null || state.isCopyMarked || isBlockSelected(state)
}

/**
 * Tells whether a key press types a character: one character, with no Control, Command or Alt.
 *
 * @param press - The key press.
 * @returns Whether it is a character to type into the cell.
 */
function isCharacter(press: KeyPress): boolean {
  return (
    Array.from(press.key).length === 1 &&
    !press.ctrlKey &&
    !press.metaKey &&
    !press.altKey
  )
}

/**
 * Tells whether a key press belongs to an input method that is composing text: the browser reports it as `Process`
 * or as composing, and the method must keep it.
 *
 * @param press - The key press.
 * @returns Whether the input method has it.
 */
function isCompositionKey(press: KeyPress): boolean {
  return press.isComposing || press.key === 'Process'
}

/**
 * Finds what Tab does on the grid. Tab moves between cells once the reader has started to work in the grid (or while a
 * block is selected, where it walks the block) and stops at the last cell: from there, and before any work, it moves the
 * focus on to the next control of the page, so that the grid is never a trap.
 *
 * @param state - The sheet's state.
 * @param press - The key press.
 * @returns The move, or `null` when Tab is left to the browser.
 */
function tabAction(state: SheetState, press: KeyPress): SheetAction | null {
  // Before any work Tab passes through the grid like any other stop
  if (!state.isTabMoving && !isBlockSelected(state)) {
    return null
  }
  const isFirst = state.active.row === 0 && state.active.column === 0
  const isLast =
    state.active.row === SHEET_ROWS - 1 &&
    state.active.column === SHEET_COLUMNS - 1
  // Past the last cell, or before the first, Tab leaves the grid (a block is walked round instead)
  if (!isBlockSelected(state) && (press.shiftKey ? isFirst : isLast)) {
    return null
  }
  return { type: 'commit', then: press.shiftKey ? 'shift-tab' : 'tab' }
}

/**
 * Finds what a key does with Control or Command held: select all, select the column, or jump to the sheet's corner.
 * Copy, cut and paste are the browser's own events, so these keys are left to it.
 *
 * @param state - The sheet's state.
 * @param press - The key press.
 * @returns The action, or `null` for a key the sheet leaves alone.
 */
function commandKeyAction(
  state: SheetState,
  press: KeyPress,
): SheetAction | null {
  const jump = JUMPS[press.key]
  // Control with Home or End goes to the corner of the sheet
  if (jump !== undefined) {
    return { type: 'jump', target: jump.command, extend: press.shiftKey }
  }
  // Control and A select everything; Control and Space select the column
  if (press.key.toLowerCase() === 'a') {
    return { type: 'select-all' }
  }
  return press.key === ' '
    ? { type: 'select-column', column: state.active.column }
    : null
}

/**
 * Finds what a key does on the grid when no cell is being edited.
 *
 * @param state - The sheet's state.
 * @param press - The key press.
 * @returns The action, or `null` for a key the sheet leaves to the browser (a Tab that leaves the grid, an Escape with nothing to put away, a key it has no use for).
 */
function plainKeyAction(
  state: SheetState,
  press: KeyPress,
): SheetAction | null {
  const arrow = ARROW_STEPS[press.key]
  const jump = JUMPS[press.key]
  // An arrow moves the active cell; with Shift it moves the corner of the block
  if (arrow !== undefined) {
    return { type: 'move', ...arrow, extend: press.shiftKey }
  }
  // Home and End go to the ends of the row
  if (jump !== undefined) {
    return { type: 'jump', target: jump.plain, extend: press.shiftKey }
  }
  // The keys that stand alone, each with its own action
  switch (press.key) {
    case 'PageUp':
    case 'PageDown':
      return {
        type: 'page',
        direction: press.key === 'PageDown' ? 1 : -1,
        extend: press.shiftKey,
      }
    case 'Tab':
      return tabAction(state, press)
    case 'Enter':
      return { type: 'commit', then: press.shiftKey ? 'shift-enter' : 'enter' }
    case 'F2':
      return { type: 'begin-edit', kind: 'edit', initial: null }
    case 'Delete':
    case 'Backspace':
      return { type: 'clear' }
    case 'Escape':
      return isEscapeUsed(state) ? { type: 'escape' } : null
    case ' ':
      // Shift and Space select the row; a bare Space types a space into the cell
      return press.shiftKey
        ? { type: 'select-row', row: state.active.row }
        : { type: 'begin-edit', kind: 'type', initial: ' ' }
    default:
      return isCharacter(press)
        ? { type: 'begin-edit', kind: 'type', initial: press.key }
        : null
  }
}

/**
 * Finds what a key press does on the grid when no cell is being edited, following the keys of the WAI-ARIA grid
 * pattern (arrows, Home, End, Page Up, Page Down, Control Home, Control End, Shift with an arrow, Control A, Control
 * Space, Shift Space, F2, Escape) and a spreadsheet's own (Enter and Tab walk the cells, a character starts typing,
 * Delete clears).
 *
 * The grid's key handler calls it for each key press that reaches a cell.
 *
 * @param state - The sheet's state.
 * @param press - The key press.
 * @returns The action to dispatch (the handler cancels the browser's own action for it), or `null` when the key is left to the browser.
 *
 * @example
 * ```ts
 * gridKeyAction(initialSheetState(), { key: 'ArrowDown', shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, isComposing: false })
 * // => { type: 'move', rows: 1, columns: 0, extend: false }
 * ```
 */
export function gridKeyAction(
  state: SheetState,
  press: KeyPress,
): SheetAction | null {
  // A key held with Alt belongs to the browser or the system
  if (press.altKey) {
    return null
  }
  // An input method starts the edit with an empty draft, and the browser delivers the composed text to the editor
  if (isCompositionKey(press)) {
    return { type: 'begin-edit', kind: 'type', initial: '' }
  }
  return press.ctrlKey || press.metaKey
    ? commandKeyAction(state, press)
    : plainKeyAction(state, press)
}

/**
 * Finds what a key press does inside the editor of a cell or the formula bar: Enter and Tab finish the edit and walk
 * on, Escape drops it, F2 switches between typing over the cell and editing it in place, and an arrow key after typing
 * over a cell finishes the edit and moves, as in a spreadsheet. Every other key is the editor's own (caret keys, text).
 *
 * @param state - The sheet's state, with an edit in hand.
 * @param press - The key press.
 * @returns The action to dispatch, or `null` for a key the editor keeps.
 *
 * @example
 * ```ts
 * editorKeyAction(state, { key: 'Enter', shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, isComposing: false })
 * // => { type: 'commit', then: 'enter' }
 * ```
 */
export function editorKeyAction(
  state: SheetState,
  press: KeyPress,
): SheetAction | null {
  // An input method that is composing keeps every key, Enter and Escape included
  if (isCompositionKey(press)) {
    return null
  }
  // The keys the editor takes for itself, and the arrows after typing over a cell
  switch (press.key) {
    case 'Enter':
      return { type: 'commit', then: press.shiftKey ? 'shift-enter' : 'enter' }
    case 'Tab':
      // In a cell Tab finishes the edit and walks on; in the formula bar it moves the focus on to the grid like any other control
      return state.edit?.origin === 'cell'
        ? { type: 'commit', then: press.shiftKey ? 'shift-tab' : 'tab' }
        : null
    case 'Escape':
      return { type: 'cancel' }
    case 'F2':
      return { type: 'toggle-edit-kind' }
    default: {
      const commit = ARROW_COMMITS[press.key]
      // After typing over a cell, an arrow finishes the edit; after F2 it moves the caret
      return state.edit?.kind === 'type' &&
        state.edit.origin === 'cell' &&
        commit !== undefined
        ? { type: 'commit', then: commit }
        : null
    }
  }
}
