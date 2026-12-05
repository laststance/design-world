import { expect, test } from 'vitest'

import { displayOf, errorValue, literalValueOf } from './cell-value.ts'
import {
  dependentsOf,
  evaluateSheet,
  isFormula,
  loopOf,
  referencesOf,
  valueIn,
} from './sheet-values.ts'
import type { SheetContents } from './sheet-values.ts'

/**
 * Works a sheet out and writes what each of the named cells shows, so that a test reads the sheet as a person does.
 *
 * @param contents - What each cell holds as typed.
 * @param addresses - The cells to read.
 * @returns What each of them shows.
 */
function shownIn(
  contents: SheetContents,
  addresses: readonly string[],
): string[] {
  const sheet = evaluateSheet(contents)
  return addresses.map((address) => {
    const value = sheet.values.get(address)
    return value === undefined ? '' : displayOf(value)
  })
}

test('a formula adds, subtracts, multiplies and divides numbers with the usual order and brackets', () => {
  // Arrange
  const contents = {
    A1: '=1+2*3',
    A2: '=(1+2)*3',
    A3: '=10-4-3',
    A4: '=20/4/5',
    A5: '=-2*-3',
    A6: '=1.5+.25',
  }

  // Act
  const shown = shownIn(contents, ['A1', 'A2', 'A3', 'A4', 'A5', 'A6'])

  // Assert
  expect(shown).toEqual(['7', '9', '3', '1', '6', '1.75'])
})

test('a formula takes the values of the cells it refers to, and an empty cell counts as zero', () => {
  // Arrange
  const contents = { A1: '4', A2: '=A1*A1', A3: '=A2+Z9', B1: '=C1+5' }

  // Act
  const shown = shownIn(contents, ['A2', 'A3', 'B1'])

  // Assert
  expect(shown).toEqual(['16', '#REF!', '5'])
})

test('SUM, AVERAGE, MIN, MAX and COUNT work on a block of cells and skip the text and the empty cells in it', () => {
  // Arrange
  const contents = {
    A1: '10',
    A2: '20',
    A3: 'note',
    A5: '30',
    B1: '=SUM(A1:A5)',
    B2: '=AVERAGE(A1:A5)',
    B3: '=MIN(A1:A5)',
    B4: '=MAX(A1:A5)',
    B5: '=COUNT(A1:A5)',
  }

  // Act
  const shown = shownIn(contents, ['B1', 'B2', 'B3', 'B4', 'B5'])

  // Assert
  expect(shown).toEqual(['60', '20', '10', '30', '3'])
})

test('a function takes several arguments of every kind at once: a block, a cell and a number', () => {
  // Arrange
  const contents = { A1: '1', A2: '2', B1: '3', C1: '=SUM(A1:A2, B1, 4)' }

  // Act
  const shown = shownIn(contents, ['C1'])

  // Assert
  expect(shown).toEqual(['10'])
})

test('a function name is read in any letter case, and the blocks may be written from either corner', () => {
  // Arrange
  const contents = { A1: '1', A2: '2', B1: '=sum(A2:A1)' }

  // Act
  const shown = shownIn(contents, ['B1'])

  // Assert
  expect(shown).toEqual(['3'])
})

test('MIN and MAX of no numbers are zero, and AVERAGE of no numbers divides by zero', () => {
  // Arrange
  const contents = {
    B1: '=MIN(A1:A3)',
    B2: '=MAX(A1:A3)',
    B3: '=AVERAGE(A1:A3)',
    B4: '=SUM()',
  }

  // Act
  const shown = shownIn(contents, ['B1', 'B2', 'B3', 'B4'])

  // Assert
  expect(shown).toEqual(['0', '0', '#DIV/0!', '0'])
})

test('dividing by zero shows #DIV/0!, and by an empty cell does too', () => {
  // Arrange
  const contents = { A1: '=1/0', A2: '=5/B9' }

  // Act
  const shown = shownIn(contents, ['A1', 'A2'])

  // Assert
  expect(shown).toEqual(['#DIV/0!', '#DIV/0!'])
})

test('a formula that cannot be read shows #ERROR! and keeps the sentence that says where it went wrong', () => {
  // Arrange
  const contents = { A1: '=1+', A2: '=(1+2', A3: '=3 # 4' }

  // Act
  const sheet = evaluateSheet(contents)

  // Assert
  expect(valueIn(sheet, { row: 0, column: 0 })).toEqual({
    kind: 'error',
    error: 'syntax',
    detail: 'The formula ends too early.',
  })
  expect(displayOf(valueIn(sheet, { row: 1, column: 0 }))).toBe('#ERROR!')
  expect(valueIn(sheet, { row: 2, column: 0 })).toEqual({
    kind: 'error',
    error: 'syntax',
    detail: 'Unexpected character "#" at position 3.',
  })
})

