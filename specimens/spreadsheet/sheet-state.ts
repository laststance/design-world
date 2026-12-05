import {
  addressOf,
  cellCountOf,
  rangeBetween,
  rangeHas,
} from './cell-address.ts'
import type { CellPosition, CellRange } from './cell-address.ts'
import { evaluateSheet, isFormula, valueIn } from './sheet-values.ts'
import type { SheetContents, SheetValues } from './sheet-values.ts'

/** What the reader is typing into a cell, and how it started. */
interface SheetEdit {
  /** The text in the cell's editor and in the formula bar. */
  readonly draft: string
  /**
   * How the edit began: by typing over the cell (`type`, where the arrow keys finish the edit and move on, as in a
   * spreadsheet) or by F2 or a double click (`edit`, where the arrow keys move the caret).
   */
  readonly kind: 'type' | 'edit'
  /** Where the reader types: in the cell itself or in the formula bar. */
  readonly origin: 'cell' | 'bar'
}

/** What a copy leaves behind: the text on the clipboard and the cells it came from, as typed. */
interface CopiedCells {
  /** The text the copy put on the clipboard, which a paste of the same text recognises. */
  readonly text: string
  /** The block that was copied. */
  readonly range: CellRange
  /** The text of each copied cell as typed (formulas included), row by row. */
  readonly rows: readonly (readonly string[])[]
}

/** Everything the sheet remembers. */
export interface SheetState {
  /** What each cell holds as typed. */
  readonly contents: SheetContents
  /** What each cell shows, worked out from {@link SheetState.contents}. */
  readonly sheet: SheetValues
  /** The fixed corner of the selected block. */
  readonly anchor: CellPosition
  /** The corner of the selected block that a Shift and an arrow, or a drag, moves. */
  readonly extent: CellPosition
  /** The cell that has the focus and takes what is typed: the one the formula bar shows. */
  readonly active: CellPosition
  /** What is being typed, or `null` when no cell is being edited. */
  readonly edit: SheetEdit | null
  /** Whether the focus is inside the grid. */
  readonly hasFocus: boolean
  /** Whether Tab moves between cells: it does once the reader has started to work in the grid, and not before. */
  readonly isTabMoving: boolean
  /** Whether a tap or a drag extends the selection instead of moving it (the touch way to select a block). */
  readonly isRangeMode: boolean
  /** The last copy, kept for a paste to recognise; `null` before any copy. */
  readonly copied: CopiedCells | null
  /** Whether the copied block is marked on the sheet (until Escape, an edit or a new copy). */
  readonly isCopyMarked: boolean
  /** The block the last paste filled, shown until the next move; `null` otherwise. */
  readonly pasted: CellRange | null
  /** The addresses of the cells that were recalculated by the last change. */
  readonly recalculated: readonly string[]
  /** The sentence the live region says: what the last change did. */
  readonly message: string
}

/** A key press as the sheet needs it. */
export interface KeyPress {
  readonly key: string
  readonly shiftKey: boolean
  readonly ctrlKey: boolean
  readonly metaKey: boolean
  readonly altKey: boolean
  /** Whether an input method (Japanese, Chinese, Korean) is composing text. */
  readonly isComposing: boolean
}

/** Where the active cell goes after a cell edit is committed. */
export type CommitMove =
  | 'stay'
  | 'enter'
  | 'shift-enter'
  | 'tab'
  | 'shift-tab'
  | 'up'
  | 'down'
  | 'left'
  | 'right'

/** The direction a jump across the row or the whole sheet takes. */
export type JumpTarget = 'row-start' | 'row-end' | 'sheet-start' | 'sheet-end'

/** Every change the sheet takes. */
export type SheetAction =
  | { readonly type: 'focus' }
  | { readonly type: 'blur' }
  | {
      readonly type: 'select'
      readonly position: CellPosition
      readonly extend: boolean
    }
  | { readonly type: 'start-block'; readonly position: CellPosition }
  | { readonly type: 'drag-to'; readonly position: CellPosition }
  | {
      readonly type: 'move'
      readonly rows: number
      readonly columns: number
      readonly extend: boolean
    }
  | {
      readonly type: 'jump'
      readonly target: JumpTarget
      readonly extend: boolean
    }
  | {
      readonly type: 'page'
      readonly direction: 1 | -1
      readonly extend: boolean
    }
  | { readonly type: 'select-all' }
  | { readonly type: 'select-column'; readonly column: number }
  | { readonly type: 'select-row'; readonly row: number }
  | {
      readonly type: 'begin-edit'
      readonly kind: 'type' | 'edit'
      readonly initial: string | null
    }
  | {
      readonly type: 'change-draft'
      readonly draft: string
      readonly origin: 'cell' | 'bar'
    }
  | { readonly type: 'toggle-edit-kind' }
  | { readonly type: 'commit'; readonly then: CommitMove }
  | { readonly type: 'cancel' }
  | { readonly type: 'clear' }
  | { readonly type: 'escape' }
  | { readonly type: 'copy'; readonly text: string }
  | { readonly type: 'cut'; readonly text: string }
  | { readonly type: 'paste'; readonly text: string }
  | { readonly type: 'go-to'; readonly text: string }
  | { readonly type: 'set-range-mode'; readonly isOn: boolean }

/** What the sheet is doing, which the page names. */
type SheetPhase =
  | 'idle'
  | 'selected-cell'
  | 'selected-range'
  | 'editing'
  | 'formula'
  | 'wrong-formula'
  | 'circular-reference'
  | 'after-paste'

