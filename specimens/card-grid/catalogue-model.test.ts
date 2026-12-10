import { expect, test } from 'vitest'

import {
  catalogueReducer,
  catalogueStatus,
  CONNECTORS,
  filterConnectors,
  initialCatalogueState,
  pageCountOf,
  pageOf,
  statusOf,
  widestStatuses,
} from './catalogue-model.ts'

test('holds 112 connectors that fill five pages of twenty-four', () => {
  // Arrange
  const count = CONNECTORS.length

  // Act
  const pages = pageCountOf(count)

  // Assert
  expect(count).toBe(112)
  expect(pages).toBe(5)
})

test('shows the first twenty-four connectors on the first page and the last sixteen on the fifth', () => {
  // Arrange
  const first = initialCatalogueState()
  const last = { ...first, page: 5 }

  // Act
  const firstPage = pageOf(first)
  const lastPage = pageOf(last)

  // Assert
  expect(firstPage).toHaveLength(24)
  expect(lastPage).toHaveLength(16)
})

test('narrows the catalogue to one category of fourteen', () => {
  // Arrange
  const category = 'security'

  // Act
  const items = filterConnectors(category, '')

  // Assert
  expect(items).toHaveLength(14)
  expect(items.every((item) => item.categoryId === 'security')).toBe(true)
})

test('keeps only the connectors that hold every typed word, whatever its case', () => {
  // Arrange
  const query = 'VAULT  birch'

  // Act
  const items = filterConnectors('all', query)

  // Assert
  expect(items.map((item) => item.title)).toEqual(['Birch Vault'])
})

test('finds nothing for words no connector holds and still counts one page', () => {
  // Arrange
  const query = 'zzzz'

  // Act
  const items = filterConnectors('all', query)

  // Assert
  expect(items).toHaveLength(0)
  expect(pageCountOf(items.length)).toBe(1)
})

test('goes back to the first page when the category or the search changes', () => {
  // Arrange
  const onThird = { categoryId: 'all', query: '', page: 3, pressedId: null }

  // Act
  const byCategory = catalogueReducer(onThird, {
    type: 'category',
    id: 'design',
  })
  const bySearch = catalogueReducer(onThird, { type: 'search', query: 'relay' })

  // Assert
  expect(byCategory.page).toBe(1)
  expect(bySearch.page).toBe(1)
})

test('stops stepping at the first and the last page', () => {
  // Arrange
  const first = initialCatalogueState()
  const last = { ...first, page: 5 }

  // Act
  const before = catalogueReducer(first, { type: 'step', by: -1 })
  const after = catalogueReducer(last, { type: 'step', by: 1 })

  // Assert
  expect(before.page).toBe(1)
  expect(after.page).toBe(5)
})

test('the status names the pressed card, and forgets it when a category, a search or a step changes the cards on screen', () => {
  // Arrange
  const pressed = catalogueReducer(initialCatalogueState(), {
    type: 'press',
    id: 'analytics-2',
  })

  // Act
  const byCategory = catalogueReducer(pressed, {
    type: 'category',
    id: 'design',
  })
  const bySearch = catalogueReducer(pressed, { type: 'search', query: 'zzzz' })
  const byStep = catalogueReducer(pressed, { type: 'step', by: 1 })

  // Assert
  expect(catalogueStatus(pressed)).toBe(
    '112 connectors. Pressed Birch Funnel; its page would open here.',
  )
  expect(catalogueStatus(byCategory)).toBe('14 connectors')
  expect(catalogueStatus(bySearch)).toBe('0 connectors')
  expect(catalogueStatus(byStep)).toBe('112 connectors')
})

test('a step past the first page keeps the pressed card, whose page is still on screen', () => {
  // Arrange
  const pressed = catalogueReducer(initialCatalogueState(), {
    type: 'press',
    id: 'analytics-2',
  })

  // Act
  const pastFirst = catalogueReducer(pressed, { type: 'step', by: -1 })

  // Assert
  expect(pastFirst.page).toBe(1)
  expect(catalogueStatus(pastFirst)).toBe(
    '112 connectors. Pressed Birch Funnel; its page would open here.',
  )
})

test('the status counts one connector in the singular and a press after the count', () => {
  // Arrange
  const one = 1

  // Act
  const counted = statusOf(one, null)
  const pressed = statusOf(one, 'Kiln Vault')

  // Assert
  expect(counted).toBe('1 connector')
  expect(pressed).toBe(
    '1 connector. Pressed Kiln Vault; its page would open here.',
  )
})

test('the status keeps the room of a press of each of the 112 cards at the count of the whole catalogue', () => {
  // Arrange
  const pressSentence =
    /^112 connectors\. Pressed .+; its page would open here\.$/u

  // Act
  const widest = widestStatuses()

  // Assert
  expect(widest).toHaveLength(112)
  expect(new Set(widest).size).toBe(112)
  expect(widest.every((sentence) => pressSentence.test(sentence))).toBe(true)
  expect(widest[0]).toBe(
    '112 connectors. Pressed Amber Counter; its page would open here.',
  )
  expect(widest.at(-1)).toBe(
    '112 connectors. Pressed Cinder Queue; its page would open here.',
  )
  expect(widest).toContain(
    '112 connectors. Pressed Juniper Terminal; its page would open here.',
  )
})
