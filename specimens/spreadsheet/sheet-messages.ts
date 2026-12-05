import { cellCountOf, rangeLabel } from './cell-address.ts'
import type { CellRange } from './cell-address.ts'
import { ERROR_INFO, displayOf } from './cell-value.ts'
import type { CellValue } from './cell-value.ts'

/**
 * Writes a count with its noun.
 *
 * @param count - The count.
 * @param noun - The noun in the singular.
 * @returns For example `1 row` or `3 rows`.
 *
 * @example
 * ```ts
 * countWords(3, 'row') // => '3 rows'
 * ```
 */
function countWords(count: number, noun: string): string {
  return `${String(count)} ${noun}${count === 1 ? '' : 's'}`
}

/**
 * Writes the shape of a block in words.
 *
 * @param range - The block.
 * @returns For example `2 rows by 3 columns`.
 *
 * @example
 * ```ts
 * shapeWords({ start: { row: 1, column: 1 }, end: { row: 2, column: 3 } }) // => '2 rows by 3 columns'
 * ```
 */
export function shapeWords(range: CellRange): string {
  const rows = range.end.row - range.start.row + 1
  const columns = range.end.column - range.start.column + 1
  return `${countWords(rows, 'row')} by ${countWords(columns, 'column')}`
}

/**
 * Says which block is selected, for the live region.
 *
 * @param range - The selected block.
 * @returns A sentence such as `Selected B2 to D4, 9 cells.`
 *
 * @example
 * ```ts
 * selectedWords({ start: { row: 1, column: 1 }, end: { row: 3, column: 3 } }) // => 'Selected B2 to D4, 9 cells.'
 * ```
 */
export function selectedWords(range: CellRange): string {
  const label = rangeLabel(range)
  return `Selected ${label.replace(':', ' to ')}, ${countWords(cellCountOf(range), 'cell')}.`
}

/**
 * Says how many cells were recalculated because a cell they depend on changed.
 *
 * @param count - How many cells.
 * @returns A sentence, or an empty string when no cell depends on the change.
 *
 * @example
 * ```ts
 * recalculatedWords(2) // => ' 2 cells that depend on it were recalculated.'
 * ```
 */
export function recalculatedWords(count: number): string {
  // A change that nothing depends on has nothing to add
  if (count === 0) {
    return ''
  }
  return count === 1
    ? ' 1 cell that depends on it was recalculated.'
    : ` ${String(count)} cells that depend on it were recalculated.`
}

/** What {@link committedWords} says a cell now holds. */
interface CommittedCell {
  /** The cell's address. */
  readonly address: string
  /** What the cell holds as typed. */
  readonly raw: string
  /** What the cell shows. */
  readonly value: CellValue
  /** The loop the cell is in, written as a chain of addresses; `null` outside a loop. */
  readonly loop: string | null
}

/**
 * Says what a cell holds after an edit, in a sentence for the live region: a plain value, a formula and its result, or
 * a formula that went wrong and why.
 *
 * @param cell - The cell, what it holds and what it shows.
 * @returns The sentence.
 *
 * @example
 * ```ts
 * committedWords({ address: 'B2', raw: '1200', value: { kind: 'number', value: 1200 }, loop: null }) // => 'B2 is now 1200.'
 * ```
 */
export function committedWords(cell: CommittedCell): string {
  // A cell with nothing in it
  if (cell.raw === '') {
    return `${cell.address} is now empty.`
  }
  // Anything that is no formula is said as typed
  if (!cell.raw.startsWith('=')) {
    return `${cell.address} is now ${cell.raw}.`
  }
  // A formula that went wrong says which mistake and what is wrong
  if (cell.value.kind === 'error') {
    const info = ERROR_INFO[cell.value.error]
    const reason =
      cell.loop === null
        ? cell.value.detail
        : `${info.sentence} The loop is ${cell.loop}.`
    return `${cell.address} holds ${cell.raw} and shows ${info.code}, ${info.name}. ${reason}`
  }
  return `${cell.address} holds ${cell.raw} and shows ${displayOf(cell.value)}.`
}
