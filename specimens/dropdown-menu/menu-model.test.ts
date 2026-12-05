import { expect, test } from 'vitest'

import {
  FIRST_MESSAGE,
  initialMenuState,
  isSortKey,
  menuReducer,
  sortLabelOf,
  visibleRowsOf,
} from './menu-model.ts'

test('the folder starts with hidden files out of sight, sorted by name, and nothing chosen', () => {
  // Arrange
  const state = initialMenuState()

  // Act
  const names = visibleRowsOf(state).map((row) => row.name)

  // Assert
  expect(state.message).toBe(FIRST_MESSAGE)
  expect(names).toEqual(['Budget plan', 'Packing list', 'Trip notes'])
})

test('ticking Show hidden files adds the hidden file to the list and says the menu stayed open', () => {
  // Arrange
  const start = initialMenuState()

  // Act
  const after = menuReducer(start, { type: 'hidden', checked: true })

  // Assert
  expect(after.message).toBe('Hidden files are shown. The menu stayed open.')
  expect(visibleRowsOf(after).map((row) => row.name)).toEqual([
    '.draft-ideas',
    'Budget plan',
    'Packing list',
    'Trip notes',
  ])
})

test('unticking Show hidden files takes the hidden file out again', () => {
  // Arrange
  const shown = menuReducer(initialMenuState(), {
    type: 'hidden',
    checked: true,
  })

  // Act
  const after = menuReducer(shown, { type: 'hidden', checked: false })

  // Assert
  expect(after.message).toBe('Hidden files are hidden. The menu stayed open.')
  expect(visibleRowsOf(after).map((row) => row.name)).toEqual([
    'Budget plan',
    'Packing list',
    'Trip notes',
  ])
})

test('sorting by date modified puts the file edited most recently first', () => {
  // Arrange
  const start = initialMenuState()

  // Act
  const after = menuReducer(start, { type: 'sort', sortBy: 'modified' })

  // Assert
  expect(after.message).toBe('Sorted by date modified. The menu stayed open.')
  expect(visibleRowsOf(after).map((row) => row.name)).toEqual([
    'Packing list',
    'Trip notes',
    'Budget plan',
  ])
})

test('choosing an item that acts says its name and that the menu closed', () => {
  // Arrange
  const start = initialMenuState()

  // Act
  const after = menuReducer(start, { type: 'choose', label: 'Duplicate' })

  // Assert
  expect(after.message).toBe('Chose Duplicate. The menu closed.')
  expect(after.showHidden).toBe(false)
  expect(after.sortBy).toBe('name')
})

test('only name and modified count as sort keys, because the radio group reports its value untyped', () => {
  // Arrange
  const values: unknown[] = ['name', 'modified', 'size', 3, undefined]

  // Act
  const results = values.map((value) => isSortKey(value))

  // Assert
  expect(results).toEqual([true, true, false, false, false])
  expect(sortLabelOf('modified')).toBe('Date modified')
})
