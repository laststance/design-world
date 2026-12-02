import { expect, test } from 'vitest'

import {
  checkProblems,
  ledgerStatus,
  projectFileReader,
  readLedger,
} from './lib/spec-ledger.ts'

test('every row of the spec ledger is met, open or the owner’s, and holds what its state asks for', () => {
  // Arrange
  const projectRoot = process.cwd()

  // Act
  const { problems } = readLedger(projectRoot)

  // Assert
  expect(problems).toEqual([])
})

test('every check a row of the spec ledger names is a test the project has', () => {
  // Arrange
  const projectRoot = process.cwd()
  const { rows } = readLedger(projectRoot)

  // Act
  const problems = checkProblems(rows, projectFileReader(projectRoot))

  // Assert
  expect(problems).toEqual([])
})

test('the spec ledger holds rows for each of the 21 steps of the plan', () => {
  // Arrange
  const { rows } = readLedger(process.cwd())

  // Act
  const stepsWithoutRows = ledgerStatus(rows)
    .steps.filter(
      (status) =>
        status.step > 0 && status.met + status.open + status.owner === 0,
    )
    .map((status) => status.step)

  // Assert
  expect(stepsWithoutRows).toEqual([])
})
