import { expect, test } from 'vitest'

import {
  focusAt,
  focusIdOf,
  initialTreeGridState,
  isUnder,
  keyOnTreeGrid,
  taskOf,
  toggleExpanded,
  toggleSelected,
  visibleRows,
} from './tree-grid-model.ts'
import type { TreeGridState } from './tree-grid-model.ts'

/**
 * Presses a key on a state without Control.
 *
 * @param state - The state before.
 * @param key - The key's name.
 * @returns The state after, or `null` when the grid does not take the key.
 */
function press(state: TreeGridState, key: string): TreeGridState | null {
  return keyOnTreeGrid(state, { key, ctrlKey: false })
}

/**
 * Makes a state with the keyboard on a row or a cell and the given rows open.
 *
 * @param rowId - The row that has the keyboard.
 * @param column - The cell that has it, or `null` for the row.
 * @param expandedIds - The open rows.
 * @returns The state.
 */
function stateAt(
  rowId: string,
  column: number | null,
  expandedIds: readonly string[] = ['launch', 'copy'],
): TreeGridState {
  return { ...initialTreeGridState(), focus: { rowId, column }, expandedIds }
}

test('the grid starts with two parents open, so that eight of the twelve tasks are drawn', () => {
  // Arrange
  const state = initialTreeGridState()

  // Act
  const ids = visibleRows(state.expandedIds).map((row) => row.task.id)

  // Assert
  expect(ids).toEqual([
    'launch',
    'copy',
    'copy-draft',
    'copy-review',
    'design',
    'legal',
    'events',
    'budget',
  ])
})

test('a row tells its level, its place among its siblings and how many siblings it has', () => {
  // Arrange
  const rows = visibleRows(['launch', 'copy'])

  // Act
  const review = rows.find((row) => row.task.id === 'copy-review')
  const design = rows.find((row) => row.task.id === 'design')

  // Assert
  expect(review).toMatchObject({ level: 3, posInSet: 2, setSize: 2 })
  expect(design).toMatchObject({ level: 2, posInSet: 2, setSize: 3 })
})

test('a parent says whether it is open and a task with no children never counts as a parent', () => {
  // Arrange
  const rows = visibleRows(['launch', 'copy'])

  // Act
  const copy = rows.find((row) => row.task.id === 'copy')
  const design = rows.find((row) => row.task.id === 'design')
  const legal = rows.find((row) => row.task.id === 'legal')

  // Assert
  expect(copy).toMatchObject({ hasChildren: true, isExpanded: true })
  expect(design).toMatchObject({ hasChildren: true, isExpanded: false })
  expect(legal).toMatchObject({ hasChildren: false, isExpanded: false })
})

test('closing every parent leaves only the tasks at the top', () => {
  // Arrange
  const expandedIds: readonly string[] = []

  // Act
  const ids = visibleRows(expandedIds).map((row) => row.task.id)

  // Assert
  expect(ids).toEqual(['launch', 'events', 'budget'])
})

test('a task lies under every ancestor and under no one else', () => {
  // Arrange
  const pairs = [
    ['copy-draft', 'launch'],
    ['copy-draft', 'copy'],
    ['launch', 'copy'],
    ['events', 'launch'],
  ] as const

  // Act
  const results = pairs.map(([id, ancestorId]) => isUnder(id, ancestorId))

  // Assert
  expect(results).toEqual([true, true, false, false])
})

test('the id of a focus is the row alone, or the row and the column', () => {
  // Arrange
  const row = { rowId: 'venue', column: null }
  const cell = { rowId: 'venue', column: 2 }

  // Act
  const ids = [focusIdOf(row), focusIdOf(cell)]

  // Assert
  expect(ids).toEqual(['venue', 'venue:2'])
})

test('Right on a closed parent opens it and keeps the keyboard on the row', () => {
  // Arrange
  const state = stateAt('design', null)

  // Act
  const after = press(state, 'ArrowRight')

  // Assert
  expect(after?.expandedIds).toEqual(['launch', 'copy', 'design'])
  expect(after?.focus).toEqual({ rowId: 'design', column: null })
  expect(after?.message).toBe('Opened Design the page: 2 tasks under it.')
})

