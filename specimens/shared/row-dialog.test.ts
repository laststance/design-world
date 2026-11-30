import { expect, test } from 'vitest'

import { initialRowDialogState, nextRowDialogState } from './row-dialog.ts'

test("starts open on the open state's file, or closed with that file's row to return to", () => {
  // Arrange
  const states = ['open', 'closed'] as const

  // Act
  const initial = states.map(initialRowDialogState)

  // Assert
  expect(initial).toEqual([
    { isOpen: true, triggerId: 'file-release-notes' },
    { isOpen: false, triggerId: 'file-release-notes' },
  ])
})

test('opens on the row that was pressed, which becomes the one focus returns to', () => {
  // Arrange
  const closed = { isOpen: false, triggerId: 'file-release-notes' }

  // Act
  const opened = nextRowDialogState(closed, true, { id: 'file-budget-sheet' })

  // Assert
  expect(opened).toEqual({ isOpen: true, triggerId: 'file-budget-sheet' })
})

test('keeps the row that opened it when it closes without a trigger, on Escape or its close button', () => {
  // Arrange
  const open = { isOpen: true, triggerId: 'file-budget-sheet' }

  // Act
  const closed = [
    nextRowDialogState(open, false, undefined),
    nextRowDialogState(open, false, { id: '' }),
  ]

  // Assert
  expect(closed).toEqual([
    { isOpen: false, triggerId: 'file-budget-sheet' },
    { isOpen: false, triggerId: 'file-budget-sheet' },
  ])
})
