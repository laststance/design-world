import { expect, test } from 'vitest'

import {
  catalogueReducer,
  CONNECTORS,
  filterConnectors,
  initialCatalogueState,
  pageCountOf,
  pageOf,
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
  const onThird = { categoryId: 'all', query: '', page: 3 }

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
