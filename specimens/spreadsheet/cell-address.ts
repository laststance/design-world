/** How many rows the sheet has. */
export const SHEET_ROWS = 12

/** How many columns the sheet has (A to F). */
export const SHEET_COLUMNS = 6

/** The number of letters in the alphabet, which the column names count in. */
const LETTER_COUNT = 26

/** The code of the letter A, the name of the first column. */
const FIRST_LETTER_CODE = 'A'.codePointAt(0) ?? 65

/** A cell's place in the sheet, counted from zero: row 0, column 0 is A1. */
export interface CellPosition {
  readonly row: number
  readonly column: number
}

/** A block of cells: its top left cell and its bottom right cell. */
export interface CellRange {
  readonly start: CellPosition
  readonly end: CellPosition
}

/**
 * Names a column by its letters, the way a spreadsheet does: A to Z, then AA, AB and on.
 *
 * The grid's headers, the name box and the formula parser's references all call it.
 *
 * @param column - The column's place, counted from zero.
 * @returns The letters.
 *
 * @example
 * ```ts
 * columnLabel(0) // => 'A'
 * columnLabel(27) // => 'AB'
 * ```
 */
export function columnLabel(column: number): string {
  let letters = ''
  // Each pass takes the last letter off the number, in base 26 with no zero
  for (
    let rest = column + 1;
    rest > 0;
    rest = Math.floor((rest - 1) / LETTER_COUNT)
  ) {
    letters = `${String.fromCodePoint(FIRST_LETTER_CODE + ((rest - 1) % LETTER_COUNT))}${letters}`
  }
  return letters
}

/**
 * Reads a column's letters back into its place.
 *
 * @param letters - The letters, in either case: `B`, `ab`.
 * @returns The column's place counted from zero.
 *
 * @example
 * ```ts
 * columnOfLabel('B') // => 1
 * columnOfLabel('ab') // => 27
 * ```
 */
export function columnOfLabel(letters: string): number {
  let place = 0
  // Each letter shifts what came before it by one place of base 26
  for (const letter of letters.toUpperCase()) {
    place =
      place * LETTER_COUNT +
      ((letter.codePointAt(0) ?? FIRST_LETTER_CODE) - FIRST_LETTER_CODE + 1)
  }
  return place - 1
}

/**
 * Writes a cell's address as a spreadsheet does: its column letters and its row number.
 *
 * @param position - The cell's place.
 * @returns The address, such as `B3`.
 *
 * @example
 * ```ts
 * addressOf({ row: 2, column: 1 }) // => 'B3'
 * ```
 */
export function addressOf(position: CellPosition): string {
  return `${columnLabel(position.column)}${String(position.row + 1)}`
}

/** An address as typed: letters, then digits, in either case. */
const ADDRESS_PATTERN = /^([A-Za-z]{1,3})(\d{1,4})$/u

/**
 * Tells whether a place lies inside the sheet.
 *
 * @param position - The place.
 * @returns Whether it names a cell of the sheet.
 *
 * @example
 * ```ts
 * isInSheet({ row: 11, column: 5 }) // => true
 * isInSheet({ row: 12, column: 0 }) // => false
 * ```
 */
export function isInSheet(position: CellPosition): boolean {
  return (
    position.row >= 0 &&
    position.row < SHEET_ROWS &&
    position.column >= 0 &&
    position.column < SHEET_COLUMNS
  )
}

/**
 * Reads an address typed in the name box.
 *
 * @param text - What was typed: `c5`, ` B2 `.
 * @returns The cell's place, or `null` when the text is no address of a cell of the sheet.
 *
 * @example
 * ```ts
 * parseAddress('c5') // => { row: 4, column: 2 }
 * parseAddress('G1') // => null
 * ```
 */
export function parseAddress(text: string): CellPosition | null {
  const match = ADDRESS_PATTERN.exec(text.trim())
  const letters = match?.[1]
  const digits = match?.[2]
  // Text that is not letters and digits names no cell
  if (letters === undefined || digits === undefined) {
    return null
  }
  const position = {
    row: Number(digits) - 1,
    column: columnOfLabel(letters),
  }
  return isInSheet(position) ? position : null
}

