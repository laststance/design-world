/** The character that ends a cell in text copied from a sheet. */
const CELL_END = '\t'

/** The character that ends a row. */
const ROW_END = '\n'

/** The quote that wraps a cell whose text holds a tab, a line break or a quote. */
const QUOTE = '"'

/**
 * Writes cells as the text a sheet puts on the clipboard: a tab after each cell of a row, a line break after each row.
 * A cell whose text holds a tab, a line break or a quote is wrapped in quotes, with each quote inside doubled, so that
 * pasting it into another sheet gives the same cell back.
 *
 * Copy and Cut call it with the typed contents of the selected range.
 *
 * @param rows - The cells' text, row by row.
 * @returns The text to put on the clipboard.
 *
 * @example
 * ```ts
 * toTabSeparated([['Rent', '1200'], ['Food', '420']]) // => 'Rent\t1200\nFood\t420'
 * ```
 */
export function toTabSeparated(rows: readonly (readonly string[])[]): string {
  return rows
    .map((row) =>
      row
        .map((cell) =>
          /[\t\n\r"]/u.test(cell)
            ? `${QUOTE}${cell.replaceAll(QUOTE, `${QUOTE}${QUOTE}`)}${QUOTE}`
            : cell,
        )
        .join(CELL_END),
    )
    .join(ROW_END)
}

/** The parts of text being read into rows: the rows so far, the row and the cell in hand, and whether a quote is open. */
interface ReadState {
  rows: string[][]
  row: string[]
  cell: string
  isQuoted: boolean
}

/**
 * Reads one character into the state.
 *
 * @param state - The state, which the function changes.
 * @param character - The character.
 * @param next - The character after it, which tells a doubled quote from a closing one.
 * @returns How many characters were taken: two for a doubled quote, one otherwise.
 */
function readCharacter(
  state: ReadState,
  character: string,
  next: string | undefined,
): number {
  // Inside quotes a doubled quote is one quote, a single quote closes, and every other character is text
  if (state.isQuoted) {
    // A doubled quote inside quotes is one quote of the text
    if (character === QUOTE && next === QUOTE) {
      state.cell += QUOTE
      return 2
    }
    state.isQuoted = character !== QUOTE
    state.cell += character === QUOTE ? '' : character
    return 1
  }
  // A quote at the start of a cell opens quoted text
  if (character === QUOTE && state.cell === '') {
    state.isQuoted = true
    return 1
  }
  // A tab ends the cell; a line break ends the cell and the row
  if (character === CELL_END || character === ROW_END) {
    state.row.push(state.cell)
    state.cell = ''
    // A line break also ends the row
    if (character === ROW_END) {
      state.rows.push(state.row)
      state.row = []
    }
    return 1
  }
  state.cell += character
  return 1
}

/**
 * Reads text from the clipboard into cells: tabs separate the cells of a row and line breaks the rows. A cell wrapped
 * in quotes may hold tabs and line breaks. One line break at the very end is no row of its own, which is how a sheet
 * ends the text it copies. Text with no tab and no line break is one cell.
 *
 * The paste calls it with what the clipboard holds.
 *
 * @param text - The clipboard's text.
 * @returns The cells' text, row by row; no rows for empty text.
 *
 * @example
 * ```ts
 * parseTabSeparated('Rent\t1200\r\nFood\t420\n') // => [['Rent', '1200'], ['Food', '420']]
 * ```
 */
export function parseTabSeparated(text: string): string[][] {
  const state: ReadState = { rows: [], row: [], cell: '', isQuoted: false }
  const characters = Array.from(
    text.replaceAll('\r\n', '\n').replaceAll('\r', '\n'),
  )
  // Each pass reads one character, or two when they are a doubled quote
  for (let index = 0; index < characters.length;) {
    index += readCharacter(
      state,
      characters[index] ?? '',
      characters[index + 1],
    )
  }
  // What is left in hand is the last cell of the last row, unless the text ended with a line break
  if (state.cell !== '' || state.row.length > 0) {
    state.rows.push([...state.row, state.cell])
  }
  return state.rows
}
