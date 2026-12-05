import {
  addressOf,
  cellsOf,
  isInSheet,
  parseAddress,
  rangeBetween,
} from './cell-address.ts'
import type { CellPosition } from './cell-address.ts'
import { EMPTY_VALUE, errorValue, literalValueOf } from './cell-value.ts'
import type { CellValue } from './cell-value.ts'
import { evaluateExpression } from './formula-evaluator.ts'
import { parseFormula } from './formula-parser.ts'
import type { CellReference, Expression } from './formula-parser.ts'

/** What each cell of a sheet holds as typed: its address (`B2`) to its text. A cell with nothing in it has no entry. */
export type SheetContents = Readonly<Record<string, string>>

/** The result of working a whole sheet out. */
export interface SheetValues {
  /** The value of each cell that holds something, by address. */
  readonly values: ReadonlyMap<string, CellValue>
  /** For each cell that is part of a loop, the addresses of the loop in the order they depend on each other. */
  readonly loops: ReadonlyMap<string, readonly string[]>
}

/**
 * Tells whether a cell's text is a formula.
 *
 * @param text - What the cell holds.
 * @returns Whether it starts with `=`.
 *
 * @example
 * ```ts
 * isFormula('=SUM(B2:B5)') // => true
 * isFormula('1200') // => false
 * ```
 */
export function isFormula(text: string): boolean {
  return text.startsWith('=')
}

/**
 * Looks at a cell's value in a worked-out sheet.
 *
 * @param sheet - The worked-out sheet.
 * @param position - The cell's place.
 * @returns The cell's value; an empty value for a cell that holds nothing.
 *
 * @example
 * ```ts
 * valueIn(evaluateSheet({ A1: '4' }), { row: 0, column: 0 }) // => { kind: 'number', value: 4 }
 * ```
 */
export function valueIn(sheet: SheetValues, position: CellPosition): CellValue {
  return sheet.values.get(addressOf(position)) ?? EMPTY_VALUE
}

/**
 * Works out every cell of a sheet. A formula is read once; a cell that a formula needs is worked out first, and a cell
 * that turns up again while it is being worked out is part of a loop: it and everything that needs it shows the
 * circular-reference error.
 *
 * The specimen calls it after each change of the sheet's contents, so that every cell that depends on a changed cell
 * shows its new value.
 *
 * @param contents - What each cell holds as typed.
 * @returns The value of each cell that holds something, and the loops.
 *
 * @example
 * ```ts
 * evaluateSheet({ A1: '2', B1: '=A1*3' }).values.get('B1') // => { kind: 'number', value: 6 }
 * ```
 */
export function evaluateSheet(contents: SheetContents): SheetValues {
  const settled = new Map<string, CellValue>()
  const loops = new Map<string, readonly string[]>()
  // The addresses being worked out now, from the first one asked for to the one in hand
  const inProgress: string[] = []

  const valueAt = (position: CellPosition): CellValue => {
    const address = addressOf(position)
    const known = settled.get(address)
    // A cell worked out already keeps its value
    if (known !== undefined) {
      return known
    }
    const loopStart = inProgress.indexOf(address)
    // A cell that is asked for while it is being worked out closes a loop
    if (loopStart !== -1) {
      const loop = inProgress.slice(loopStart)
      // Each cell of the loop learns the loop it is in
      for (const member of loop) {
        loops.set(member, loop)
      }
      return errorValue('circular')
    }
    inProgress.push(address)
    const value = valueOfText(contents[address] ?? '', { valueAt })
    inProgress.pop()
    settled.set(address, value)
    return value
  }

  // Every cell that holds something is worked out, whatever order they stand in
  for (const address of Object.keys(contents)) {
    const position = parseAddress(address)
    // An address off the sheet holds nothing the grid shows
    if (position !== null) {
      valueAt(position)
    }
  }
  return { values: settled, loops }
}

/**
 * Works out the value of one cell's text.
 *
 * @param text - What the cell holds.
 * @param lookup - Gives the value of the cells a formula refers to.
 * @returns A number, text, nothing, or the error of a formula.
 */
function valueOfText(
  text: string,
  lookup: { valueAt(position: CellPosition): CellValue },
): CellValue {
  // Anything that is no formula is a number, text or nothing
  if (!isFormula(text)) {
    return literalValueOf(text)
  }
  const parsed = parseFormula(text.slice(1))
  // A formula that cannot be read is a wrong formula, with the sentence that says where
  if (!parsed.ok) {
    return errorValue('syntax', parsed.message)
  }
  const result = evaluateExpression(parsed.expression, lookup)
  // A formula that only points at an empty cell shows zero, as a spreadsheet does
  return result.kind === 'empty' ? { kind: 'number', value: 0 } : result
}

