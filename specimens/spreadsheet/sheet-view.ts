import { addressOf, rangeHas } from './cell-address.ts'
import type { CellPosition } from './cell-address.ts'
import { ERROR_INFO, displayOf } from './cell-value.ts'
import { isSelected, selectionOf } from './sheet-state.ts'
import type { SheetState } from './sheet-state.ts'
import { isFormula, loopOf, valueIn } from './sheet-values.ts'

/** Everything the grid draws of one cell, as plain values, so that a cell redraws only when one of them changes. */
export interface CellView {
  /** The cell's address, such as `B2`. */
  readonly address: string
  /** The cell's row, counted from zero. */
  readonly row: number
  /** The cell's column, counted from zero. */
  readonly column: number
  /** What the cell shows. */
  readonly text: string
  /** What kind of value it shows: a number sits at the right, an error is red. */
  readonly kind: 'number' | 'text' | 'empty' | 'error'
  /** Whether the cell holds a formula. */
  readonly isFormula: boolean
  /** The name a screen reader gives the cell when its text alone would say too little: a formula's, an error's. */
  readonly label: string | undefined
  /** Whether the cell is in the selected block. */
  readonly isSelected: boolean
  /** Whether the cell is the active cell: the one with the focus and the one the formula bar shows. */
  readonly isActive: boolean
  /** Whether the last paste filled the cell. */
  readonly isPasted: boolean
  /** Whether the cell is in the block that was copied and is still marked. */
  readonly isCopied: boolean
  /** Whether the last change recalculated the cell. */
  readonly isRecalculated: boolean
  /** Whether the cell shows a circular reference, the one error with a state of its own. */
  readonly isCircular: boolean
}

/**
 * Words the name of a cell with a formula or an error.
 *
 * @param address - The cell's address.
 * @param raw - What the cell holds as typed.
 * @param state - The sheet's state.
 * @param position - The cell's place.
 * @returns The name; `undefined` for a cell whose text says it all.
 */
function labelOf(
  address: string,
  raw: string,
  state: SheetState,
  position: CellPosition,
): string | undefined {
  const value = valueIn(state.sheet, position)
  // An error says its code, its name and what is wrong
  if (value.kind === 'error') {
    const info = ERROR_INFO[value.error]
    const loop = loopOf(state.sheet, address)
    return `${info.code}, ${info.name}. ${loop === null ? value.detail : `The loop is ${loop}.`}`
  }
  // A formula says its result and then the formula
  return isFormula(raw) ? `${displayOf(value)}, formula ${raw}` : undefined
}

/**
 * Works out what the grid draws of one cell.
 *
 * The grid calls it for each cell on every change of the sheet.
 *
 * @param state - The sheet's state.
 * @param position - The cell's place.
 * @returns The cell's view.
 *
 * @example
 * ```ts
 * cellViewOf(initialSheetState(), { row: 1, column: 1 }).text // => '1,200'
 * ```
 */
export function cellViewOf(
  state: SheetState,
  position: CellPosition,
): CellView {
  const address = addressOf(position)
  const raw = state.contents[address] ?? ''
  const value = valueIn(state.sheet, position)
  const isActive =
    state.active.row === position.row && state.active.column === position.column
  // A cell typed into from the formula bar shows what is typed
  const isPreview = isActive && state.edit?.origin === 'bar'
  return {
    address,
    row: position.row,
    column: position.column,
    text: isPreview ? (state.edit?.draft ?? '') : displayOf(value),
    kind: isPreview ? 'text' : value.kind,
    isFormula: isFormula(raw),
    label: isPreview ? undefined : labelOf(address, raw, state, position),
    isSelected: isSelected(state, position),
    isActive,
    isPasted: state.pasted !== null && rangeHas(state.pasted, position),
    isCopied:
      state.isCopyMarked &&
      state.copied !== null &&
      rangeHas(state.copied.range, position),
    isRecalculated: state.recalculated.includes(address),
    isCircular: value.kind === 'error' && value.error === 'circular',
  }
}

/**
 * Tells whether a column or a row of the grid is inside the selected block, so that its header lights up.
 *
 * @param state - The sheet's state.
 * @param axis - Whether the header is a column's or a row's.
 * @param index - The column's or the row's place.
 * @returns Whether the selected block reaches that column or row.
 *
 * @example
 * ```ts
 * isHeaderSelected(initialSheetState(), 'column', 0) // => true
 * ```
 */
export function isHeaderSelected(
  state: SheetState,
  axis: 'column' | 'row',
  index: number,
): boolean {
  const selection = selectionOf(state)
  return axis === 'column'
    ? index >= selection.start.column && index <= selection.end.column
    : index >= selection.start.row && index <= selection.end.row
}
