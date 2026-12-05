import { expect, test } from 'vitest'

import { firstEnabledPosition, moveFocus, stopOf } from './key-navigation.ts'
import { layoutFor } from './keyboard-layouts.ts'

/** The keyboard of a text field with an empty search, whose return key is off. */
const SEARCH_ROWS = layoutFor({
  inputMode: 'search',
  layer: 'letters',
  shift: 'off',
  enterKeyHint: 'search',
  hasText: false,
})

/** The keyboard of a text field whose keys are all on. */
const TEXT_ROWS = layoutFor({
  inputMode: 'text',
  layer: 'letters',
  shift: 'off',
  enterKeyHint: 'enter',
  hasText: false,
})

/** The number pad of a numeric field. */
const PAD_ROWS = layoutFor({
  inputMode: 'numeric',
  layer: 'letters',
  shift: 'off',
  enterKeyHint: 'done',
  hasText: false,
})

test('moves along a row with Left and Right and stops at the ends without wrapping', () => {
  // Arrange
  const start = { row: 0, column: 0 }

  // Act
  const right = moveFocus(TEXT_ROWS, start, 'right')
  const leftOfFirst = moveFocus(TEXT_ROWS, start, 'left')
  const rightOfLast = moveFocus(TEXT_ROWS, { row: 0, column: 9 }, 'right')

  // Assert
  expect(right).toEqual({ row: 0, column: 1 })
  expect(leftOfFirst).toEqual(start)
  expect(rightOfLast).toEqual({ row: 0, column: 9 })
})

test('moves to the key below with Down and keeps its place across rows of different lengths', () => {
  // Arrange
  const q = { row: 0, column: 0 }
  const p = { row: 0, column: 9 }

  // Act
  const belowQ = moveFocus(TEXT_ROWS, q, 'down')
  const belowP = moveFocus(TEXT_ROWS, p, 'down')

  // Assert
  expect(belowQ).toEqual({ row: 1, column: 0 })
  expect(belowP).toEqual({ row: 1, column: 8 })
})

test('moves up from the space bar to the middle of the row above and stays at the top row', () => {
  // Arrange
  const space = { row: 3, column: 1 }

  // Act
  const above = moveFocus(TEXT_ROWS, space, 'up')
  const stay = moveFocus(TEXT_ROWS, { row: 0, column: 4 }, 'up')

  // Assert
  expect(above.row).toBe(2)
  expect(TEXT_ROWS[above.row]?.[above.column]?.label).toBe('v')
  expect(stay).toEqual({ row: 0, column: 4 })
})

test('moves to the first and the last key of the row with Home and End', () => {
  // Arrange
  const middle = { row: 1, column: 4 }

  // Act
  const home = moveFocus(TEXT_ROWS, middle, 'home')
  const end = moveFocus(TEXT_ROWS, middle, 'end')

  // Assert
  expect(home).toEqual({ row: 1, column: 0 })
  expect(end).toEqual({ row: 1, column: 8 })
})

test('passes over the return key while it is off, so the arrows never land on a key that cannot be pressed', () => {
  // Arrange
  const space = { row: 3, column: 1 }

  // Act
  const right = moveFocus(SEARCH_ROWS, space, 'right')
  const end = moveFocus(SEARCH_ROWS, { row: 3, column: 0 }, 'end')

  // Assert
  expect(right).toEqual(space)
  expect(end).toEqual(space)
})

test('moves between the pad rows by the keys that stand above and below, including the wide zero', () => {
  // Arrange
  const nine = { row: 2, column: 2 }

  // Act
  const belowNine = moveFocus(PAD_ROWS, nine, 'down')
  const belowFour = moveFocus(PAD_ROWS, { row: 1, column: 0 }, 'down')
  const toReturn = moveFocus(PAD_ROWS, { row: 3, column: 0 }, 'down')

  // Assert
  expect(PAD_ROWS[belowNine.row]?.[belowNine.column]?.label).toBe('⌫')
  expect(PAD_ROWS[belowFour.row]?.[belowFour.column]?.label).toBe('7')
  expect(PAD_ROWS[toReturn.row]?.[toReturn.column]?.label).toBe('done')
})

test('holds the one Tab stop on the key the reader was last on, and falls back to the first key that can be pressed', () => {
  // Arrange
  const remembered = { row: 2, column: 3 }
  const outsideThePad = { row: 2, column: 5 }
  const onTheOffKey = { row: 3, column: 2 }

  // Act
  const kept = stopOf(TEXT_ROWS, remembered)
  const gone = stopOf(PAD_ROWS, outsideThePad)
  const off = stopOf(SEARCH_ROWS, onTheOffKey)

  // Assert
  expect(kept).toEqual(remembered)
  expect(gone).toEqual({ row: 0, column: 0 })
  expect(off).toEqual({ row: 0, column: 0 })
})

test('finds the first key that can be pressed from the top left', () => {
  // Arrange
  const rows = TEXT_ROWS

  // Act
  const first = firstEnabledPosition(rows)

  // Assert
  expect(first).toEqual({ row: 0, column: 0 })
})
