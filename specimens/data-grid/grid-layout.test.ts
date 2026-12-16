import { expect, test } from 'vitest'

import { setDraft, startEdit } from './grid-edit.ts'
import {
  beginLoading,
  beginResize,
  clampWidth,
  endResize,
  finishLoading,
  nextSort,
  resizeByStep,
  resizeColumn,
  setFilter,
  setFirstPinned,
  toggleColumn,
  toggleSort,
} from './grid-layout.ts'
import { initialGridState } from './grid-state.ts'

test('a width is kept between 96 and 480 pixels and written in whole pixels', () => {
  // Arrange
  // Act
  const narrow = clampWidth(20)
  const wide = clampWidth(900)
  const between = clampWidth(200.4)

  // Assert
  expect(narrow).toBe(96)
  expect(wide).toBe(480)
  expect(between).toBe(200)
})

test('pressing a header sorts the column ascending, then descending, then puts the records back in the order they came', () => {
  // Arrange
  const state = initialGridState()

  // Act
  const ascending = toggleSort(state, 'quantity')
  const descending = toggleSort(ascending, 'quantity')
  const none = toggleSort(descending, 'quantity')

  // Assert
  expect(ascending.sort).toEqual({
    columnId: 'quantity',
    direction: 'ascending',
  })
  expect(ascending.order.slice(0, 2)).toEqual(['PT-0007', 'PT-0018'])
  expect(ascending.message).toBe('Sorted by Quantity, ascending.')
  expect(descending.sort).toEqual({
    columnId: 'quantity',
    direction: 'descending',
  })
  expect(descending.order.slice(0, 2)).toEqual(['PT-0055', 'PT-0218'])
  expect(descending.message).toBe('Sorted by Quantity, descending.')
  expect(none.sort).toBeNull()
  expect(none.order.slice(0, 2)).toEqual(['PT-0001', 'PT-0002'])
  expect(none.message).toBe(
    'Sort cleared. The records are in the order they came.',
  )
})

test('sorting another column starts that column ascending', () => {
  // Arrange
  const sortedByQuantity = toggleSort(initialGridState(), 'quantity')

  // Act
  const next = nextSort(sortedByQuantity.sort, 'item')

  // Assert
  expect(next).toEqual({ columnId: 'item', direction: 'ascending' })
})

test('dragging a handle names the column being resized, gives it the width and says the width when the drag ends', () => {
  // Arrange
  const state = initialGridState()

  // Act
  const begun = beginResize(state, 'note')
  const wider = resizeColumn(begun, 'note', 300)
  const ended = endResize(wider, 300)

  // Assert
  expect(begun.resizing).toBe('note')
  expect(begun.message).toBe('Resizing Note.')
  expect(wider.readerWidths.note).toBe(300)
  expect(ended.resizing).toBeNull()
  expect(ended.message).toBe('Note column is 300 px wide.')
})

test('a column cannot be dragged narrower than 96 pixels, and the end of a drag that never began changes nothing', () => {
  // Arrange
  const state = initialGridState()

  // Act
  const narrow = resizeColumn(state, 'item', 10)
  const nothing = endResize(state, 168)

  // Assert
  expect(narrow.readerWidths.item).toBe(96)
  expect(nothing).toBe(state)
})

test('a step of the keyboard widens or narrows a column by 16 pixels and says the width', () => {
  // Arrange
  const state = initialGridState()

  // Act
  const wider = resizeByStep(state, 'item', 16, 168)
  const narrower = resizeByStep(state, 'item', -16, 168)

  // Assert
  expect(wider.readerWidths.item).toBe(184)
  expect(wider.message).toBe('Item column is 184 px wide.')
  expect(narrower.readerWidths.item).toBe(152)
})

test("a drag that never moved says the width the grid draws, which a phone narrows below the column's own", () => {
  // Arrange
  // In the stage's phone window the grid draws Category at 124 px, though it starts at 150
  const begun = beginResize(initialGridState(), 'category')

  // Act
  const ended = endResize(begun, 124)

  // Assert
  expect(ended.message).toBe('Category column is 124 px wide.')
  expect(ended.readerWidths.category).toBeUndefined()
})

