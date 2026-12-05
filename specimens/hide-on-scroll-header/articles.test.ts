import { expect, test } from 'vitest'

import { filterArticles, sectionFrom } from './articles.ts'

test('the search keeps the articles whose title holds the typed words, whatever the case or the spaces round them', () => {
  // Arrange
  const typed = '  TIDE '

  // Act
  const ids = filterArticles(typed).map((article) => article.id)

  // Assert
  expect(ids).toEqual(['tides'])
})

test('an empty search keeps all ten articles', () => {
  // Arrange
  const typed = ''

  // Act
  const articles = filterArticles(typed)

  // Assert
  expect(articles).toHaveLength(10)
})

test('a search that matches no title keeps none', () => {
  // Arrange
  const typed = 'volcano'

  // Act
  const articles = filterArticles(typed)

  // Assert
  expect(articles).toEqual([])
})

test('the three names of the menu are sections, and a name that is not one leaves the section as it was', () => {
  // Arrange
  const names = ['Front page', 'Saved', 'Archive', 'Sports', '']

  // Act
  const sections = names.map((name) => sectionFrom(name, 'Saved'))

  // Assert
  expect(sections).toEqual(['Front page', 'Saved', 'Archive', 'Saved', 'Saved'])
})

test('a value that is not text leaves the section as it was', () => {
  // Arrange
  const value: unknown = 42

  // Act
  const section = sectionFrom(value, 'Saved')

  // Assert
  expect(section).toBe('Saved')
})