/** The name of each phase, as the page says it. */
export const PHASE_NAMES: Readonly<Record<SheetPhase, string>> = {
  idle: 'Idle',
  'selected-cell': 'Selected cell',
  'selected-range': 'Selected range',
  editing: 'Editing',
  formula: 'Formula',
  'wrong-formula': 'Error: wrong formula',
  'circular-reference': 'Error: circular reference',
  'after-paste': 'After paste',
}

/** What a sheet holds when the specimen opens: a small budget with totals, and room to type. */
const START_CONTENTS: SheetContents = {
  A1: 'Item',
  B1: 'Jan',
  C1: 'Feb',
  D1: 'Mar',
  E1: 'Total',
  A2: 'Rent',
  B2: '1200',
  C2: '1200',
  D2: '1200',
  E2: '=SUM(B2:D2)',
  A3: 'Food',
  B3: '420',
  C3: '388',
  D3: '451',
  E3: '=SUM(B3:D3)',
  A4: 'Transport',
  B4: '96',
  C4: '110',
  D4: '87',
  E4: '=SUM(B4:D4)',
  A5: 'Savings',
  B5: '300',
  C5: '300',
  D5: '350',
  E5: '=SUM(B5:D5)',
  A6: 'Total',
  B6: '=SUM(B2:B5)',
  C6: '=SUM(C2:C5)',
  D6: '=SUM(D2:D5)',
  E6: '=SUM(E2:E5)',
  A7: 'Average',
  B7: '=AVERAGE(B2:B5)',
  C7: '=AVERAGE(C2:C5)',
  D7: '=AVERAGE(D2:D5)',
  E7: '=AVERAGE(E2:E5)',
}

/** The sentence the live region holds when the specimen opens. */
const START_MESSAGE =
  'Select a cell, type to replace what it holds, and press Enter. A value that starts with = is a formula.'

/**
 * Makes the state the specimen starts in: the budget, the cell A1 selected, nothing being edited and nothing copied.
 *
 * The specimen calls it once when it mounts.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialSheetState().active // => { row: 0, column: 0 }
 * ```
 */
export function initialSheetState(): SheetState {
  const origin = { row: 0, column: 0 }
  return {
    contents: START_CONTENTS,
    sheet: evaluateSheet(START_CONTENTS),
    anchor: origin,
    extent: origin,
    active: origin,
    edit: null,
    hasFocus: false,
    isTabMoving: false,
    isRangeMode: false,
    copied: null,
    isCopyMarked: false,
    pasted: null,
    recalculated: [],
    message: START_MESSAGE,
  }
}

/**
 * Gives the block that is selected.
 *
 * @param state - The sheet's state.
 * @returns The block between the anchor and the extent; one cell when nothing is extended.
 *
 * @example
 * ```ts
 * selectionOf(initialSheetState()) // => { start: { row: 0, column: 0 }, end: { row: 0, column: 0 } }
 * ```
 */
export function selectionOf(state: SheetState): CellRange {
  return rangeBetween(state.anchor, state.extent)
}

/**
 * Tells whether more than one cell is selected.
 *
 * @param state - The sheet's state.
 * @returns Whether the selection is a block.
 *
 * @example
 * ```ts
 * isBlockSelected(initialSheetState()) // => false
 * ```
 */
export function isBlockSelected(state: SheetState): boolean {
  return cellCountOf(selectionOf(state)) > 1
}

/**
 * Tells whether a cell is in the selected block.
 *
 * @param state - The sheet's state.
 * @param position - The cell's place.
 * @returns Whether the cell is selected.
 *
 * @example
 * ```ts
 * isSelected(initialSheetState(), { row: 0, column: 0 }) // => true
 * ```
 */
export function isSelected(state: SheetState, position: CellPosition): boolean {
  return rangeHas(selectionOf(state), position)
}

/**
 * Gives what the active cell holds, as typed.
 *
 * @param state - The sheet's state.
 * @returns The cell's text; empty for an empty cell.
 *
 * @example
 * ```ts
 * rawAtActive(initialSheetState()) // => 'Item'
 * ```
 */
export function rawAtActive(state: SheetState): string {
  return state.contents[addressOf(state.active)] ?? ''
}

/**
 * Gives what the formula bar shows: the draft while a cell is being edited, else what the active cell holds.
 *
 * @param state - The sheet's state.
 * @returns The bar's text.
 *
 * @example
 * ```ts
 * formulaBarText(initialSheetState()) // => 'Item'
 * ```
 */
export function formulaBarText(state: SheetState): string {
  return state.edit?.draft ?? rawAtActive(state)
}

/**
 * Tells which phase the sheet is in, from what is going on the most to what is going on the least: editing, after a
 * paste, an error in the active cell, a block selected, a formula in the active cell, a selected cell, idle.
 *
 * The status panel names it and the state key explains it.
 *
 * @param state - The sheet's state.
 * @returns The phase.
 *
 * @example
 * ```ts
 * phaseOf(initialSheetState()) // => 'idle'
 * ```
 */
export function phaseOf(state: SheetState): SheetPhase {
  const value = valueIn(state.sheet, state.active)
  // The reader is typing
  if (state.edit !== null) {
    return 'editing'
  }
  // The last thing that happened was a paste
  if (state.pasted !== null) {
    return 'after-paste'
  }
  // The active cell shows an error: a loop gets its own name
  if (value.kind === 'error') {
    return value.error === 'circular' ? 'circular-reference' : 'wrong-formula'
  }
  // A block of cells is selected
  if (isBlockSelected(state)) {
    return 'selected-range'
  }
  // The active cell holds a formula
  if (isFormula(rawAtActive(state))) {
    return 'formula'
  }
  return state.hasFocus ? 'selected-cell' : 'idle'
}
