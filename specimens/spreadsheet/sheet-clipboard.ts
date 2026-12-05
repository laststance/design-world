import {
  SHEET_COLUMNS,
  SHEET_ROWS,
  addressOf,
  cellsOf,
  rangeLabel,
} from './cell-address.ts'
import type { CellPosition, CellRange } from './cell-address.ts'
import { displayOf } from './cell-value.ts'
import type { CellValue } from './cell-value.ts'
import { parseTabSeparated, toTabSeparated } from './clipboard-text.ts'
import { shiftFormula } from './formula-shift.ts'
import { recalculatedWords, shapeWords } from './sheet-messages.ts'
import { isBlockSelected, selectionOf } from './sheet-state.ts'
import type { SheetState } from './sheet-state.ts'
import { withCell, withContents } from './sheet-update.ts'
import { isFormula, valueIn } from './sheet-values.ts'
import type { SheetContents } from './sheet-values.ts'

/**
 * Writes what a cell is on the clipboard: a number in full, text as it is, an error as its code.
 *
 * @param value - The cell's value.
 * @returns The text.
 */
function clipboardWordsOf(value: CellValue): string {
  // A number goes out without thousands separators, so that another program reads it as a number
  return value.kind === 'number'
    ? String(Number(value.value.toPrecision(12)))
    : displayOf(value)
}

/**
 * Reads each cell of a block through a function, row by row.
 *
 * @param range - The block.
 * @param read - Gives what to take from a cell.
 * @returns One list for each row of the block, one item for each cell of the row.
 */
function rowsOfBlock(
  range: CellRange,
  read: (position: CellPosition) => string,
): string[][] {
  const rows: string[][] = []
  // One list for each row of the block
  for (let row = range.start.row; row <= range.end.row; row += 1) {
    rows.push(
      cellsOf({
        start: { row, column: range.start.column },
        end: { row, column: range.end.column },
      }).map(read),
    )
  }
  return rows
}

/**
 * Reads the text of each cell of a block as typed.
 *
 * @param contents - What each cell holds.
 * @param range - The block.
 * @returns The text of each cell, row by row; empty text for an empty cell.
 */
function rawRowsOf(
  contents: SheetContents,
  range: CellRange,
): readonly (readonly string[])[] {
  return rowsOfBlock(range, (cell) => contents[addressOf(cell)] ?? '')
}

/**
 * Writes the selected block as the text a copy puts on the clipboard: what each cell shows, tab-separated.
 *
 * The copy and cut handlers call it with the state they read, put the text on the clipboard and then dispatch the
 * action that records the copy.
 *
 * @param state - The sheet's state.
 * @returns The text.
 *
 * @example
 * ```ts
 * clipboardTextOf(initialSheetState()) // => 'Item'
 * ```
 */
export function clipboardTextOf(state: SheetState): string {
  return toTabSeparated(
    rowsOfBlock(selectionOf(state), (cell) =>
      clipboardWordsOf(valueIn(state.sheet, cell)),
    ),
  )
}

/**
 * Records a copy: the selected block is remembered, with its text as typed, and marked on the sheet.
 *
 * @param state - The sheet's state.
 * @param text - The text the copy put on the clipboard.
 * @returns The state after the copy.
 *
 * @example
 * ```ts
 * copiedState(initialSheetState(), 'Item').message // => 'Copied A1: 1 row by 1 column.'
 * ```
 */
export function copiedState(state: SheetState, text: string): SheetState {
  const range = selectionOf(state)
  return {
    ...state,
    copied: { text, range, rows: rawRowsOf(state.contents, range) },
    isCopyMarked: true,
    pasted: null,
    recalculated: [],
    isTabMoving: true,
    message: `Copied ${rangeLabel(range)}: ${shapeWords(range)}.`,
  }
}

/**
 * Empties the selected block.
 *
 * @param state - The sheet's state.
 * @param verb - The word the sentence opens with: `Cleared` or `Cut`.
 * @returns The state with the block emptied.
 *
 * @example
 * ```ts
 * clearedState(initialSheetState(), 'Cleared').message // => 'Cleared A1.'
 * ```
 */
export function clearedState(state: SheetState, verb: string): SheetState {
  const range = selectionOf(state)
  const addresses = cellsOf(range).map((cell) => addressOf(cell))
  const emptied = addresses.reduce(
    (contents, address) => withCell(contents, address, ''),
    state.contents,
  )
  const changed = addresses.filter((address) => address in state.contents)
  const next = withContents(state, emptied, changed, new Set(addresses))
  return {
    ...next,
    pasted: null,
    isTabMoving: true,
    message: `${verb} ${rangeLabel(range)}.${recalculatedWords(next.recalculated.length)}`,
  }
}

/**
 * Records a cut: the block is copied, then emptied.
 *
 * @param state - The sheet's state.
 * @param text - The text the cut put on the clipboard.
 * @returns The state after the cut.
 *
 * @example
 * ```ts
 * cutState(initialSheetState(), 'Item').message // => 'Cut A1.'
 * ```
 */
export function cutState(state: SheetState, text: string): SheetState {
  return clearedState(copiedState(state, text), 'Cut')
}