test('an unknown function and an unknown name show #NAME?, and each says which one', () => {
  // Arrange
  const contents = { A1: '=TOTAL(B1:B3)', A2: '=tax+1' }

  // Act
  const sheet = evaluateSheet(contents)

  // Assert
  expect(valueIn(sheet, { row: 0, column: 0 })).toEqual({
    kind: 'error',
    error: 'name',
    detail: 'The sheet has no function called TOTAL.',
  })
  expect(valueIn(sheet, { row: 1, column: 0 })).toEqual({
    kind: 'error',
    error: 'name',
    detail: 'The sheet does not know the name tax.',
  })
})

test('a cell or a block off the sheet shows #REF!, and so does the broken reference a paste leaves behind', () => {
  // Arrange
  const contents = { A1: '=Z99', A2: '=SUM(A1:A99)', A3: '=#REF!+1' }

  // Act
  const shown = shownIn(contents, ['A1', 'A2', 'A3'])

  // Assert
  expect(shown).toEqual(['#REF!', '#REF!', '#REF!'])
})

test('arithmetic on text shows #VALUE!, and a block outside a function does too', () => {
  // Arrange
  const contents = { A1: 'Rent', A2: '=A1+1', A3: '=B1:B2', A4: '=-A1' }

  // Act
  const sheet = evaluateSheet(contents)

  // Assert
  expect(valueIn(sheet, { row: 1, column: 0 })).toEqual({
    kind: 'error',
    error: 'value',
    detail: '"Rent" is text, not a number.',
  })
  expect(displayOf(valueIn(sheet, { row: 2, column: 0 }))).toBe('#VALUE!')
  expect(displayOf(valueIn(sheet, { row: 3, column: 0 }))).toBe('#VALUE!')
})

test('an error travels: a formula that uses a cell in error shows the same error, and SUM of a block with an error shows it', () => {
  // Arrange
  const contents = {
    A1: '=1/0',
    A2: '=A1+1',
    A3: '=SUM(A1:A2)',
    A4: '=COUNT(A1:A3)',
  }

  // Act
  const shown = shownIn(contents, ['A2', 'A3', 'A4'])

  // Assert
  expect(shown).toEqual(['#DIV/0!', '#DIV/0!', '0'])
})

test('a cell that refers to itself shows #CIRCULAR! and names the loop as itself', () => {
  // Arrange
  const contents = { A1: '=A1+1' }

  // Act
  const sheet = evaluateSheet(contents)

  // Assert
  expect(displayOf(valueIn(sheet, { row: 0, column: 0 }))).toBe('#CIRCULAR!')
  expect(loopOf(sheet, 'A1')).toBe('A1 to A1')
})

test('two cells that need each other both show #CIRCULAR!, and each names the loop from itself', () => {
  // Arrange
  const contents = { A1: '=B1', B1: '=A1' }

  // Act
  const sheet = evaluateSheet(contents)

  // Assert
  expect(shownIn(contents, ['A1', 'B1'])).toEqual(['#CIRCULAR!', '#CIRCULAR!'])
  expect(loopOf(sheet, 'A1')).toBe('A1 to B1 to A1')
  expect(loopOf(sheet, 'B1')).toBe('B1 to A1 to B1')
})

test('a loop through a block is found, and a cell that only uses a loop shows the error without being in it', () => {
  // Arrange
  const contents = { A1: '=SUM(B1:B3)', B2: '=A1', C1: '=A1+1' }

  // Act
  const sheet = evaluateSheet(contents)

  // Assert
  expect(shownIn(contents, ['A1', 'B2', 'C1'])).toEqual([
    '#CIRCULAR!',
    '#CIRCULAR!',
    '#CIRCULAR!',
  ])
  expect(loopOf(sheet, 'A1')).toBe('A1 to B2 to A1')
  expect(loopOf(sheet, 'C1')).toBeNull()
})

test('breaking a loop brings the values back, in whatever order the cells were typed', () => {
  // Arrange
  const looped = { B1: '=A1+1', A1: '=B1+1' }
  const broken = { B1: '=A1+1', A1: '5' }

  // Act
  const shown = [shownIn(looped, ['A1']), shownIn(broken, ['A1', 'B1'])]

  // Assert
  expect(shown).toEqual([['#CIRCULAR!'], ['5', '6']])
})

