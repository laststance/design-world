import { expect, test } from 'vitest'

import {
  cancelEdit,
  commitEdit,
  leaveEdit,
  setDraft,
  startEdit,
  toggleStock,
} from './grid-edit.ts'
import { toggleSort } from './grid-layout.ts'
import { initialGridState } from './grid-state.ts'

test('opening the editor of a quantity starts from its text and says which cell is being edited and which keys end the edit', () => {
  // Arrange
  const state = initialGridState()

  // Act
  const next = startEdit(state, 'PT-0001', 'quantity')

  // Assert
  expect(next.editing).toEqual({
    rowId: 'PT-0001',
    columnId: 'quantity',
    draft: '17',
    error: null,
    isSeeded: false,
  })
  expect(next.focus).toEqual({ rowId: 'PT-0001', columnId: 'quantity' })
  expect(next.message).toBe(
    'Editing Quantity of Brass hinge. Enter saves, Escape cancels.',
  )
})

test('a character typed on a cell opens the editor with that character in place of the value', () => {
  // Arrange
  const state = initialGridState()

  // Act
  const next = startEdit(state, 'PT-0001', 'item', 'O')

  // Assert
  expect(next.editing?.draft).toBe('O')
  expect(next.editing?.isSeeded).toBe(true)
})

test('the Category and In stock cells open a choice and a check box that start from their own values', () => {
  // Arrange
  const state = initialGridState()

  // Act
  const choice = startEdit(state, 'PT-0005', 'category')
  const box = startEdit(state, 'PT-0005', 'inStock')

  // Assert
  expect(choice.editing?.draft).toBe('Fasteners')
  expect(box.editing?.draft).toBe(false)
})

test('the code column opens no editor and says it is read-only', () => {
  // Arrange
  const state = initialGridState()

  // Act
  const next = startEdit(state, 'PT-0001', 'sku')

  // Assert
  expect(next.editing).toBeNull()
  expect(next.message).toBe('Code is read-only.')
})

test('a second request for the cell that is open keeps what the reader has typed', () => {
  // Arrange
  const typed = setDraft(
    startEdit(initialGridState(), 'PT-0001', 'quantity'),
    '99',
  )

  // Act
  const next = startEdit(typed, 'PT-0001', 'quantity')

  // Assert
  expect(next.editing?.draft).toBe('99')
})

test('a record that is not there opens no editor', () => {
  // Arrange
  const state = initialGridState()

  // Act
  const next = startEdit(state, 'PT-9999', 'quantity')

  // Assert
  expect(next.editing).toBeNull()
})

test('typing in the editor changes the draft and takes back the refusal of the last attempt to save', () => {
  // Arrange
  const refused = commitEdit(
    setDraft(startEdit(initialGridState(), 'PT-0001', 'quantity'), 'x'),
  )

  // Act
  const typing = setDraft(refused, '4')

  // Assert
  expect(refused.editing?.error).toBe(
    'Quantity is a whole number from 0 to 999.',
  )
  expect(typing.editing).toEqual({
    rowId: 'PT-0001',
    columnId: 'quantity',
    draft: '4',
    error: null,
    isSeeded: false,
  })
  expect(typing.message).toBe(
    'Editing Quantity of Brass hinge. Enter saves, Escape cancels.',
  )
})

test('a draft that arrives when no cell is being edited changes nothing', () => {
  // Arrange
  const state = initialGridState()

  // Act
  const next = setDraft(state, '5')

  // Assert
  expect(next).toBe(state)
})

test('saving an allowed quantity changes the record, closes the editor and says what was saved', () => {
  // Arrange
  const typed = setDraft(
    startEdit(initialGridState(), 'PT-0001', 'quantity'),
    '30',
  )

  // Act
  const saved = commitEdit(typed)

  // Assert
  expect(saved.byId.get('PT-0001')?.quantity).toBe(30)
  expect(saved.editing).toBeNull()
  expect(saved.message).toBe('Saved Quantity of Brass hinge: 30.')
})

test('saving a price shows it with two decimals, and saving an item name says the new name', () => {
  // Arrange
  const price = setDraft(startEdit(initialGridState(), 'PT-0001', 'price'), '2')
  const item = setDraft(
    startEdit(initialGridState(), 'PT-0001', 'item'),
    'Oak hinge',
  )

  // Act
  const savedPrice = commitEdit(price)
  const savedItem = commitEdit(item)

  // Assert
  expect(savedPrice.message).toBe('Saved Unit price of Brass hinge: 2.00.')
  expect(savedItem.message).toBe('Saved Item: Oak hinge.')
  expect(savedItem.byId.get('PT-0001')?.item).toBe('Oak hinge')
})

