/** The kinds of mistake a formula can hold, each shown in its cell under a code of its own. */
type SheetErrorCode =
  'syntax' | 'divide-by-zero' | 'name' | 'reference' | 'value' | 'circular'

/** What a cell holds once its content is worked out. */
export type CellValue =
  | { readonly kind: 'empty' }
  | { readonly kind: 'number'; readonly value: number }
  | { readonly kind: 'text'; readonly value: string }
  | {
      readonly kind: 'error'
      readonly error: SheetErrorCode
      /** A sentence about this one mistake, such as where the formula could not be read. */
      readonly detail: string
    }

/** How an error shows: the code that fills the cell, the name the page gives the state, and a sentence that says what is wrong. */
interface ErrorInfo {
  /** The code that fills the cell. */
  readonly code: string
  /** The name of the mistake. */
  readonly name: string
  /** What is wrong, in a sentence. */
  readonly sentence: string
}

/** Every error: its code, its name and what it says. */
export const ERROR_INFO: Readonly<Record<SheetErrorCode, ErrorInfo>> = {
  syntax: {
    code: '#ERROR!',
    name: 'Wrong formula',
    sentence: 'The formula cannot be read.',
  },
  'divide-by-zero': {
    code: '#DIV/0!',
    name: 'Division by zero',
    sentence: 'The formula divides by zero.',
  },
  name: {
    code: '#NAME?',
    name: 'Unknown name',
    sentence: 'The formula uses a name that the sheet does not know.',
  },
  reference: {
    code: '#REF!',
    name: 'Reference off the sheet',
    sentence: 'The formula points at a cell that is not on the sheet.',
  },
  value: {
    code: '#VALUE!',
    name: 'Wrong kind of value',
    sentence: 'The formula needs a number where it found text or a block.',
  },
  circular: {
    code: '#CIRCULAR!',
    name: 'Circular reference',
    sentence: 'The formula depends on its own result.',
  },
}

/** A cell with nothing in it. */
export const EMPTY_VALUE: CellValue = { kind: 'empty' }

/**
 * Makes the value of a cell whose formula went wrong.
 *
 * @param error - The kind of mistake.
 * @param detail - A sentence about this one mistake; the kind's own sentence when left out.
 * @returns The error value.
 *
 * @example
 * ```ts
 * errorValue('divide-by-zero') // => { kind: 'error', error: 'divide-by-zero', detail: 'The formula divides by zero.' }
 * ```
 */
export function errorValue(
  error: SheetErrorCode,
  detail: string = ERROR_INFO[error].sentence,
): CellValue {
  return { kind: 'error', error, detail }
}

/** A number as a person writes it in a cell: digits, a sign, a point, an exponent. */
const NUMBER_TEXT = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/u

/**
 * Works out what a cell that holds no formula shows: nothing, a number or text.
 *
 * @param text - What the cell holds.
 * @returns A number when the text is written as one, nothing for blank text, else the text itself.
 *
 * @example
 * ```ts
 * literalValueOf('1200') // => { kind: 'number', value: 1200 }
 * literalValueOf('Rent') // => { kind: 'text', value: 'Rent' }
 * literalValueOf('  ') // => { kind: 'empty' }
 * ```
 */
export function literalValueOf(text: string): CellValue {
  const trimmed = text.trim()
  // Blank text is an empty cell
  if (trimmed === '') {
    return EMPTY_VALUE
  }
  // Text written as a number counts as one
  if (NUMBER_TEXT.test(trimmed)) {
    return { kind: 'number', value: Number(trimmed) }
  }
  return { kind: 'text', value: text }
}

/** Writes a number the way a sheet shows it: thousands set apart and no more than six decimals. */
const NUMBER_FORMAT = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 6,
})

/**
 * Writes what a cell shows on the sheet.
 *
 * @param value - The cell's value.
 * @returns A number with its thousands set apart, the text itself, an error's code, or nothing.
 *
 * @example
 * ```ts
 * displayOf({ kind: 'number', value: 3920 }) // => '3,920'
 * displayOf(errorValue('divide-by-zero')) // => '#DIV/0!'
 * ```
 */
export function displayOf(value: CellValue): string {
  // Each kind of value shows in its own way
  switch (value.kind) {
    case 'number':
      return NUMBER_FORMAT.format(value.value)
    case 'text':
      return value.value
    case 'error':
      return ERROR_INFO[value.error].code
    default:
      return ''
  }
}