test('a change to one cell changes every cell that depends on it, directly or through other cells, and no other', () => {
  // Arrange
  const before = { A1: '2', B1: '=A1*3', C1: '=B1+1', D1: '5', E1: '=D1*2' }
  const after = { ...before, A1: '10' }

  // Act
  const shownBefore = shownIn(before, ['B1', 'C1', 'E1'])
  const shownAfter = shownIn(after, ['B1', 'C1', 'E1'])

  // Assert
  expect(shownBefore).toEqual(['6', '7', '10'])
  expect(shownAfter).toEqual(['30', '31', '10'])
})

test('the cells that depend on a changed cell are found through a block and through a chain, in sheet order', () => {
  // Arrange
  const contents = {
    B2: '100',
    B6: '=SUM(B2:B5)',
    E6: '=B6+1',
    A8: '=E6*2',
    C2: '7',
    D2: '=C2',
  }

  // Act
  const dependents = dependentsOf(contents, 'B3')
  const ofC2 = dependentsOf(contents, 'C2')
  const ofB2 = dependentsOf(contents, 'B2')

  // Assert
  expect(dependents).toEqual(['B6', 'E6', 'A8'])
  expect(ofC2).toEqual(['D2'])
  expect(ofB2).toEqual(['B6', 'E6', 'A8'])
})

test('finding dependents ends on a loop and counts a cell once', () => {
  // Arrange
  const contents = { A1: '=B1', B1: '=A1+C1', C1: '1' }

  // Act
  const dependents = dependentsOf(contents, 'C1')

  // Assert
  expect(dependents).toEqual(['A1', 'B1'])
})

test('the cells a formula reads are listed with each cell of a block, and a cell without a formula reads none', () => {
  // Arrange
  const texts = ['=SUM(B2:C3)+A1', '=-(D1)', '42', '=1+', '=SUM(A11:A13)']

  // Act
  const references = texts.map((text) => referencesOf(text))

  // Assert
  expect(references).toEqual([
    ['B2', 'C2', 'B3', 'C3', 'A1'],
    ['D1'],
    [],
    [],
    ['A11', 'A12'],
  ])
})

test('text is a formula only when it starts with an equals sign', () => {
  // Arrange
  const texts = ['=1+1', '1+1', ' =1', '']

  // Act
  const results = texts.map((text) => isFormula(text))

  // Assert
  expect(results).toEqual([true, false, false, false])
})

test('a cell reads as a number when its text is one, as nothing when it is blank, and as text otherwise', () => {
  // Arrange
  const texts = ['1200', ' -3.5 ', '1e3', '', '   ', 'Rent', '12 apples']

  // Act
  const values = texts.map((text) => literalValueOf(text))

  // Assert
  expect(values).toEqual([
    { kind: 'number', value: 1200 },
    { kind: 'number', value: -3.5 },
    { kind: 'number', value: 1000 },
    { kind: 'empty' },
    { kind: 'empty' },
    { kind: 'text', value: 'Rent' },
    { kind: 'text', value: '12 apples' },
  ])
})

test('numbers show with their thousands set apart and at most six decimals, and an error shows its code', () => {
  // Arrange
  const values = [
    { kind: 'number', value: 3920 },
    { kind: 'number', value: 0.1 + 0.2 },
    { kind: 'number', value: 1 / 3 },
    { kind: 'text', value: 'Total' },
    { kind: 'empty' },
    errorValue('reference'),
  ] as const

  // Act
  const shown = values.map((value) => displayOf(value))

  // Assert
  expect(shown).toEqual(['3,920', '0.3', '0.333333', 'Total', '', '#REF!'])
})

test('a result too large for a number shows #VALUE! instead of Infinity', () => {
  // Arrange
  const contents = { A1: '1e308', A2: '=A1*10', A3: '=SUM(A1,A1)' }

  // Act
  const shown = shownIn(contents, ['A2', 'A3'])

  // Assert
  expect(shown).toEqual(['#VALUE!', '#VALUE!'])
})

test('a sheet works out every cell once, however many cells depend on one', () => {
  // Arrange
  const contents: Record<string, string> = { A1: '1' }
  // Each row's cell reads the one above it
  for (let row = 2; row <= 12; row += 1) {
    contents[`A${String(row)}`] = `=A${String(row - 1)}+1`
  }

  // Act
  const shown = shownIn(contents, ['A12'])

  // Assert
  expect(shown).toEqual(['12'])
})
