import { cellsOf, isInSheet, rangeBetween } from './cell-address.ts'
import type { CellPosition } from './cell-address.ts'
import { errorValue } from './cell-value.ts'
import type { CellValue } from './cell-value.ts'
import type { CellReference, Expression } from './formula-parser.ts'

/** What the evaluation asks of the sheet: the value of any cell on it. */
interface ValueLookup {
  /** Gives a cell's value; the cell lies on the sheet. */
  valueAt(position: CellPosition): CellValue
}

/** What a function takes from its arguments: the numbers they hold, or the first error they hold. */
type Collected =
  | { readonly ok: true; readonly numbers: readonly number[] }
  | { readonly ok: false; readonly error: CellValue }

/** A function of the sheet: it works on the numbers its arguments hold. */
type SheetFunction = (numbers: readonly number[]) => CellValue

/** Makes the value of a number, or an error when the number is no number a cell can hold (too large, or not a number). */
function numberOrError(value: number): CellValue {
  return Number.isFinite(value)
    ? { kind: 'number', value }
    : errorValue('value', 'The result is too large to hold.')
}

/**
 * The functions of the sheet, by name. SUM, AVERAGE, MIN and MAX read the numbers of their arguments (text and empty
 * cells are skipped, an error is the result); COUNT counts the numbers and skips errors too.
 */
const FUNCTIONS: Readonly<Record<string, SheetFunction>> = {
  SUM: (numbers) =>
    numberOrError(numbers.reduce((total, number) => total + number, 0)),
  AVERAGE: (numbers) =>
    numbers.length === 0
      ? errorValue('divide-by-zero', 'AVERAGE found no numbers to divide by.')
      : numberOrError(
          numbers.reduce((total, number) => total + number, 0) / numbers.length,
        ),
  MIN: (numbers) =>
    numbers.length === 0
      ? { kind: 'number', value: 0 }
      : numberOrError(Math.min(...numbers)),
  MAX: (numbers) =>
    numbers.length === 0
      ? { kind: 'number', value: 0 }
      : numberOrError(Math.max(...numbers)),
  COUNT: (numbers) => ({ kind: 'number', value: numbers.length }),
}

/**
 * Turns the value of a cell into a number for arithmetic: an empty cell is zero, text is a mistake and an error stays
 * the error.
 *
 * @param value - The value.
 * @returns A number value, or the error.
 */
function toNumber(value: CellValue): CellValue {
  // An empty cell is zero, text is a mistake, and the rest stay as they are
  switch (value.kind) {
    case 'empty':
      return { kind: 'number', value: 0 }
    case 'text':
      return errorValue('value', `"${value.value}" is text, not a number.`)
    default:
      return value
  }
}

/**
 * Reads the value of a cell reference: the cell's value, or a reference error when it lies off the sheet.
 *
 * @param reference - The reference.
 * @param lookup - The sheet's values.
 * @returns The value.
 */
function valueOfReference(
  reference: CellReference,
  lookup: ValueLookup,
): CellValue {
  const position = { row: reference.row, column: reference.column }
  return isInSheet(position)
    ? lookup.valueAt(position)
    : errorValue('reference')
}

/**
 * Lists the cells of a block, or says it lies off the sheet.
 *
 * @param start - One end of the block.
 * @param end - The other end.
 * @returns The cells, or `null` when an end lies off the sheet.
 */
function cellsOfBlock(
  start: CellReference,
  end: CellReference,
): CellPosition[] | null {
  const first = { row: start.row, column: start.column }
  const second = { row: end.row, column: end.column }
  return isInSheet(first) && isInSheet(second)
    ? cellsOf(rangeBetween(first, second))
    : null
}

/**
 * Collects the numbers of one argument of a function.
 *
 * @param argument - The argument: a block, a cell or any expression.
 * @param lookup - The sheet's values.
 * @returns The values the argument stands for, one for each cell of a block; a block off the sheet gives one error.
 */
function valuesOfArgument(
  argument: Expression,
  lookup: ValueLookup,
): CellValue[] {
  // A block stands for each of its cells
  if (argument.type === 'range') {
    const cells = cellsOfBlock(argument.start, argument.end)
    return cells === null
      ? [errorValue('reference')]
      : cells.map((cell) => lookup.valueAt(cell))
  }
  return [evaluateExpression(argument, lookup)]
}

