import { columnLabel } from './cell-address.ts'
import {
  BROKEN_REFERENCE_TEXT,
  referenceOfWord,
  tokenize,
} from './formula-parser.ts'
import type { Token } from './formula-parser.ts'

/**
 * Writes a reference moved by some rows and columns, keeping its pinned parts where they are.
 *
 * @param word - The reference as written, such as `B2` or `$B$2`.
 * @param rowOffset - How many rows to move it down (negative: up).
 * @param columnOffset - How many columns to move it right (negative: left).
 * @returns The moved reference as written, or the broken-reference text when it would leave the sheet's top or left edge; `null` when the word is no reference.
 */
function shiftedWord(
  word: string,
  rowOffset: number,
  columnOffset: number,
): string | null {
  const reference = referenceOfWord(word)
  // A word that is no reference stays as it is
  if (reference === null) {
    return null
  }
  const row = reference.isRowPinned ? reference.row : reference.row + rowOffset
  const column = reference.isColumnPinned
    ? reference.column
    : reference.column + columnOffset
  // A reference that moves past the top or the left edge points at nothing
  if (row < 0 || column < 0) {
    return BROKEN_REFERENCE_TEXT
  }
  return `${reference.isColumnPinned ? '$' : ''}${columnLabel(column)}${reference.isRowPinned ? '$' : ''}${String(row + 1)}`
}

/**
 * Tells whether a word token is a function's name: a bracket comes right after it.
 *
 * @param tokens - The formula's tokens.
 * @param index - The word's place among them.
 * @returns Whether the next token is an opening bracket.
 */
function isCallName(tokens: readonly Token[], index: number): boolean {
  const following = tokens[index + 1]
  return following?.kind === 'symbol' && following.text === '('
}

/**
 * Moves the cell references of a formula as a copy and paste does: a reference moves by as many rows and columns as the
 * formula moved, except the parts pinned with `$`. A reference that would move past the top or the left edge becomes
 * the broken-reference text `#REF!`. Everything else in the formula, spaces included, stays as typed.
 *
 * The paste of a range that was copied from this sheet calls it for each formula.
 *
 * @param formula - A cell's text that starts with `=`.
 * @param rowOffset - How many rows the formula moved down (negative: up).
 * @param columnOffset - How many columns the formula moved right (negative: left).
 * @returns The formula with its references moved; the text itself when it cannot be read.
 *
 * @example
 * ```ts
 * shiftFormula('=SUM(B2:B5)+$A$1', 0, 1) // => '=SUM(C2:C5)+$A$1'
 * shiftFormula('=A1', -1, 0) // => '=#REF!'
 * ```
 */
export function shiftFormula(
  formula: string,
  rowOffset: number,
  columnOffset: number,
): string {
  const body = formula.slice(1)
  const tokenized = tokenize(body)
  // A formula that cannot be cut into pieces is pasted as it stands
  if (!tokenized.ok) {
    return formula
  }
  let shifted = body
  // From the last token to the first, so that a longer or shorter reference moves none of the places still to be read
  for (let index = tokenized.tokens.length - 1; index >= 0; index -= 1) {
    const token = tokenized.tokens[index]
    // Only a word that is a reference and no function's name moves
    if (token?.kind !== 'word' || isCallName(tokenized.tokens, index)) {
      continue
    }
    const moved = shiftedWord(token.text, rowOffset, columnOffset)
    // A word that is no reference keeps its place in the text
    if (moved !== null) {
      shifted = `${shifted.slice(0, token.start)}${moved}${shifted.slice(token.end)}`
    }
  }
  return `=${shifted}`
}
