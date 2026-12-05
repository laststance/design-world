import { expect, test } from 'vitest'

import { shiftFormula } from './formula-shift.ts'

test('a formula pasted one column to the right reads the columns one to the right', () => {
  // Arrange
  const formula = '=SUM(B2:B5)'

  // Act
  const shifted = shiftFormula(formula, 0, 1)

  // Assert
  expect(shifted).toBe('=SUM(C2:C5)')
})

test('a formula pasted two rows down reads the rows two further down', () => {
  // Arrange
  const formula = '=B2+C3*2'

  // Act
  const shifted = shiftFormula(formula, 2, 0)

  // Assert
  expect(shifted).toBe('=B4+C5*2')
})

test('a pinned row or column stays where it is while the rest moves', () => {
  // Arrange
  const formula = '=$A$1+$A2+B$3+C4'

  // Act
  const shifted = shiftFormula(formula, 1, 1)

  // Assert
  expect(shifted).toBe('=$A$1+$A3+C$3+D5')
})

test('a reference moved past the top or the left edge becomes #REF! and the rest of the formula is kept as typed', () => {
  // Arrange
  const formula = '= A1 + B2'

  // Act
  const shifted = shiftFormula(formula, -1, 0)

  // Assert
  expect(shifted).toBe('= #REF! + B1')
})

test('a function name that looks like a reference is not moved, and a reference that is already broken stays broken', () => {
  // Arrange
  const formula = '=LOG10(B2)+#REF!'

  // Act
  const shifted = shiftFormula(formula, 1, 1)

  // Assert
  expect(shifted).toBe('=LOG10(C3)+#REF!')
})

test('a formula that cannot be cut into pieces is pasted as it stands', () => {
  // Arrange
  const formula = '=B2 # 3'

  // Act
  const shifted = shiftFormula(formula, 1, 1)

  // Assert
  expect(shifted).toBe('=B2 # 3')
})

test('a name that is no reference is left alone, and a longer reference does not move the ones after it', () => {
  // Arrange
  const formula = '=TAX+B9+B10'

  // Act
  const shifted = shiftFormula(formula, 1, 0)

  // Assert
  expect(shifted).toBe('=TAX+B10+B11')
})
