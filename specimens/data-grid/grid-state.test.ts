import { expect, test } from 'vitest'

import { startEdit } from './grid-edit.ts'
import { beginLoading, setFilter, toggleSort } from './grid-layout.ts'
import {
  applyUpdate,
  columnIdsOf,
  initialGridState,
  orderedIds,
  phaseOf,
  recordOf,
  rowIdAt,
  rowIndexOf,
  sameAddress,
  shownColumns,
  withOrder,
} from './grid-state.ts'

test('the first state shows all 240 records in the order they came, with the first column pinned and the focus on the header of the selection column', () => {
  // Arrange
  // Act
  const state = initialGridState()

  // Assert
  expect(state.order).toHaveLength(240)
  expect(state.order.slice(0, 3)).toEqual(['PT-0001', 'PT-0002', 'PT-0003'])
  expect(state.sort).toBeNull()
  expect(state.isFirstPinned).toBe(true)
  expect(state.focus).toEqual({ rowId: null, columnId: 'select' })
  expect(state.selected.size).toBe(0)
  expect(state.message).toBe(
    'Ready. Press Tab to reach the grid, then the arrow keys to move between cells.',
  )
})

test('the grid starts each column at its own width', () => {
  // Arrange
  // Act
  const { widths } = initialGridState()

  // Assert
  expect(widths).toEqual({
    item: 168,
    sku: 120,
    category: 150,
    quantity: 120,
    price: 130,
    inStock: 120,
    shelf: 110,
    note: 240,
  })
})

test('an update is applied to the state it is given, so that every action of the grid is a function from a state to a state', () => {
  // Arrange
  const state = initialGridState()

  // Act
  const next = applyUpdate(state, (before) => ({
    ...before,
    message: 'Changed.',
  }))

  // Assert
  expect(next.message).toBe('Changed.')
})

test('the header is the first row and the first record shown is the second, so that a place counts from the top of the grid', () => {
  // Arrange
  const state = initialGridState()

  // Act
  const header = rowIndexOf(state, null)
  const third = rowIndexOf(state, 'PT-0003')
  const missing = rowIndexOf(setFilter(state, 'zzz'), 'PT-0003')
  const atThree = rowIdAt(state, 3)
  const atZero = rowIdAt(state, 0)
  const pastEnd = rowIdAt(state, 241)

  // Assert
  expect(header).toBe(0)
  expect(third).toBe(3)
  expect(missing).toBe(0)
  expect(atThree).toBe('PT-0003')
  expect(atZero).toBeNull()
  expect(pastEnd).toBeNull()
})

test('a record is found by its id, and the header and an unknown id have none', () => {
  // Arrange
  const state = initialGridState()

  // Act
  const hinge = recordOf(state, 'PT-0001')
  const header = recordOf(state, null)
  const unknown = recordOf(state, 'PT-9999')

  // Assert
  expect(hinge?.item).toBe('Brass hinge')
  expect(header).toBeUndefined()
  expect(unknown).toBeUndefined()
})

test('two addresses are the same cell only when both the record and the column are the same', () => {
  // Arrange
  const cell = { rowId: 'PT-0001', columnId: 'item' } as const

  // Act
  const same = sameAddress(cell, { rowId: 'PT-0001', columnId: 'item' })
  const otherRow = sameAddress(cell, { rowId: 'PT-0002', columnId: 'item' })
  const otherColumn = sameAddress(cell, { rowId: 'PT-0001', columnId: 'sku' })

  // Assert
  expect(same).toBe(true)
  expect(otherRow).toBe(false)
  expect(otherColumn).toBe(false)
})

test('the columns a focus can stand in are the selection column and the shown columns, so that a hidden column is skipped', () => {
  // Arrange
  const state = { ...initialGridState(), hidden: ['sku', 'note'] as const }

  // Act
  const shown = shownColumns(state).map((column) => column.id)
  const stops = columnIdsOf(state)

  // Assert
  expect(shown).toEqual([
    'item',
    'category',
    'quantity',
    'price',
    'inStock',
    'shelf',
  ])
  expect(stops).toEqual([
    'select',
    'item',
    'category',
    'quantity',
    'price',
    'inStock',
    'shelf',
  ])
})

test('a filter keeps the records that hold its words in any text column, whatever the case', () => {
  // Arrange
  const state = initialGridState()

  // Act
  const byItem = orderedIds(state.byId, state.allIds, 'BRASS HINGE', null)
  const byShelf = orderedIds(state.byId, state.allIds, 'a-01', null)
  const byNote = orderedIds(state.byId, state.allIds, 'counted twice', null)
  const none = orderedIds(state.byId, state.allIds, 'zzz', null)

  // Assert
  expect(byItem).toEqual(['PT-0001'])
  expect(byShelf).toEqual(['PT-0001', 'PT-0121'])
  expect(byNote.slice(0, 2)).toEqual(['PT-0013', 'PT-0038'])
  expect(none).toEqual([])
})

test('a descending sort is the reverse of an ascending one, and equal values keep the order the records came in', () => {
  // Arrange
  const state = initialGridState()

  // Act
  const ascending = orderedIds(state.byId, state.allIds, '', {
    columnId: 'quantity',
    direction: 'ascending',
  })
  const descending = orderedIds(state.byId, state.allIds, '', {
    columnId: 'quantity',
    direction: 'descending',
  })

  // Assert
  expect(ascending.slice(0, 3)).toEqual(['PT-0007', 'PT-0018', 'PT-0029'])
  expect(descending.slice(0, 2)).toEqual(['PT-0055', 'PT-0218'])
})

test('a focus on a record that a filter hides goes back to the header, since a cell that is not drawn cannot hold the focus', () => {
  // Arrange
  const state = {
    ...initialGridState(),
    focus: { rowId: 'PT-0002', columnId: 'price' },
    filter: 'hinge',
  } as const

  // Act
  const next = withOrder(state)

  // Assert
  expect(next.focus).toEqual({ rowId: null, columnId: 'price' })
})

test('the grid is idle at first, empty when a filter shows nothing, editing while an editor is open, and loading while the records are on their way', () => {
  // Arrange
  const state = initialGridState()

  // Act
  const idle = phaseOf(state)
  const empty = phaseOf(setFilter(state, 'zzz'))
  const editing = phaseOf(startEdit(state, 'PT-0001', 'item'))
  const loading = phaseOf(beginLoading(state))
  const sorted = phaseOf(toggleSort(state, 'item'))

  // Assert
  expect(idle).toBe('idle')
  expect(empty).toBe('empty')
  expect(editing).toBe('editing')
  expect(loading).toBe('loading')
  expect(sorted).toBe('idle')
})

test('a refused edit is named a cell error, a dragged handle is named resizing, and loading outranks both', () => {
  // Arrange
  const state = initialGridState()
  const refused = {
    ...startEdit(state, 'PT-0001', 'quantity'),
  }

  // Act
  const error = phaseOf({
    ...refused,
    editing: refused.editing && { ...refused.editing, error: 'No.' },
  })
  const resizing = phaseOf({ ...state, resizing: 'note' })
  const loadingAndResizing = phaseOf({
    ...state,
    resizing: 'note',
    isLoading: true,
  })

  // Assert
  expect(error).toBe('cell-error')
  expect(resizing).toBe('resizing')
  expect(loadingAndResizing).toBe('loading')
})
