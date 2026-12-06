import { expect, test } from 'vitest'

import {
  editedPartsOf,
  initialSortState,
  isSortDirection,
  isSortKeyId,
  keyLabelOf,
  sizePartsOf,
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

test('splits a size into its figure and its unit, so that the figures of a column of sizes can be set in boxes of one width', () => {
  // Arrange
  const sizes = [7, 420, 2300, 12400]

  // Act
  const parts = sizes.map((size) => sizePartsOf(size))

  // Assert
  expect(parts).toEqual([
    { figure: '7', unit: 'KB' },
    { figure: '420', unit: 'KB' },
    { figure: '2.3', unit: 'MB' },
    { figure: '12.4', unit: 'MB' },
  ])
})

test('splits an age into its figure and its unit, with the singular unit one letter shorter, so that the figure stays in the column of the others', () => {
  // Arrange
  const days = [1, 3, 30]

  // Act
  const parts = days.map((count) => editedPartsOf(count))

  // Assert
  expect(parts).toEqual([
    { figure: '1', unit: 'day ago' },
    { figure: '3', unit: 'days ago' },
    { figure: '30', unit: 'days ago' },
  ])
})