/** Where a paste puts its cells: the block it fills and how it picks the text of each cell. */
interface PasteTarget {
  /** The block the paste fills. */
  readonly range: CellRange
  /** Whether one value fills the whole block. */
  readonly isFill: boolean
  /** How many cells the paste had room for less than the clipboard held. */
  readonly leftOut: boolean
}

/**
 * Works out the block a paste fills: from the selection's top left cell, as large as the clipboard's block and cut off
 * at the sheet's edge; or the whole selection when one value is pasted over a block.
 *
 * @param state - The sheet's state.
 * @param height - How many rows the clipboard holds.
 * @param width - How many cells its widest row holds.
 * @returns The target.
 */
function pasteTargetOf(
  state: SheetState,
  height: number,
  width: number,
): PasteTarget {
  const selection = selectionOf(state)
  // One value pasted over a block fills the block
  if (height === 1 && width === 1 && isBlockSelected(state)) {
    return { range: selection, isFill: true, leftOut: false }
  }
  const lastRow = Math.min(selection.start.row + height - 1, SHEET_ROWS - 1)
  const lastColumn = Math.min(
    selection.start.column + width - 1,
    SHEET_COLUMNS - 1,
  )
  return {
    range: {
      start: selection.start,
      end: { row: lastRow, column: lastColumn },
    },
    isFill: false,
    leftOut:
      lastRow - selection.start.row + 1 < height ||
      lastColumn - selection.start.column + 1 < width,
  }
}

/** What a paste takes its cells' text from. */
interface PasteSource {
  /** The text of each cell, row by row. */
  readonly rows: readonly (readonly string[])[]
  /** The place of the top left cell of the block the text was copied from; `null` for text that came from elsewhere. */
  readonly origin: CellPosition | null
}

/**
 * Finds what the clipboard's text stands for: the cells copied on this sheet when the text is the very text that copy
 * put on the clipboard (so that formulas come across), and cells read from the text otherwise.
 *
 * @param state - The sheet's state.
 * @param text - The clipboard's text.
 * @returns The text of each cell and where it was copied from.
 */
function pasteSourceOf(state: SheetState, text: string): PasteSource {
  // The reader copied here and pasted the same text back: the cells come with their formulas
  if (state.copied?.text === text) {
    return { rows: state.copied.rows, origin: state.copied.range.start }
  }
  return { rows: parseTabSeparated(text), origin: null }
}

/**
 * Works out the text each cell of the target block takes.
 *
 * @param source - What the paste takes its cells from.
 * @param target - The block it fills.
 * @returns The text for each address of the block.
 */
function pastedTexts(
  source: PasteSource,
  target: PasteTarget,
): Map<string, string> {
  const texts = new Map<string, string>()
  // Each cell of the block takes the clipboard's cell at its place in the block (the one cell, for a fill)
  for (const position of cellsOf(target.range)) {
    const sourceRow = target.isFill ? 0 : position.row - target.range.start.row
    const sourceColumn = target.isFill
      ? 0
      : position.column - target.range.start.column
    const text = source.rows[sourceRow]?.[sourceColumn] ?? ''
    // A formula copied on this sheet moves its references by as far as the cell moved
    texts.set(
      addressOf(position),
      source.origin !== null && isFormula(text)
        ? shiftFormula(
            text,
            position.row - (source.origin.row + sourceRow),
            position.column - (source.origin.column + sourceColumn),
          )
        : text,
    )
  }
  return texts
}

/**
 * Records a paste: the clipboard's cells fill a block from the selection's top left cell, the sheet is worked out again
 * and the filled block is selected and marked.
 *
 * @param state - The sheet's state.
 * @param text - The text the clipboard holds.
 * @returns The state after the paste; the same cells and a sentence that says why when the clipboard held no text.
 *
 * @example
 * ```ts
 * pastedState(initialSheetState(), 'a\tb\nc\td').message // => 'Pasted 2 rows by 2 columns at A1:B2.'
 * ```
 */
export function pastedState(state: SheetState, text: string): SheetState {
  const source = pasteSourceOf(state, text)
  const height = source.rows.length
  const width = Math.max(0, ...source.rows.map((row) => row.length))
  // A clipboard with no cells has nothing to put on the sheet
  if (height === 0 || width === 0) {
    return {
      ...state,
      message: 'Nothing was pasted. The clipboard holds no text.',
    }
  }
  const target = pasteTargetOf(state, height, width)
  const texts = pastedTexts(source, target)
  const contents = [...texts].reduce(
    (current, [address, cellText]) => withCell(current, address, cellText),
    state.contents,
  )
  const next = withContents(
    state,
    contents,
    [...texts.keys()],
    new Set(texts.keys()),
  )
  const leftOutWords = target.leftOut
    ? ' Cells past the edge of the sheet were left out.'
    : ''
  return {
    ...next,
    anchor: target.range.start,
    extent: target.range.end,
    active: target.range.start,
    edit: null,
    pasted: target.range,
    isTabMoving: true,
    message: `Pasted ${shapeWords(target.range)} at ${rangeLabel(target.range)}.${leftOutWords}${recalculatedWords(next.recalculated.length)}`,
  }
}