test('a value that is not allowed stays in the editor with the reason on the cell, and the record keeps its value', () => {
  // Arrange
  const typed = setDraft(
    startEdit(initialGridState(), 'PT-0001', 'quantity'),
    '1000',
  )

  // Act
  const refused = commitEdit(typed)

  // Assert
  expect(refused.editing?.error).toBe(
    'Quantity is a whole number from 0 to 999.',
  )
  expect(refused.byId.get('PT-0001')?.quantity).toBe(17)
  expect(refused.message).toBe(
    'Not saved. Quantity is a whole number from 0 to 999.',
  )
})

test('saving when nothing is being edited changes nothing', () => {
  // Arrange
  const state = initialGridState()

  // Act
  const next = commitEdit(state)

  // Assert
  expect(next).toBe(state)
})

test('saving the value of the column the grid is sorted by puts the record where its new value belongs', () => {
  // Arrange
  const sorted = toggleSort(initialGridState(), 'quantity')
  const typed = setDraft(startEdit(sorted, 'PT-0007', 'quantity'), '999')

  // Act
  const saved = commitEdit(typed)

  // Assert
  expect(sorted.order[0]).toBe('PT-0007')
  expect(saved.order[0]).toBe('PT-0018')
  expect(saved.order[239]).toBe('PT-0007')
})

test('cancelling closes the editor and keeps the value the cell had', () => {
  // Arrange
  const typed = setDraft(
    startEdit(initialGridState(), 'PT-0001', 'quantity'),
    '30',
  )

  // Act
  const cancelled = cancelEdit(typed)

  // Assert
  expect(cancelled.editing).toBeNull()
  expect(cancelled.byId.get('PT-0001')?.quantity).toBe(17)
  expect(cancelled.message).toBe(
    'Cancelled. Quantity of Brass hinge is still 17.',
  )
})

test('cancelling an empty note says the note is still empty, and cancelling when nothing is open changes nothing', () => {
  // Arrange
  const state = initialGridState()

  // Act
  const note = cancelEdit(startEdit(state, 'PT-0001', 'note'))
  const nothing = cancelEdit(state)

  // Assert
  expect(note.message).toBe('Cancelled. Note of Brass hinge is still empty.')
  expect(nothing).toBe(state)
})

test('leaving the editor with an allowed value saves it, as Enter would', () => {
  // Arrange
  const typed = setDraft(
    startEdit(initialGridState(), 'PT-0001', 'quantity'),
    '31',
  )

  // Act
  const left = leaveEdit(typed)

  // Assert
  expect(left.byId.get('PT-0001')?.quantity).toBe(31)
  expect(left.editing).toBeNull()
})

test('leaving the editor with a value that is not allowed drops the edit and says why it was not saved', () => {
  // Arrange
  const typed = setDraft(
    startEdit(initialGridState(), 'PT-0001', 'quantity'),
    'x',
  )

  // Act
  const left = leaveEdit(typed)

  // Assert
  expect(left.editing).toBeNull()
  expect(left.byId.get('PT-0001')?.quantity).toBe(17)
  expect(left.message).toBe(
    'Not saved. Quantity is a whole number from 0 to 999.',
  )
})

test('a blur that arrives after the editor has closed changes nothing', () => {
  // Arrange
  const state = initialGridState()

  // Act
  const next = leaveEdit(state)

  // Assert
  expect(next).toBe(state)
})

test('turning the In stock check box over changes the record with no editor and says what it is now', () => {
  // Arrange
  const state = initialGridState()

  // Act
  const out = toggleStock(state, 'PT-0001')
  const back = toggleStock(out, 'PT-0001')
  const missing = toggleStock(state, 'PT-9999')

  // Assert
  expect(out.byId.get('PT-0001')?.inStock).toBe(false)
  expect(out.message).toBe('Brass hinge is out of stock.')
  expect(back.byId.get('PT-0001')?.inStock).toBe(true)
  expect(back.message).toBe('Brass hinge is in stock.')
  expect(missing).toBe(state)
})