test('Right on an open parent or on a task with no children steps into its first cell', () => {
  // Arrange
  const openParent = stateAt('copy', null)
  const leaf = stateAt('legal', null)

  // Act
  const fromParent = press(openParent, 'ArrowRight')
  const fromLeaf = press(leaf, 'ArrowRight')

  // Assert
  expect(fromParent?.focus).toEqual({ rowId: 'copy', column: 0 })
  expect(fromLeaf?.focus).toEqual({ rowId: 'legal', column: 0 })
})

test('Right on a cell moves to the next cell and stops at the last', () => {
  // Arrange
  const first = stateAt('legal', 0)
  const last = stateAt('legal', 2)

  // Act
  const next = press(first, 'ArrowRight')
  const atEnd = press(last, 'ArrowRight')

  // Assert
  expect(next?.focus.column).toBe(1)
  expect(atEnd?.focus.column).toBe(2)
})

test('Left on an open parent closes it, and on a closed row it stays', () => {
  // Arrange
  const open = stateAt('copy', null)
  const closed = stateAt('design', null)

  // Act
  const afterOpen = press(open, 'ArrowLeft')
  const afterClosed = press(closed, 'ArrowLeft')

  // Assert
  expect(afterOpen?.expandedIds).toEqual(['launch'])
  expect(afterOpen?.message).toBe(
    'Closed Write the copy: its tasks are hidden.',
  )
  expect(afterClosed?.focus).toEqual({ rowId: 'design', column: null })
  expect(afterClosed?.expandedIds).toEqual(['launch', 'copy'])
})

test('Left on a cell moves to the cell before, and from the first cell back to the row', () => {
  // Arrange
  const second = stateAt('legal', 1)
  const first = stateAt('legal', 0)

  // Act
  const toFirst = press(second, 'ArrowLeft')
  const toRow = press(first, 'ArrowLeft')

  // Assert
  expect(toFirst?.focus.column).toBe(0)
  expect(toRow?.focus.column).toBeNull()
})

test('Down and Up move from row to row on a row and keep the column on a cell, stopping at the ends', () => {
  // Arrange
  const onRow = stateAt('copy', null)
  const onCell = stateAt('copy', 1)
  const top = stateAt('launch', null)
  const bottom = stateAt('budget', 1)

  // Act
  const rowDown = press(onRow, 'ArrowDown')
  const cellUp = press(onCell, 'ArrowUp')
  const topUp = press(top, 'ArrowUp')
  const bottomDown = press(bottom, 'ArrowDown')

  // Assert
  expect(rowDown?.focus).toEqual({ rowId: 'copy-draft', column: null })
  expect(cellUp?.focus).toEqual({ rowId: 'launch', column: 1 })
  expect(topUp?.focus.rowId).toBe('launch')
  expect(bottomDown?.focus).toEqual({ rowId: 'budget', column: 1 })
})

test('Page Down and Page Up move four rows and stop at the ends', () => {
  // Arrange
  const state = stateAt('launch', null)
  const near = stateAt('events', null)

  // Act
  const down = press(state, 'PageDown')
  const up = press(near, 'PageUp')
  const farDown = press(near, 'PageDown')

  // Assert
  expect(down?.focus.rowId).toBe('design')
  expect(up?.focus.rowId).toBe('copy-draft')
  expect(farDown?.focus.rowId).toBe('budget')
})

test('Home and End go to the first and last row from a row, and to the first and last cell of the row from a cell', () => {
  // Arrange
  const onRow = stateAt('copy', null)
  const onCell = stateAt('copy', 1)

  // Act
  const rowHome = press(onRow, 'Home')
  const rowEnd = press(onRow, 'End')
  const cellHome = press(onCell, 'Home')
  const cellEnd = press(onCell, 'End')

  // Assert
  expect(rowHome?.focus).toEqual({ rowId: 'launch', column: null })
  expect(rowEnd?.focus).toEqual({ rowId: 'budget', column: null })
  expect(cellHome?.focus).toEqual({ rowId: 'copy', column: 0 })
  expect(cellEnd?.focus).toEqual({ rowId: 'copy', column: 2 })
})

