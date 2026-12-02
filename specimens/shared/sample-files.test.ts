import { expect, test } from 'vitest'

import {
  fileOfRow,
  OPEN_FILE,
  rowIdOf,
  SAMPLE_FILES,
  startMarkOf,
} from './sample-files.ts'

test('gives every row control an id made from its file', () => {
  // Arrange
  const fileIds = SAMPLE_FILES.map((file) => file.id)

  // Act
  const rowIds = fileIds.map(rowIdOf)

  // Assert
  expect(rowIds).toEqual([
    'file-quarterly-plan',
    'file-release-notes',
    'file-team-handbook',
    'file-budget-sheet',
    'file-design-review',
    'file-launch-checklist',
  ])
})

test('finds the file of the row that opened a drawer, dialog or panel', () => {
  // Arrange
  const rowId = 'file-budget-sheet'

  // Act
  const file = fileOfRow(rowId)

  // Assert
  expect(file.name).toBe('Budget sheet')
})

test("shows the open state's file for an id that is no row's", () => {
  // Arrange
  const rowId = 'file-gone'

  // Act
  const file = fileOfRow(rowId)

  // Assert
  expect(file).toEqual({
    id: 'release-notes',
    name: 'Release notes',
    kind: 'Document',
    status: 'In review',
    edited: 'Edited Tuesday',
  })
})

test('opens on the second row, so that rows stay in view on both sides of the open file', () => {
  // Arrange
  const files = SAMPLE_FILES

  // Act
  const openIndex = files.indexOf(OPEN_FILE)

  // Assert
  expect([openIndex, OPEN_FILE.name]).toEqual([1, 'Release notes'])
})

test("marks the first row's control as where the reader's work starts, and no other row", () => {
  // Arrange
  const fileIds = ['quarterly-plan', 'release-notes', 'launch-checklist']

  // Act
  const marks = fileIds.map((fileId) => startMarkOf(fileId))

  // Assert
  expect(marks).toEqual([{ 'data-specimen-start': '' }, {}, {}])
})
