import {
  SHEET_COLUMNS,
  SHEET_ROWS,
  cellsOf,
  clampToSheet,
  rangeBetween,
} from './cell-address.ts'
import type { CellPosition, CellRange } from './cell-address.ts'
import type { JumpTarget } from './sheet-state.ts'

/** How many rows Page Up and Page Down move: about what a laptop's grid shows at once. */
export const PAGE_ROWS = 5

/**
 * Moves a place by some rows and columns, stopping at the edge of the sheet.
 *
 * @param from - The place.
 * @param rows - How many rows down (negative: up).
 * @param columns - How many columns right (negative: left).
 * @returns The place the move ends at.
 *
 * @example
 * ```ts
 * movedBy({ row: 0, column: 0 }, -1, 2) // => { row: 0, column: 2 }
 * ```
 */
export function movedBy(
  from: CellPosition,
  rows: number,
  columns: number,
): CellPosition {
  return clampToSheet({ row: from.row + rows, column: from.column + columns })
}

/**
 * Finds where Home, End, Control Home and Control End lead from a place.
 *
 * @param from - The place.
 * @param target - What the key asks for: the start or end of the row, or of the sheet.
 * @returns The place it leads to.
 *
 * @example
 * ```ts
 * jumpedTo({ row: 3, column: 2 }, 'row-start') // => { row: 3, column: 0 }
 * jumpedTo({ row: 3, column: 2 }, 'sheet-end') // => { row: 11, column: 5 }
 * ```
 */
export function jumpedTo(from: CellPosition, target: JumpTarget): CellPosition {
  // Each key leads to its own place
  switch (target) {
    case 'row-start':
      return { row: from.row, column: 0 }
    case 'row-end':
      return { row: from.row, column: SHEET_COLUMNS - 1 }
    case 'sheet-start':
      return { row: 0, column: 0 }
    default:
      return { row: SHEET_ROWS - 1, column: SHEET_COLUMNS - 1 }
  }
}

/**
 * Lists the cells of a block in the order a key walks them: along each row, or down each column.
 *
 * @param range - The block.
 * @param order - `row-major` goes left to right and then to the next row (Tab); `column-major` goes top to bottom and
 * then to the next column (Enter).
 * @returns The cells in walking order.
 */
function walkOrder(
  range: CellRange,
  order: 'row-major' | 'column-major',
): CellPosition[] {
  const cells = cellsOf(range)
  // Reading order is the one cellsOf gives; the other sorts by column first
  return order === 'row-major'
    ? cells
    : [...cells].sort(
        (first, second) =>
          first.column - second.column || first.row - second.row,
      )
}

/**
 * Finds the cell a Tab or an Enter goes to. With a block selected the active cell walks inside the block and comes
 * round to its first cell at the end; with one cell selected Tab walks the whole sheet along its rows, stopping at the
 * ends, and Enter goes one row down or up.
 *
 * @param selection - The selected block.
 * @param active - The active cell.
 * @param order - The walking order: `row-major` for Tab, `column-major` for Enter.
 * @param direction - 1 for the next cell, -1 for the one before.
 * @returns The new active cell.
 *
 * @example
 * ```ts
 * const block = { start: { row: 1, column: 1 }, end: { row: 2, column: 2 } }
 * steppedFrom(block, { row: 1, column: 2 }, 'row-major', 1) // => { row: 2, column: 1 }
 * ```
 */
export function steppedFrom(
  selection: CellRange,
  active: CellPosition,
  order: 'row-major' | 'column-major',
  direction: 1 | -1,
): CellPosition {
  const isBlock =
    selection.start.row !== selection.end.row ||
    selection.start.column !== selection.end.column
  // One cell selected: Enter goes down or up, Tab goes along the sheet's rows
  if (!isBlock) {
    return order === 'column-major'
      ? movedBy(active, direction, 0)
      : walkedFrom(
          walkOrder(
            rangeBetween(
              { row: 0, column: 0 },
              { row: SHEET_ROWS - 1, column: SHEET_COLUMNS - 1 },
            ),
            'row-major',
          ),
          active,
          direction,
          false,
        )
  }
  return walkedFrom(walkOrder(selection, order), active, direction, true)
}

/**
 * Takes one step along a list of cells.
 *
 * @param cells - The cells in walking order.
 * @param active - The cell the step starts from.
 * @param direction - 1 or -1.
 * @param wraps - Whether the step past an end comes round to the other end; otherwise it stays at the end.
 * @returns The cell after the step; the first cell when the active cell is not in the list.
 */
function walkedFrom(
  cells: readonly CellPosition[],
  active: CellPosition,
  direction: 1 | -1,
  wraps: boolean,
): CellPosition {
  const index = cells.findIndex(
    (cell) => cell.row === active.row && cell.column === active.column,
  )
  const target = index + direction
  const last = cells.length - 1
  const place = wraps
    ? (target + cells.length) % cells.length
    : Math.min(Math.max(target, 0), last)
  return cells[index === -1 ? 0 : place] ?? active
}
