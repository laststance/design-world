import { expect, test } from 'vitest'

import { matchPages, resultsSentence } from './search-model.ts'

test('a query finds the pages whose title or section holds it, in the notebook order', () => {
  // Arrange
  const query = 'se'

  // Act
  const titles = matchPages(query).map((page) => page.title)

  // Assert
  expect(titles).toEqual(['Seed storage', 'Seasonal checklist'])
})

test('every word of the query must be held, so a second word narrows the results', () => {
  // Arrange
  const query = 'plots sunny'

  // Act
  const titles = matchPages(query).map((page) => page.title)

  // Assert
  expect(titles).toEqual(['Sunny border'])
})

test('an empty or blank query lists no page', () => {
  // Arrange
  const queries = ['', '   ']

  // Act
  const counts = queries.map((query) => matchPages(query).length)

  // Assert
  expect(counts).toEqual([0, 0])
})

test('no more than five results are listed even when more pages match', () => {
  // Arrange
  const query = 'o'

  // Act
  const results = matchPages(query)

  // Assert
  expect(results).toHaveLength(5)
})

test('the results sentence counts the pages, uses the singular for one and says so in words for none', () => {
  // Arrange
  const queries = ['soil', 'journal', 'zq', '  ']

  // Act
  const sentences = queries.map((query) => resultsSentence(query))

  // Assert
  expect(sentences).toEqual([
    '1 page matches soil.',
    '3 pages match journal.',
    'No page matches zq.',
    'Type a word to search.',
  ])
})