test('hiding a column takes it out of the shown columns and says how many are shown, and showing it brings it back', () => {
  // Arrange
  const state = initialGridState()

  // Act
  const hidden = toggleColumn(state, 'note')
  const shown = toggleColumn(hidden, 'note')

  // Assert
  expect(hidden.hidden).toEqual(['note'])
  expect(hidden.message).toBe('Note column hidden. 7 of 8 columns shown.')
  expect(shown.hidden).toEqual([])
  expect(shown.message).toBe('Note column shown. 8 of 8 columns shown.')
})

test('hiding the column the focus, an edit and the sort stood in moves the focus to the next shown column and ends the edit and the sort', () => {
  // Arrange
  const sorted = toggleSort(initialGridState(), 'quantity')
  const editing = setDraft(startEdit(sorted, 'PT-0007', 'quantity'), '4')
  const standing = {
    ...editing,
    focus: { rowId: 'PT-0007', columnId: 'quantity' },
  } as const

  // Act
  const hidden = toggleColumn(standing, 'quantity')

  // Assert
  expect(hidden.focus).toEqual({ rowId: 'PT-0007', columnId: 'category' })
  expect(hidden.editing).toBeNull()
  expect(hidden.sort).toBeNull()
})

test('a focus in the last shown column moves left when that column is hidden, and to the selection column when every column to its left is hidden', () => {
  // Arrange
  const state = {
    ...initialGridState(),
    focus: { rowId: 'PT-0001', columnId: 'note' },
  } as const
  const onlyItem = {
    ...initialGridState(),
    hidden: [
      'sku',
      'category',
      'quantity',
      'price',
      'inStock',
      'shelf',
      'note',
    ],
    focus: { rowId: null, columnId: 'item' },
  } as const

  // Act
  const left = toggleColumn(state, 'note')
  const lastLeft = toggleColumn(
    {
      ...onlyItem,
      hidden: ['sku', 'category', 'quantity', 'price', 'inStock', 'shelf'],
    },
    'item',
  )

  // Assert
  expect(left.focus.columnId).toBe('shelf')
  expect(lastLeft.focus.columnId).toBe('note')
})

test('the last shown column cannot be hidden, and the grid says so', () => {
  // Arrange
  const state = {
    ...initialGridState(),
    hidden: [
      'sku',
      'category',
      'quantity',
      'price',
      'inStock',
      'shelf',
      'note',
    ],
  } as const

  // Act
  const next = toggleColumn(state, 'item')

  // Assert
  expect(next.hidden).toHaveLength(7)
  expect(next.message).toBe('At least one column stays shown.')
})

test('pinning the first column and letting it go say what happens to it', () => {
  // Arrange
  const state = initialGridState()

  // Act
  const unpinned = setFirstPinned(state, false)
  const pinned = setFirstPinned(unpinned, true)

  // Assert
  expect(unpinned.isFirstPinned).toBe(false)
  expect(unpinned.message).toBe('The first column scrolls with the others.')
  expect(pinned.isFirstPinned).toBe(true)
  expect(pinned.message).toBe(
    'The first column stays in place while the others scroll.',
  )
})

test('the filter keeps the records that match, counts them, and says all of them are shown when it is cleared', () => {
  // Arrange
  const state = initialGridState()

  // Act
  const filtered = setFilter(state, 'brass hinge')
  const none = setFilter(state, 'zzz')
  const cleared = setFilter(filtered, '  ')

  // Assert
  expect(filtered.order).toEqual(['PT-0001'])
  expect(filtered.message).toBe('1 of 240 records match.')
  expect(none.order).toEqual([])
  expect(cleared.order).toHaveLength(240)
  expect(cleared.message).toBe('All 240 records shown.')
})

test('loading ends the edit, brings the focus back to the header and says when the records have come', () => {
  // Arrange
  const state = {
    ...startEdit(initialGridState(), 'PT-0001', 'quantity'),
    focus: { rowId: 'PT-0001', columnId: 'quantity' },
  } as const

  // Act
  const loading = beginLoading(state)
  const loaded = finishLoading(loading)

  // Assert
  expect(loading.isLoading).toBe(true)
  expect(loading.editing).toBeNull()
  expect(loading.focus).toEqual({ rowId: null, columnId: 'quantity' })
  expect(loading.message).toBe('Loading records.')
  expect(loaded.isLoading).toBe(false)
  expect(loaded.message).toBe('Loaded 240 records.')
})
