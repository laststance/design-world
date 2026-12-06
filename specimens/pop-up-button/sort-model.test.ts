import { expect, test } from 'vitest'

import {
  editedLabelOf,
  initialSortState,
  isSortDirection,
  isSortKeyId,
  keyLabelOf,
  sizeLabelOf,
  sortReducer,
  sortedRows,
} from './sort-model.ts'

test('starts sorted by size, ascending, and says so in the status line', () => {
  // Arrange
  const state = initialSortState()

  // Act
  const label = keyLabelOf(state.key)

  // Assert
  expect(label).toBe('Size')
  expect(state.direction).toBe('ascending')
  expect(state.message).toBe('The list is sorted by size, ascending.')
})

test('puts the smallest file first when sorted by size, ascending, and the largest first when descending', () => {
  // Arrange
  const ascending = sortedRows('size', 'ascending')
  const descending = sortedRows('size', 'descending')

  // Act
  const smallest = ascending[0]?.name
  const largest = descending[0]?.name

  // Assert
  expect(smallest).toBe('Tool list')
  expect(largest).toBe('Shed photos')
})

test('orders the names alphabetically when sorted by name, ascending', () => {
  // Arrange
  const rows = sortedRows('name', 'ascending')

  // Act
  const firstThree = rows.slice(0, 3).map((row) => row.name)

  // Assert
  expect(firstThree).toEqual(['Bee notes', 'Garden plan', 'Harvest log'])
})

test('puts the most recently edited file first when sorted by date edited, ascending', () => {
  // Arrange
  const rows = sortedRows('edited', 'ascending')

  // Act
  const first = rows[0]?.name

  // Assert
  expect(first).toBe('Seed orders')
})

test('does not change the made-up list when it sorts', () => {
  // Arrange
  const before = sortedRows('name', 'ascending').map((row) => row.id)

  // Act
  sortedRows('size', 'descending')
  const after = sortedRows('name', 'ascending').map((row) => row.id)

  // Assert
  expect(after).toEqual(before)
})

test('changes only the key when a key is chosen, and only the direction when a direction is chosen', () => {
  // Arrange
  const state = initialSortState()

  // Act
  const byName = sortReducer(state, { type: 'key', key: 'name' })
  const descending = sortReducer(byName, {
    type: 'direction',
    direction: 'descending',
  })

  // Assert
  expect(byName.key).toBe('name')
  expect(byName.direction).toBe('ascending')
  expect(descending.key).toBe('name')
  expect(descending.message).toBe('The list is sorted by name, descending.')
})

test('knows the ids of the keys and the directions and no other word', () => {
  // Arrange
  const keyWords = ['name', 'size', 'edited', 'colour']
  const directionWords = ['ascending', 'descending', 'sideways']

  // Act
  const keys = keyWords.filter((word) => isSortKeyId(word))
  const directions = directionWords.filter((word) => isSortDirection(word))

  // Assert
  expect(keys).toEqual(['name', 'size', 'edited'])
  expect(directions).toEqual(['ascending', 'descending'])
})

test('writes sizes under a thousand in kilobytes and above in megabytes, and keeps the number with its unit', () => {
  // Arrange
  const small = 420
  const large = 5200

  // Act
  const smallLabel = sizeLabelOf(small)
  const largeLabel = sizeLabelOf(large)

  // Assert
  expect(smallLabel).toBe('420\u00a0KB')
  expect(largeLabel).toBe('5.2\u00a0MB')
})

test('writes one day in the singular and several in the plural', () => {
  // Arrange
  const one = 1
  const several = 3

  // Act
  const oneLabel = editedLabelOf(one)
  const severalLabel = editedLabelOf(several)

  // Assert
  expect(oneLabel).toBe('1\u00a0day ago')
  expect(severalLabel).toBe('3\u00a0days ago')
})
