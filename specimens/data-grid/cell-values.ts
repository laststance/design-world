/**
 * What a cell's value is: how it is written on screen, what an editor starts from, whether what a reader typed is
 * allowed, and how two records compare in a sorted column. Pure TypeScript with no DOM, so that every rule is tested
 * without a browser.
 */
import type { ColumnId } from './columns.ts'
import { CATEGORIES } from './records.ts'
import type { Category, GridRecord } from './records.ts'

/** What an editor holds while a cell is being edited: the text of a field or the state of a check box. */
export type CellDraft = string | boolean

/** What the validation of a draft says: the value to keep, or the sentence that says why it is not allowed. */
type CellValidation =
  | { readonly isValid: true; readonly value: string | number | boolean }
  | { readonly isValid: false; readonly message: string }

/** The longest an item's name or a note may be, in characters. */
const MOST_CHARACTERS = 40

/** The largest quantity a shelf holds. */
const MOST_QUANTITY = 999

/** The largest price. */
const MOST_PRICE = 999.99

/** A whole number written with digits alone. */
const WHOLE_NUMBER = /^\d{1,4}$/u

/** A price written with digits and at most two decimals. */
const PRICE = /^\d{1,3}(?:\.\d{1,2})?$/u

/** The order of words: letters by alphabet whatever their case, and numbers inside the words by their size. */
const WORD_ORDER = new Intl.Collator('en', {
  numeric: true,
  sensitivity: 'base',
})

/** A shelf: a letter from A to F, a dash and two digits. */
const SHELF = /^[A-F]-\d{2}$/u

/**
 * Tells whether a text names a category.
 *
 * @param text - A text.
 * @returns Whether it is one of the categories.
 */
function isCategory(text: string): text is Category {
  return CATEGORIES.some((category) => category === text)
}

/**
 * Writes a record's value in a column the way the grid shows it.
 *
 * Every body cell calls it for what it shows, the live region for what it says, and the sort for nothing: the sort
 * compares values, not words.
 *
 * @param record - The record.
 * @param columnId - The column.
 * @returns The words: prices with two decimals, a check box as Yes or No, an empty note as an empty string.
 *
 * @example
 * ```ts
 * displayOf(record, 'price') // => '12.50'
 * displayOf(record, 'inStock') // => 'Yes'
 * ```
 */
export function displayOf(record: GridRecord, columnId: ColumnId): string {
  const value = record[columnId]
  // A number is written whole, a price with its two decimals, and a check box in words
  if (columnId === 'price' && typeof value === 'number') {
    return value.toFixed(2)
  }
  // A check box is said in words, and everything else as it is written
  if (typeof value === 'boolean') {
    return value ? 'Yes' : 'No'
  }
  return String(value)
}

/**
 * Gives what an editor starts from when a cell opens it: the text of the value, or the state of a check box.
 *
 * @param record - The record.
 * @param columnId - The column.
 * @returns A boolean for the check box column, the written value for every other.
 *
 * @example
 * ```ts
 * draftOf(record, 'quantity') // => '12'
 * draftOf(record, 'inStock') // => true
 * ```
 */
export function draftOf(record: GridRecord, columnId: ColumnId): CellDraft {
  const value = record[columnId]
  // A price starts from its two decimals, which is what the cell showed
  if (columnId === 'price') {
    return displayOf(record, columnId)
  }
  return typeof value === 'boolean' ? value : String(value)
}

/**
 * Checks what an item's name or a note holds.
 *
 * @param text - The draft's text.
 * @param isRequired - Whether an empty text is refused.
 * @param title - The column's name, for the sentence.
 * @returns The validation.
 */
function validateText(
  text: string,
  isRequired: boolean,
  title: string,
): CellValidation {
  const trimmed = text.trim()
  // A name must be there
  if (isRequired && trimmed === '') {
    return { isValid: false, message: `${title} needs a name.` }
  }
  // A long text does not fit its column
  if (trimmed.length > MOST_CHARACTERS) {
    return {
      isValid: false,
      message: `${title} is ${String(MOST_CHARACTERS)} characters or fewer.`,
    }
  }
  return { isValid: true, value: trimmed }
}

/**
 * Checks a quantity: a whole number from 0 to 999.
 *
 * @param text - The draft's text.
 * @returns The validation.
 */