test('Control and Home or End go to the first and last row and keep the column of a cell', () => {
  // Arrange
  const onCell = stateAt('copy', 1)

  // Act
  const top = keyOnTreeGrid(onCell, { key: 'Home', ctrlKey: true })
  const bottom = keyOnTreeGrid(onCell, { key: 'End', ctrlKey: true })

  // Assert
  expect(top?.focus).toEqual({ rowId: 'launch', column: 1 })
  expect(bottom?.focus).toEqual({ rowId: 'budget', column: 1 })
})

test('Space chooses a row and a second Space unchooses it, and several rows can be chosen', () => {
  // Arrange
  const state = stateAt('copy', null)

  // Act
  const chosen = press(state, ' ')
  const second = press(
    { ...(chosen ?? state), focus: { rowId: 'events', column: null } },
    ' ',
  )
  const unchosen = press(
    { ...(second ?? state), focus: { rowId: 'copy', column: null } },
    ' ',
  )

  // Assert
  expect(chosen?.selectedIds).toEqual(['copy'])
  expect(chosen?.message).toBe('Chose Write the copy.')
  expect(second?.selectedIds).toEqual(['copy', 'events'])
  expect(unchosen?.selectedIds).toEqual(['events'])
  expect(unchosen?.message).toBe('Unchose Write the copy.')
})

test('an archived row cannot be chosen and says why', () => {
  // Arrange
  const state = stateAt('legal', null)

  // Act
  const after = press(state, ' ')

  // Assert
  expect(after?.selectedIds).toEqual([])
  expect(after?.message).toBe('Legal check is archived and cannot be chosen.')
})

test('Enter opens the task and says that nothing is changed, and on an archived row says why it cannot open', () => {
  // Arrange
  const task = stateAt('venue', null, ['events'])
  const archived = stateAt('legal', null)

  // Act
  const opened = press(task, 'Enter')
  const refused = press(archived, 'Enter')

  // Assert
  expect(opened?.message).toBe(
    'Opened the task Book the venue. Nothing is changed.',
  )
  expect(refused?.message).toBe('Legal check is archived and cannot be opened.')
})

test('a key the grid does not take, such as Tab or a letter, gives no new state', () => {
  // Arrange
  const state = stateAt('copy', null)

  // Act
  const results = [press(state, 'Tab'), press(state, 'x')]

  // Assert
  expect(results).toEqual([null, null])
})

test('a keyboard on a row that is not drawn leaves nothing to move from', () => {
  // Arrange
  const state = stateAt('copy-draft', null, [])

  // Act
  const after = press(state, 'ArrowDown')

  // Assert
  expect(after).toBeNull()
})

test('closing a parent from outside moves the keyboard up to it when the keyboard was on one of its children', () => {
  // Arrange
  const state = stateAt('copy-draft', 1)

  // Act
  const after = toggleExpanded(state, 'launch')

  // Assert
  expect(after.focus).toEqual({ rowId: 'launch', column: null })
  // A child keeps its own open state, so that opening the parent again brings it back as it was
  expect(after.expandedIds).toEqual(['copy'])
})

test('closing a parent keeps the keyboard where it was when it was not under that parent', () => {
  // Arrange
  const state = stateAt('events', 1, ['launch', 'copy', 'events'])

  // Act
  const after = toggleExpanded(state, 'copy')

  // Assert
  expect(after.focus).toEqual({ rowId: 'events', column: 1 })
})

test('opening or closing a task with no children changes nothing', () => {
  // Arrange
  const state = initialTreeGridState()

  // Act
  const after = toggleExpanded(state, 'budget')

  // Assert
  expect(after).toBe(state)
})

test('choosing a row id that is no task changes nothing', () => {
  // Arrange
  const state = initialTreeGridState()

  // Act
  const after = toggleSelected(state, 'missing')

  // Assert
  expect(after).toBe(state)
  expect(taskOf('missing')).toBeUndefined()
})

test('a focus report for the place the keyboard already is returns the same state, and a new place changes it', () => {
  // Arrange
  const state = initialTreeGridState()

  // Act
  const same = focusAt(state, { rowId: 'launch', column: null })
  const moved = focusAt(state, { rowId: 'events', column: 1 })

  // Assert
  expect(same).toBe(state)
  expect(moved.focus).toEqual({ rowId: 'events', column: 1 })
})
