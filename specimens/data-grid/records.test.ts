import { expect, test } from 'vitest'

import { makeRecords } from './records.ts'

test('the sample holds 240 records, so that the grid has far more rows than a screen shows', () => {
  // Arrange
  // Act
  const records = makeRecords()

  // Assert
  expect(records).toHaveLength(240)
})

test('the first record is a brass hinge with the values of its formula, the same on every load', () => {
  // Arrange
  // Act
  const [first] = makeRecords()

  // Assert
  expect(first).toEqual({
    id: 'PT-0001',
    item: 'Brass hinge',
    sku: 'PT-0001',
    category: 'Hardware',
    quantity: 17,
    price: 1.5,
    inStock: true,
    shelf: 'A-01',
    note: '',
  })
})

test('every record has an id, an item name and a code of its own, so that no two rows look alike', () => {
  // Arrange
  const records = makeRecords()

  // Act
  const ids = new Set(records.map((record) => record.id))
  const items = new Set(records.map((record) => record.item))

  // Assert
  expect(ids.size).toBe(240)
  expect(items.size).toBe(240)
})

test('every value stays in the range its column allows, so that the sample never starts with a value the editor would refuse', () => {
  // Arrange
  const records = makeRecords()

  // Act
  const outOfRange = records.filter(
    (record) =>
      !Number.isInteger(record.quantity) ||
      record.quantity < 0 ||
      record.quantity > 999 ||
      record.price < 0.01 ||
      record.price > 999.99 ||
      !/^[A-F]-\d{2}$/u.test(record.shelf) ||
      record.item.length > 40 ||
      record.note.length > 40,
  )

  // Assert
  expect(outOfRange).toEqual([])
})

test('some parts are sold out, some are out of stock and some carry a note, so that every kind of cell has a value to show', () => {
  // Arrange
  const records = makeRecords()

  // Act
  const soldOut = records.filter((record) => record.quantity === 0)
  const outOfStock = records.filter((record) => !record.inStock)
  const withNote = records.filter((record) => record.note !== '')

  // Assert
  expect(soldOut.map((record) => record.id).slice(0, 3)).toEqual([
    'PT-0007',
    'PT-0018',
    'PT-0029',
  ])
  expect(outOfStock).toHaveLength(27)
  expect(withNote).toHaveLength(48)
})

test('a smaller count makes that many records, which the other tests use for rows they can count', () => {
  // Arrange
  // Act
  const records = makeRecords(3)

  // Assert
  expect(records.map((record) => record.item)).toEqual([
    'Brass hinge',
    'Brass latch',
    'Brass drawer pull',
  ])
})