/**
 * Puts two corners in order: the top left one first.
 *
 * @param first - One corner.
 * @param second - The opposite corner.
 * @returns The range between them.
 *
 * @example
 * ```ts
 * rangeBetween({ row: 3, column: 3 }, { row: 1, column: 0 })
 * // => { start: { row: 1, column: 0 }, end: { row: 3, column: 3 } }
 * ```
 */
export function rangeBetween(
  first: CellPosition,
  second: CellPosition,
): CellRange {
  return {
    start: {
      row: Math.min(first.row, second.row),
      column: Math.min(first.column, second.column),
    },
    end: {
      row: Math.max(first.row, second.row),
      column: Math.max(first.column, second.column),
    },
  }
}

/**
 * Reads a cell or a range typed in the name box.
 *
 * @param text - What was typed: `C5` or `B2:D4`, in either case.
 * @returns The range (one cell for a single address), or `null` when any part names no cell of the sheet.
 *
 * @example
 * ```ts
 * parseRange('d4:b2') // => { start: { row: 1, column: 1 }, end: { row: 3, column: 3 } }
 * parseRange('B2:Z9') // => null
 * ```
 */
export function parseRange(text: string): CellRange | null {
  const [first = '', second, ...rest] = text.split(':')
  const start = parseAddress(first)
  const end = second === undefined ? start : parseAddress(second)
  // A part that names no cell, or a third part, is no range
  if (start === null || end === null || rest.length > 0) {
    return null
  }
  return rangeBetween(start, end)
}

/**
 * Writes a range the way the name box shows it: one address for a single cell, two for a block.
 *
 * @param range - The range.
 * @returns For example `B2` or `B2:D4`.
 *
 * @example
 * ```ts
 * rangeLabel({ start: { row: 1, column: 1 }, end: { row: 3, column: 3 } }) // => 'B2:D4'
 * ```
 */
export function rangeLabel(range: CellRange): string {
  const start = addressOf(range.start)
  const end = addressOf(range.end)
  return start === end ? start : `${start}:${end}`
}

/**
 * Tells how many cells a range holds.
 *
 * @param range - The range.
 * @returns Its rows times its columns.
 *
 * @example
 * ```ts
 * cellCountOf({ start: { row: 1, column: 1 }, end: { row: 3, column: 3 } }) // => 9
 * ```
 */
export function cellCountOf(range: CellRange): number {
  return (
    (range.end.row - range.start.row + 1) *
    (range.end.column - range.start.column + 1)
  )
}

/**
 * Lists the cells of a range, row by row, left to right.
 *
 * @param range - The range.
 * @returns The places of its cells in reading order.
 *
 * @example
 * ```ts
 * cellsOf({ start: { row: 0, column: 0 }, end: { row: 0, column: 1 } })
 * // => [{ row: 0, column: 0 }, { row: 0, column: 1 }]
 * ```
 */
export function cellsOf(range: CellRange): CellPosition[] {
  const cells: CellPosition[] = []
  // Rows from the top, and each row from the left
  for (let row = range.start.row; row <= range.end.row; row += 1) {
    // And across each row from its first column
    for (
      let column = range.start.column;
      column <= range.end.column;
      column += 1
    ) {
      cells.push({ row, column })
    }
  }
  return cells
}

/**
 * Tells whether a range holds a cell.
 *
 * @param range - The range.
 * @param position - The cell's place.
 * @returns Whether the cell lies in the range, edges included.
 *
 * @example
 * ```ts
 * rangeHas({ start: { row: 1, column: 1 }, end: { row: 3, column: 3 } }, { row: 2, column: 2 }) // => true
 * ```
 */
export function rangeHas(range: CellRange, position: CellPosition): boolean {
  return (
    position.row >= range.start.row &&
    position.row <= range.end.row &&
    position.column >= range.start.column &&
    position.column <= range.end.column
  )
}

/**
 * Keeps a place inside the sheet: a place past an edge stands on the edge.
 *
 * @param position - The place.
 * @returns The nearest place that lies in the sheet.
 *
 * @example
 * ```ts
 * clampToSheet({ row: -1, column: 9 }) // => { row: 0, column: 5 }
 * ```
 */
export function clampToSheet(position: CellPosition): CellPosition {
  return {
    row: Math.min(Math.max(position.row, 0), SHEET_ROWS - 1),
    column: Math.min(Math.max(position.column, 0), SHEET_COLUMNS - 1),
  }
}
