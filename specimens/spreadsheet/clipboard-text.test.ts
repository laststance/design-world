import { expect, test } from 'vitest'

import { parseTabSeparated, toTabSeparated } from './clipboard-text.ts'

test('copied cells are written with a tab after each cell of a row and a line break after each row', () => {
  // Arrange
  const rows = [
    ['Rent', '1200'],
    ['Food', '420'],
  ]

  // Act
  const text = toTabSeparated(rows)

  // Assert
  expect(text).toBe('Rent\t1200\nFood\t420')
})

test('a cell that holds a tab, a line break or a quote is wrapped in quotes with its own quotes doubled', () => {
  // Arrange
  const rows = [['a\tb', 'line one\nline two', 'say "hi"']]

  // Act
  const text = toTabSeparated(rows)

  // Assert
  expect(text).toBe('"a\tb"\t"line one\nline two"\t"say ""hi"""')
})

test('tab-separated text is read into rows and cells, whether a line ends with a line feed or with a carriage return and a line feed', () => {
  // Arrange
  const text = 'Rent\t1200\t1300\r\nFood\t420\t388'

  // Act
  const rows = parseTabSeparated(text)

  // Assert
  expect(rows).toEqual([
    ['Rent', '1200', '1300'],
    ['Food', '420', '388'],
  ])
})

test('one line break at the very end of the text is no row of its own, and a second one is an empty row', () => {
  // Arrange
  const once = 'a\tb\n'
  const twice = 'a\tb\n\n'

  // Act
  const rowsOnce = parseTabSeparated(once)
  const rowsTwice = parseTabSeparated(twice)

  // Assert
  expect(rowsOnce).toEqual([['a', 'b']])
  expect(rowsTwice).toEqual([['a', 'b'], ['']])
})

test('text with no tab and no line break is one cell, and empty text is no cell at all', () => {
  // Arrange
  const word = '=SUM(B2:B5)'

  // Act
  const cells = parseTabSeparated(word)
  const nothing = parseTabSeparated('')

  // Assert
  expect(cells).toEqual([['=SUM(B2:B5)']])
  expect(nothing).toEqual([])
})

test('empty cells between tabs are kept, so that the columns of a row stay in their places', () => {
  // Arrange
  const text = 'a\t\tc\n\tb\t'

  // Act
  const rows = parseTabSeparated(text)

  // Assert
  expect(rows).toEqual([
    ['a', '', 'c'],
    ['', 'b', ''],
  ])
})

test('quoted cells give back their tabs, line breaks and quotes, and a copy read back is the copy that was written', () => {
  // Arrange
  const rows = [
    ['a\tb', 'line one\nline two', 'say "hi"'],
    ['', '12', '=A1+1'],
  ]

  // Act
  const readBack = parseTabSeparated(toTabSeparated(rows))

  // Assert
  expect(readBack).toEqual(rows)
})
