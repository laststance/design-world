import { expect, test } from 'vitest'

import {
  countOfTab,
  INITIAL_TASKS,
  initialTableState,
  moveBy,
  moveOnto,
  rowsOfTab,
  selectionLevelOf,
  tableReducer,
} from './tabbed-table-model.ts'

test('counts four in progress, three blocked and two done on the tabs', () => {
  // Arrange
  const tabs = ['all', 'in-progress', 'blocked', 'done']

  // Act
  const counts = tabs.map((tab) => countOfTab(INITIAL_TASKS, tab))

  // Assert
  expect(counts).toEqual([9, 4, 3, 2])
})

test('shows the dash in the header box while some rows are ticked and the tick once all are', () => {
  // Arrange
  const state = initialTableState()

  // Act
  const none = selectionLevelOf(state)
  const some = selectionLevelOf(
    tableReducer(state, { type: 'toggle-row', id: 'cover' }),
  )
  const all = selectionLevelOf(tableReducer(state, { type: 'toggle-all' }))

  // Assert
  expect([none, some, all]).toEqual(['none', 'some', 'all'])
})

test('clears every tick when the header box is pressed while all rows are ticked', () => {
  // Arrange
  const ticked = tableReducer(initialTableState(), { type: 'toggle-all' })

  // Act
  const cleared = tableReducer(ticked, { type: 'toggle-all' })

  // Assert
  expect(cleared.selectedIds).toEqual([])
})

test('lets go of the ticks of rows that the next tab hides', () => {
  // Arrange
  const ticked = tableReducer(
    tableReducer(initialTableState(), { type: 'toggle-row', id: 'cover' }),
    {
      type: 'toggle-row',
      id: 'budget',
    },
  )

  // Act
  const blocked = tableReducer(ticked, { type: 'tab', id: 'blocked' })

  // Assert
  expect(blocked.selectedIds).toEqual(['budget'])
  expect(blocked.message).toBe('3 rows in this tab.')
})

test("moves a row onto another row's place and slides the rows between", () => {
  // Arrange
  const ids = INITIAL_TASKS.map((task) => task.id)

  // Act
  const moved = moveOnto(INITIAL_TASKS, 'annex', 'contents').map(
    (task) => task.id,
  )

  // Assert
  expect(ids.slice(0, 3)).toEqual(['cover', 'contents', 'summary'])
  expect(moved.slice(0, 3)).toEqual(['cover', 'annex', 'contents'])
})

test('moves a row one place among the rows its tab shows, and stays put at the first row', () => {
  // Arrange
  const blocked = tableReducer(initialTableState(), {
    type: 'tab',
    id: 'blocked',
  })

  // Act
  const down = moveBy(blocked, 'budget', 1)
  const stuck = moveBy(blocked, 'budget', -1)

  // Assert
  expect(rowsOfTab(down.tasks, 'blocked').map((task) => task.id)).toEqual([
    'risks',
    'budget',
    'annex',
  ])
  expect(down.message).toBe('Budget tables moved down to place 2 of 3.')
  expect(stuck).toBe(blocked)
})

test('marks a row done and drops it from a tab that shows another status', () => {
  // Arrange
  const blocked = tableReducer(
    tableReducer(initialTableState(), { type: 'tab', id: 'blocked' }),
    { type: 'toggle-row', id: 'risks' },
  )

  // Act
  const next = tableReducer(blocked, { type: 'mark-done', id: 'risks' })

  // Assert
  expect(rowsOfTab(next.tasks, 'blocked').map((task) => task.id)).toEqual([
    'budget',
    'annex',
  ])
  expect(next.selectedIds).toEqual([])
  expect(next.message).toBe('Risks and answers marked done.')
})

test('hides a column and brings it back in its own place', () => {
  // Arrange
  const state = initialTableState()

  // Act
  const hidden = tableReducer(state, { type: 'toggle-column', id: 'status' })
  const shown = tableReducer(hidden, { type: 'toggle-column', id: 'status' })

  // Assert
  expect(hidden.shownColumns).toEqual(['kind', 'planned', 'spent', 'owner'])
  expect(shown.shownColumns).toEqual([
    'kind',
    'status',
    'planned',
    'spent',
    'owner',
  ])
})

test('adds a task at the end and counts it on the first tab', () => {
  // Arrange
  const state = initialTableState()

  // Act
  const next = tableReducer(state, { type: 'add' })

  // Assert
  expect(next.tasks.at(-1)?.title).toBe('New task 1')
  expect(countOfTab(next.tasks, 'all')).toBe(10)
  expect(countOfTab(next.tasks, 'in-progress')).toBe(5)
})

test('keeps the rows and the ticks when a fake link only says what it would open', () => {
  // Arrange
  const ticked = tableReducer(initialTableState(), {
    type: 'toggle-row',
    id: 'cover',
  })

  // Act
  const next = tableReducer(ticked, {
    type: 'announce',
    message: 'Reports would open here.',
  })

  // Assert
  expect(next.message).toBe('Reports would open here.')
  expect(next.selectedIds).toEqual(['cover'])
  expect(next.tasks).toBe(ticked.tasks)
})

test('a tab left with one row says it in the singular, 1 row in this tab', () => {
  // Arrange
  const twoDone = tableReducer(
    tableReducer(initialTableState(), { type: 'mark-done', id: 'budget' }),
    { type: 'mark-done', id: 'risks' },
  )

  // Act
  const blocked = tableReducer(twoDone, { type: 'tab', id: 'blocked' })

  // Assert
  expect(blocked.message).toBe('1 row in this tab.')
})
