import { expect, test } from 'vitest'

import { setFilter } from './grid-layout.ts'
import {
  clickRowBox,
  selectAllRows,
  selectAllStateOf,
  selectRange,
  selectionSentence,
  toggleRow,
} from './grid-selection.ts'
import { initialGridState } from './grid-state.ts'

test('selecting a row counts it, and selecting it again takes it out', () => {
  // Arrange
  const state = initialGridState()

  // Act
  const one = toggleRow(state, 'PT-0003')
  const none = toggleRow(one, 'PT-0003')

  // Assert
  expect([...one.selected]).toEqual(['PT-0003'])
  expect(one.message).toBe('1 of 240 rows selected.')
  expect(none.selected.size).toBe(0)
  expect(none.message).toBe('No rows selected.')
})

test('several rows are selected one by one and the count says how many', () => {
  // Arrange
  const state = initialGridState()

  // Act
  const three = toggleRow(
    toggleRow(toggleRow(state, 'PT-0001'), 'PT-0005'),
    'PT-0009',
  )

  // Assert
  expect(three.selected.size).toBe(3)
  expect(three.message).toBe('3 of 240 rows selected.')
})

test('Shift and a click on a check box selects every row from the one chosen last to the one clicked', () => {
  // Arrange
  const first = toggleRow(initialGridState(), 'PT-0002')

  // Act
  const range = clickRowBox(first, 'PT-0005', true)

  // Assert
  expect([...range.selected]).toEqual([
    'PT-0002',
    'PT-0003',
    'PT-0004',
    'PT-0005',
  ])
  expect(range.anchorId).toBe('PT-0005')
  expect(range.message).toBe('4 of 240 rows selected.')
})

test('a range can be drawn upward, and the rows already selected stay selected', () => {
  // Arrange
  const state = toggleRow(toggleRow(initialGridState(), 'PT-0010'), 'PT-0001')

  // Act
  const range = selectRange(
    { ...state, anchorId: 'PT-0010' },
    'PT-0010',
    'PT-0008',
  )

  // Assert
  expect(range.selected.size).toBe(4)
  expect(range.selected.has('PT-0001')).toBe(true)
  expect(range.selected.has('PT-0009')).toBe(true)
})

test('a click with Shift before any row has been chosen is a plain click, and a range to a row that is not shown changes nothing', () => {
  // Arrange
  const state = initialGridState()

  // Act
  const plain = clickRowBox(state, 'PT-0004', true)
  const missing = selectRange(state, 'PT-0001', 'PT-9999')

  // Assert
  expect([...plain.selected]).toEqual(['PT-0004'])
  expect(missing).toBe(state)
})

test('a click without Shift selects the one row', () => {
  // Arrange
  const state = initialGridState()

  // Act
  const next = clickRowBox(state, 'PT-0004', false)

  // Assert
  expect([...next.selected]).toEqual(['PT-0004'])
})

test('the header check box selects every row shown, and clears the selection when it is pressed again', () => {
  // Arrange
  const state = initialGridState()

  // Act
  const all = selectAllRows(state, true)
  const cleared = selectAllRows(all, false)

  // Assert
  expect(all.selected.size).toBe(240)
  expect(all.message).toBe('240 of 240 rows selected.')
  expect(cleared.selected.size).toBe(0)
})

test('selecting all while a filter shows some rows selects those, and keeps what was selected before', () => {
  // Arrange
  const state = toggleRow(initialGridState(), 'PT-0240')
  const filtered = setFilter(state, 'brass hinge')

  // Act
  const all = selectAllRows(filtered, true)

  // Assert
  expect(all.selected.size).toBe(2)
  expect([...all.selected]).toEqual(['PT-0240', 'PT-0001'])
})

test('the header check box is unchecked, mixed or checked as none, some or all of the rows shown are selected', () => {
  // Arrange
  const state = initialGridState()

  // Act
  const none = selectAllStateOf(state)
  const some = selectAllStateOf(toggleRow(state, 'PT-0001'))
  const all = selectAllStateOf(selectAllRows(state, true))
  const emptyList = selectAllStateOf(setFilter(state, 'zzz'))

  // Assert
  expect(none).toBe('none')
  expect(some).toBe('some')
  expect(all).toBe('all')
  expect(emptyList).toBe('none')
})

test('the count names how many of the 240 rows are selected, and says so in words when none is', () => {
  // Arrange
  const state = initialGridState()

  // Act
  const none = selectionSentence(state)
  const two = selectionSentence(
    toggleRow(toggleRow(state, 'PT-0001'), 'PT-0002'),
  )

  // Assert
  expect(none).toBe('No rows selected.')
  expect(two).toBe('2 of 240 rows selected.')
})