function validateQuantity(text: string): CellValidation {
  const trimmed = text.trim()
  // Digits alone, so that "12.5", "-3" and "twelve" are all refused
  if (!WHOLE_NUMBER.test(trimmed) || Number(trimmed) > MOST_QUANTITY) {
    return {
      isValid: false,
      message: `Quantity is a whole number from 0 to ${String(MOST_QUANTITY)}.`,
    }
  }
  return { isValid: true, value: Number(trimmed) }
}

/**
 * Checks a unit price: a number from 0.01 to 999.99 with at most two decimals.
 *
 * @param text - The draft's text.
 * @returns The validation.
 */
function validatePrice(text: string): CellValidation {
  const trimmed = text.trim()
  const price = Number(trimmed)
  // Digits with at most two decimals, and not zero
  if (!PRICE.test(trimmed) || price < 0.01 || price > MOST_PRICE) {
    return {
      isValid: false,
      message: `Unit price is a number from 0.01 to ${MOST_PRICE.toFixed(2)}, with at most two decimals.`,
    }
  }
  return { isValid: true, value: price }
}

/**
 * Checks a shelf: a letter from A to F, a dash and two digits. A lower case letter is read as its capital.
 *
 * @param text - The draft's text.
 * @returns The validation.
 */
function validateShelf(text: string): CellValidation {
  const shelf = text.trim().toUpperCase()
  // The shelf must be one the stockroom has
  if (!SHELF.test(shelf)) {
    return {
      isValid: false,
      message:
        'Shelf is a letter from A to F, a dash and two digits, as in C-07.',
    }
  }
  return { isValid: true, value: shelf }
}

/**
 * Checks what a reader typed or chose against what its column allows.
 *
 * The model calls it when an edit is committed and when the focus leaves an editor, so that a value that is not allowed
 * never reaches a record.
 *
 * @param columnId - The edited column.
 * @param draft - What the editor holds.
 * @returns
 * - `isValid: true` and the `value` to keep (a number for Quantity and Unit price, a boolean for In stock, text for the rest)
 * - `isValid: false` and the `message` that says in words what the column allows
 *
 * @example
 * ```ts
 * validateDraft('quantity', '12') // => { isValid: true, value: 12 }
 * validateDraft('quantity', '-3') // => { isValid: false, message: 'Quantity is a whole number from 0 to 999.' }
 * ```
 */
export function validateDraft(
  columnId: ColumnId,
  draft: CellDraft,
): CellValidation {
  // A check box is always allowed: it is either on or off
  if (typeof draft === 'boolean') {
    return { isValid: true, value: draft }
  }
  // Each column has the rule of its own editor
  switch (columnId) {
    case 'item':
      return validateText(draft, true, 'Item')
    case 'note':
      return validateText(draft, false, 'A note')
    case 'quantity':
      return validateQuantity(draft)
    case 'price':
      return validatePrice(draft)
    case 'shelf':
      return validateShelf(draft)
    case 'category':
      return isCategory(draft)
        ? { isValid: true, value: draft }
        : { isValid: false, message: 'Choose one of the listed categories.' }
    case 'sku':
    case 'inStock':
      return { isValid: false, message: 'This column cannot be edited.' }
  }
}

/**
 * Compares two records by one column, the way a sorted column orders them: numbers by size, a check box with the
 * unchecked first, and words by alphabet with the digits in them read as numbers (so A-2 comes before A-10).
 *
 * The model's sort calls it, and reverses its answer for a descending column.
 *
 * @param columnId - The column to compare by.
 * @param first - One record.
 * @param second - The other record.
 * @returns A negative number when the first comes first, a positive one when the second does, and 0 when they tie.
 *
 * @example
 * ```ts
 * compareByColumn('quantity', { ...record, quantity: 2 }, { ...record, quantity: 10 }) // => -8
 * ```
 */
export function compareByColumn(
  columnId: ColumnId,
  first: GridRecord,
  second: GridRecord,
): number {
  const firstValue = first[columnId]
  const secondValue = second[columnId]
  // Numbers compare by size, and a check box as 0 and 1
  if (typeof firstValue === 'number' && typeof secondValue === 'number') {
    return firstValue - secondValue
  }
  // A check box counts as 0 or 1, so the unchecked come first
  if (typeof firstValue === 'boolean' && typeof secondValue === 'boolean') {
    return Number(firstValue) - Number(secondValue)
  }
  return WORD_ORDER.compare(String(firstValue), String(secondValue))
}