/**
 * Collects the numbers that the arguments of a function hold. Text and empty cells are skipped; an error is the
 * result, unless the function skips errors (COUNT).
 *
 * @param args - The arguments.
 * @param lookup - The sheet's values.
 * @param skipsErrors - Whether an error value is left out rather than ending the collection.
 * @returns The numbers, or the first error.
 */
function collectNumbers(
  args: readonly Expression[],
  lookup: ValueLookup,
  skipsErrors: boolean,
): Collected {
  const numbers: number[] = []
  // Each argument gives its values, and each value is a number, an error or something to skip
  for (const argument of args) {
    // Each value of the argument
    for (const value of valuesOfArgument(argument, lookup)) {
      // An error ends the collection, unless the function leaves errors out
      if (value.kind === 'error' && !skipsErrors) {
        return { ok: false, error: value }
      }
      // Only numbers are collected
      if (value.kind === 'number') {
        numbers.push(value.value)
      }
    }
  }
  return { ok: true, numbers }
}

/**
 * Calls a function of the sheet.
 *
 * @param name - The function's name, in capitals.
 * @param args - The arguments.
 * @param lookup - The sheet's values.
 * @returns The result, or the error of an unknown name or of an argument.
 */
function evaluateCall(
  name: string,
  args: readonly Expression[],
  lookup: ValueLookup,
): CellValue {
  const sheetFunction = Object.hasOwn(FUNCTIONS, name)
    ? FUNCTIONS[name]
    : undefined
  // A function the sheet does not have is an unknown name
  if (sheetFunction === undefined) {
    return errorValue('name', `The sheet has no function called ${name}.`)
  }
  const collected = collectNumbers(args, lookup, name === 'COUNT')
  return collected.ok ? sheetFunction(collected.numbers) : collected.error
}

/**
 * Applies an arithmetic operator to two numbers.
 *
 * @param operator - The operator.
 * @param left - The left number.
 * @param right - The right number.
 * @returns The result, or a division-by-zero error.
 */
function applyOperator(
  operator: '+' | '-' | '*' | '/',
  left: number,
  right: number,
): CellValue {
  // Each operator works its own way, and a division checks for zero
  switch (operator) {
    case '+':
      return numberOrError(left + right)
    case '-':
      return numberOrError(left - right)
    case '*':
      return numberOrError(left * right)
    default:
      return right === 0
        ? errorValue('divide-by-zero')
        : numberOrError(left / right)
  }
}

/**
 * Works out an operation on two expressions.
 *
 * @param expression - The operation.
 * @param lookup - The sheet's values.
 * @returns The result, or the first error of its two sides.
 */
function evaluateBinary(
  expression: Extract<Expression, { type: 'binary' }>,
  lookup: ValueLookup,
): CellValue {
  const left = toNumber(evaluateExpression(expression.left, lookup))
  const right = toNumber(evaluateExpression(expression.right, lookup))
  // The left side's error comes first, then the right side's
  if (left.kind !== 'number') {
    return left
  }
  // The right side's error comes after the left side's
  if (right.kind !== 'number') {
    return right
  }
  return applyOperator(expression.operator, left.value, right.value)
}

/**
 * Works out what an expression is worth.
 *
 * {@link evaluateSheet} calls it for the formula of each cell, with the sheet's own values to look cells up in.
 *
 * @param expression - The formula's tree.
 * @param lookup - Gives the value of a cell.
 * @returns A number, text (a formula that is only a reference to a text cell), or an error.
 *
 * @example
 * ```ts
 * evaluateExpression({ type: 'number', value: 4 }, { valueAt: () => ({ kind: 'empty' }) }) // => { kind: 'number', value: 4 }
 * ```
 */
export function evaluateExpression(
  expression: Expression,
  lookup: ValueLookup,
): CellValue {
  // Each kind of node is worked out in its own way
  switch (expression.type) {
    case 'number':
      return { kind: 'number', value: expression.value }
    case 'reference':
      return valueOfReference(expression.reference, lookup)
    case 'range':
      return errorValue(
        'value',
        'A block of cells needs a function such as SUM.',
      )
    case 'call':
      return evaluateCall(expression.name, expression.args, lookup)
    case 'unary': {
      const operand = toNumber(evaluateExpression(expression.operand, lookup))
      return operand.kind === 'number' && expression.operator === '-'
        ? numberOrError(-operand.value)
        : operand
    }
    case 'binary':
      return evaluateBinary(expression, lookup)
    case 'name':
      return errorValue(
        'name',
        `The sheet does not know the name ${expression.name}.`,
      )
    default:
      return errorValue('reference')
  }
}
