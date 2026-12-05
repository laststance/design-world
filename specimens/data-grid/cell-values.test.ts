import { expect, test } from 'vitest'

import {
  compareByColumn,
  displayOf,
  draftOf,
  validateDraft,
} from './cell-values.ts'
import type { GridRecord } from './records.ts'

/** A record to read values from: a brass hinge with a price of 12.5 and no note. */
const HINGE: GridRecord = {
  id: 'PT-0001',
  item: 'Brass hinge',
  sku: 'PT-0001',
  category: 'Hardware',
  quantity: 17,
  price: 12.5,
  inStock: true,
  shelf: 'A-01',
  note: '',
}

test('a price is written with two decimals and a check box in words, so that a cell never shows 12.5 or true', () => {
  // Arrange
  const outOfStock: GridRecord = { ...HINGE, inStock: false }

  // Act
  const price = displayOf(HINGE, 'price')
  const yes = displayOf(HINGE, 'inStock')
  const no = displayOf(outOfStock, 'inStock')
  const quantity = displayOf(HINGE, 'quantity')

  // Assert
  expect(price).toBe('12.50')
  expect(yes).toBe('Yes')
  expect(no).toBe('No')
  expect(quantity).toBe('17')
})

test('an editor starts from the text of the value, from the two decimals of a price, and from the state of a check box', () => {
  // Arrange
  // Act
  const quantity = draftOf(HINGE, 'quantity')
  const price = draftOf(HINGE, 'price')
  const inStock = draftOf(HINGE, 'inStock')

  // Assert
  expect(quantity).toBe('17')
  expect(price).toBe('12.50')
  expect(inStock).toBe(true)
})

test('a quantity that is a whole number from 0 to 999 is kept as a number', () => {
  // Arrange
  // Act
  const zero = validateDraft('quantity', '0')
  const most = validateDraft('quantity', ' 999 ')

  // Assert
  expect(zero).toEqual({ isValid: true, value: 0 })
  expect(most).toEqual({ isValid: true, value: 999 })
})

test('a quantity with a sign, a decimal, a letter or more than 999 is refused with the rule in words', () => {
  // Arrange
  const rule = 'Quantity is a whole number from 0 to 999.'

  // Act
  const refused = ['-3', '1.5', 'twelve', '1000', ''].map((draft) =>
    validateDraft('quantity', draft),
  )

  // Assert
  expect(refused).toEqual([
    { isValid: false, message: rule },
    { isValid: false, message: rule },
    { isValid: false, message: rule },
    { isValid: false, message: rule },
    { isValid: false, message: rule },
  ])
})

test('a unit price from 0.01 to 999.99 with at most two decimals is kept, and zero or three decimals are refused', () => {
  // Arrange
  const rule =
    'Unit price is a number from 0.01 to 999.99, with at most two decimals.'

  // Act
  const kept = validateDraft('price', '12.5')
  const zero = validateDraft('price', '0')
  const threeDecimals = validateDraft('price', '1.234')
  const tooMuch = validateDraft('price', '1000')

  // Assert
  expect(kept).toEqual({ isValid: true, value: 12.5 })
  expect(zero).toEqual({ isValid: false, message: rule })
  expect(threeDecimals).toEqual({ isValid: false, message: rule })
  expect(tooMuch).toEqual({ isValid: false, message: rule })
})

test('an item must have a name of 40 characters or fewer, and the name is trimmed', () => {
  // Arrange
  const tooLong = 'x'.repeat(41)

  // Act
  const kept = validateDraft('item', '  Oak shelf  ')
  const empty = validateDraft('item', '   ')
  const long = validateDraft('item', tooLong)

  // Assert
  expect(kept).toEqual({ isValid: true, value: 'Oak shelf' })
  expect(empty).toEqual({ isValid: false, message: 'Item needs a name.' })
  expect(long).toEqual({
    isValid: false,
    message: 'Item is 40 characters or fewer.',
  })
})

test('a note may be empty but not longer than 40 characters', () => {
  // Arrange
  // Act
  const empty = validateDraft('note', '')
  const long = validateDraft('note', 'n'.repeat(41))

  // Assert
  expect(empty).toEqual({ isValid: true, value: '' })
  expect(long).toEqual({
    isValid: false,
    message: 'A note is 40 characters or fewer.',
  })
})

test('a shelf is a letter from A to F, a dash and two digits, and a lower case letter is read as its capital', () => {
  // Arrange
  const rule =
    'Shelf is a letter from A to F, a dash and two digits, as in C-07.'

  // Act
  const kept = validateDraft('shelf', 'c-07')
  const wrongLetter = validateDraft('shelf', 'G-07')
  const oneDigit = validateDraft('shelf', 'C-7')

  // Assert
  expect(kept).toEqual({ isValid: true, value: 'C-07' })
  expect(wrongLetter).toEqual({ isValid: false, message: rule })
  expect(oneDigit).toEqual({ isValid: false, message: rule })
})

test('a category must be one of the six listed, and a check box is always allowed', () => {
  // Arrange
  // Act
  const listed = validateDraft('category', 'Paint')
  const unlisted = validateDraft('category', 'Toys')
  const box = validateDraft('inStock', false)

  // Assert
  expect(listed).toEqual({ isValid: true, value: 'Paint' })
  expect(unlisted).toEqual({
    isValid: false,
    message: 'Choose one of the listed categories.',
  })
  expect(box).toEqual({ isValid: true, value: false })
})

test('the code column refuses every draft, since a code never changes', () => {
  // Arrange
  // Act
  const refused = validateDraft('sku', 'PT-9999')

  // Assert
  expect(refused).toEqual({
    isValid: false,
    message: 'This column cannot be edited.',
  })
})

test('records compare by size for numbers, with the unchecked first for a check box, and by alphabet for words with the digits read as numbers', () => {
  // Arrange
  const second: GridRecord = {
    ...HINGE,
    quantity: 5,
    inStock: false,
    shelf: 'A-10',
    item: 'oak shelf',
  }
  const first: GridRecord = {
    ...HINGE,
    quantity: 17,
    inStock: true,
    shelf: 'A-2',
    item: 'Brass hinge',
  }

  // Act
  const byQuantity = compareByColumn('quantity', second, first)
  const byStock = compareByColumn('inStock', second, first)
  const byShelf = compareByColumn('shelf', first, second)
  const byItem = compareByColumn('item', first, second)

  // Assert
  expect(byQuantity).toBe(-12)
  expect(byStock).toBe(-1)
  expect(byShelf).toBeLessThan(0)
  expect(byItem).toBeLessThan(0)
})
