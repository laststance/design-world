import { expect, test } from 'vitest'

import { parseFormula, referenceOfWord, tokenize } from './formula-parser.ts'

test('a number, a sum and a product read into a tree where the product binds tighter than the sum', () => {
  // Arrange
  const text = '1+2*3'

  // Act
  const parsed = parseFormula(text)

  // Assert
  expect(parsed).toEqual({
    ok: true,
    expression: {
      type: 'binary',
      operator: '+',
      left: { type: 'number', value: 1 },
      right: {
        type: 'binary',
        operator: '*',
        left: { type: 'number', value: 2 },
        right: { type: 'number', value: 3 },
      },
    },
  })
})

test('brackets make the sum bind first, and a minus sign in front of a bracket reads as a negation', () => {
  // Arrange
  const text = '-(1+2)*3'

  // Act
  const parsed = parseFormula(text)

  // Assert
  expect(parsed).toEqual({
    ok: true,
    expression: {
      type: 'binary',
      operator: '*',
      left: {
        type: 'unary',
        operator: '-',
        operand: {
          type: 'binary',
          operator: '+',
          left: { type: 'number', value: 1 },
          right: { type: 'number', value: 2 },
        },
      },
      right: { type: 'number', value: 3 },
    },
  })
})

test('operators of one level are taken from the left: 8-3-2 is (8-3)-2', () => {
  // Arrange
  const text = '8-3-2'

  // Act
  const parsed = parseFormula(text)

  // Assert
  expect(parsed).toEqual({
    ok: true,
    expression: {
      type: 'binary',
      operator: '-',
      left: {
        type: 'binary',
        operator: '-',
        left: { type: 'number', value: 8 },
        right: { type: 'number', value: 3 },
      },
      right: { type: 'number', value: 2 },
    },
  })
})

test('a cell, a pinned cell and a block read as references, with each pinned part marked', () => {
  // Arrange
  const text = 'B2+$C$3+A1:b4'

  // Act
  const parsed = parseFormula(text)

  // Assert
  expect(parsed).toEqual({
    ok: true,
    expression: {
      type: 'binary',
      operator: '+',
      left: {
        type: 'binary',
        operator: '+',
        left: {
          type: 'reference',
          reference: {
            row: 1,
            column: 1,
            isRowPinned: false,
            isColumnPinned: false,
          },
        },
        right: {
          type: 'reference',
          reference: {
            row: 2,
            column: 2,
            isRowPinned: true,
            isColumnPinned: true,
          },
        },
      },
      right: {
        type: 'range',
        start: {
          row: 0,
          column: 0,
          isRowPinned: false,
          isColumnPinned: false,
        },
        end: {
          row: 3,
          column: 1,
          isRowPinned: false,
          isColumnPinned: false,
        },
      },
    },
  })
})

test('a call reads its name in capitals and each argument, whether a number, a cell or a block', () => {
  // Arrange
  const text = 'sum(B2:B3, 4, C1)'

  // Act
  const parsed = parseFormula(text)

  // Assert
  expect(parsed.ok).toBe(true)
  expect(parsed.ok && parsed.expression).toMatchObject({
    type: 'call',
    name: 'SUM',
    args: [
      { type: 'range' },
      { type: 'number', value: 4 },
      { type: 'reference' },
    ],
  })
})

test('a call with no arguments is read as a call with an empty list', () => {
  // Arrange
  const text = 'COUNT()'

  // Act
  const parsed = parseFormula(text)

  // Assert
  expect(parsed).toEqual({
    ok: true,
    expression: { type: 'call', name: 'COUNT', args: [] },
  })
})

test('a word that is no cell is a name, which the evaluation will refuse', () => {
  // Arrange
  const text = 'TAX+1'

  // Act
  const parsed = parseFormula(text)

  // Assert
  expect(parsed.ok && parsed.expression).toMatchObject({
    type: 'binary',
    left: { type: 'name', name: 'TAX' },
  })
})

test('decimals, a leading point and an exponent read as numbers', () => {
  // Arrange
  const texts = ['1.5', '.25', '2e3']

  // Act
  const values = texts.map((text) => {
    const parsed = parseFormula(text)
    return parsed.ok && parsed.expression.type === 'number'
      ? parsed.expression.value
      : null
  })

  // Assert
  expect(values).toEqual([1.5, 0.25, 2000])
})

test('a formula that ends too early, closes a bracket that was never opened, or leaves a bracket open says where it went wrong', () => {
  // Arrange
  const texts = ['1+', '(1+2', '1+2)', '*3', 'SUM(1,', 'SUM(1 2)', 'A1:']

  // Act
  const messages = texts.map((text) => {
    const parsed = parseFormula(text)
    return parsed.ok ? null : parsed.message
  })

  // Assert
  expect(messages).toEqual([
    'The formula ends too early.',
    'The formula ends too early.',
    'Unexpected ")" at position 4.',
    'Unexpected "*" at position 1.',
    'The formula ends too early.',
    'Unexpected "2" at position 7.',
    'The formula ends too early.',
  ])
})

test('a character that no formula holds is named with its position', () => {
  // Arrange
  const text = '3 # 4'

  // Act
  const tokenized = tokenize(text)

  // Assert
  expect(tokenized).toEqual({
    ok: false,
    message: 'Unexpected character "#" at position 3.',
  })
})

test('the broken-reference text that a paste writes reads as a reference that points at nothing', () => {
  // Arrange
  const text = 'SUM(#REF!)'

  // Act
  const parsed = parseFormula(text)

  // Assert
  expect(parsed.ok && parsed.expression).toMatchObject({
    type: 'call',
    args: [{ type: 'broken-reference' }],
  })
})

test('a word is a reference only when it is letters and digits, with an optional pin before each part', () => {
  // Arrange
  const words = ['B2', '$b$2', 'SUM', 'B', '2B']

  // Act
  const references = words.map((word) => referenceOfWord(word))

  // Assert
  expect(references).toEqual([
    { row: 1, column: 1, isRowPinned: false, isColumnPinned: false },
    { row: 1, column: 1, isRowPinned: true, isColumnPinned: true },
    null,
    null,
    null,
  ])
})