/**
 * Writes the loop a cell is part of as a chain of addresses that comes back to where it started.
 *
 * @param sheet - The worked-out sheet.
 * @param address - The cell's address.
 * @returns For example `A1 to B1 to A1`; `null` for a cell that is in no loop (one that only depends on a loop).
 *
 * @example
 * ```ts
 * loopOf(evaluateSheet({ A1: '=B1', B1: '=A1' }), 'B1') // => 'B1 to A1 to B1'
 * ```
 */
export function loopOf(sheet: SheetValues, address: string): string | null {
  const loop = sheet.loops.get(address)
  const at = loop?.indexOf(address) ?? -1
  // A cell that is in no loop has none to name
  if (loop === undefined || at === -1) {
    return null
  }
  const turned = [...loop.slice(at), ...loop.slice(0, at), address]
  return turned.join(' to ')
}

/**
 * Lists the cells a reference stands for: itself, or each cell of a block.
 *
 * @param expression - A node of a formula's tree.
 * @returns The addresses of the cells of the sheet that it refers to, including those inside its arguments.
 */
function addressesIn(expression: Expression): string[] {
  // A cell, a block, a call or an operation holds the cells it reads
  switch (expression.type) {
    case 'reference':
      return addressesOfBlock(expression.reference, expression.reference)
    case 'range':
      return addressesOfBlock(expression.start, expression.end)
    case 'call':
      return expression.args.flatMap(addressesIn)
    case 'unary':
      return addressesIn(expression.operand)
    case 'binary':
      return [...addressesIn(expression.left), ...addressesIn(expression.right)]
    default:
      return []
  }
}

/**
 * Lists the addresses of the cells of a block, leaving out those off the sheet.
 *
 * @param start - One end of the block.
 * @param end - The other end.
 * @returns The addresses.
 */
function addressesOfBlock(start: CellReference, end: CellReference): string[] {
  return cellsOf(
    rangeBetween(
      { row: start.row, column: start.column },
      { row: end.row, column: end.column },
    ),
  )
    .filter((cell) => isInSheet(cell))
    .map((cell) => addressOf(cell))
}

/**
 * Lists the cells that a formula refers to.
 *
 * @param text - What a cell holds.
 * @returns The addresses its formula reads; none for a cell that holds no formula or a formula that cannot be read.
 *
 * @example
 * ```ts
 * referencesOf('=SUM(B2:B3)+C1') // => ['B2', 'B3', 'C1']
 * ```
 */
export function referencesOf(text: string): string[] {
  // Only a formula refers to other cells
  if (!isFormula(text)) {
    return []
  }
  const parsed = parseFormula(text.slice(1))
  return parsed.ok ? addressesIn(parsed.expression) : []
}

/**
 * Finds every cell that depends on a cell, directly or through other cells: the cells that must be worked out again
 * when it changes.
 *
 * The specimen calls it after a change, to mark the cells that were recalculated.
 *
 * @param contents - What each cell holds as typed.
 * @param address - The cell that changed.
 * @returns The addresses that depend on it, not including itself unless it is in a loop, in sheet order.
 *
 * @example
 * ```ts
 * dependentsOf({ A1: '2', B1: '=A1*3', C1: '=B1+1', D1: '5' }, 'A1') // => ['B1', 'C1']
 * ```
 */
export function dependentsOf(
  contents: SheetContents,
  address: string,
): string[] {
  const readers = new Map<string, string[]>()
  // Each referenced cell remembers the cells whose formulas read it
  for (const [reader, text] of Object.entries(contents)) {
    // And each cell its formula reads
    for (const referenced of referencesOf(text)) {
      readers.set(referenced, [...(readers.get(referenced) ?? []), reader])
    }
  }
  const found = new Set<string>()
  const waiting = [address]
  // Each pass takes a cell and adds the cells that read it, until no new cell turns up
  for (let next = waiting.shift(); next !== undefined; next = waiting.shift()) {
    // Each cell that reads the one in hand
    for (const reader of readers.get(next) ?? []) {
      // A cell found already is not looked at twice, which also ends a loop
      if (!found.has(reader)) {
        found.add(reader)
        waiting.push(reader)
      }
    }
  }
  return [...found].sort(compareAddresses)
}

/**
 * Orders two addresses the way a sheet reads: by row, then by column.
 *
 * @param first - One address.
 * @param second - Another address.
 * @returns A negative number when the first comes first.
 */
function compareAddresses(first: string, second: string): number {
  const one = parseAddress(first)
  const two = parseAddress(second)
  // An address off the sheet has no place to order by
  if (one === null || two === null) {
    return 0
  }
  return one.row - two.row || one.column - two.column
}
