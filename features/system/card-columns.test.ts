import { expect, test } from 'vitest'

import { cardColumnsStyle, columnsFor } from './card-columns.ts'

test('five cards stand five across where five fit, three and two where four fit, and one column where only two fit: never four and one, which left a card alone', () => {
  // Arrange
  const cardCount = 5

  // Act
  const columns = [2, 3, 4, 5].map((most) => columnsFor(cardCount, most))

  // Assert
  expect(columns).toEqual([1, 3, 3, 5])
})

test('four cards stand two by two or four across, never three and one', () => {
  // Arrange
  const cardCount = 4

  // Act
  const columns = [2, 3, 4, 5].map((most) => columnsFor(cardCount, most))

  // Assert
  expect(columns).toEqual([2, 2, 4, 4])
})

test('three cards stand three across or in one column, never two and one', () => {
  // Arrange
  const cardCount = 3

  // Act
  const columns = [2, 3, 4, 5].map((most) => columnsFor(cardCount, most))

  // Assert
  expect(columns).toEqual([1, 3, 3, 3])
})

test('eight cards stand two or four across, so that every row holds equal cards', () => {
  // Arrange
  const cardCount = 8

  // Act
  const columns = [2, 3, 4, 5].map((most) => columnsFor(cardCount, most))

  // Assert
  expect(columns).toEqual([2, 2, 4, 4])
})

test('six cards stand two by three or three by two, never five and one', () => {
  // Arrange
  const cardCount = 6

  // Act
  const columns = [2, 3, 4, 5].map((most) => columnsFor(cardCount, most))

  // Assert
  expect(columns).toEqual([2, 3, 3, 3])
})

test('the style names the columns from each width as custom properties', () => {
  // Arrange
  const cardCount = 5

  // Act
  const style = cardColumnsStyle(cardCount)

  // Assert
  expect(style).toBe('--cards-2: 1; --cards-3: 3; --cards-4: 3; --cards-5: 5')
})

test('steps down card columns at narrow breakpoints when a long unbroken token name would wrap inside the word', () => {
  // Arrange
  const airbnbTokens = 3
  const airbnbLongestWord = 24
  const liquidGlassTokens = 4
  const liquidGlassLongestWord = 20

  // Act
  const airbnbStyle = cardColumnsStyle(airbnbTokens, airbnbLongestWord)
  const liquidGlassStyle = cardColumnsStyle(
    liquidGlassTokens,
    liquidGlassLongestWord,
  )

  // Assert
  expect(airbnbStyle).toBe(
    '--cards-2: 1; --cards-3: 1; --cards-4: 3; --cards-5: 3',
  )
  expect(liquidGlassStyle).toBe(
    '--cards-2: 2; --cards-3: 2; --cards-4: 2; --cards-5: 4',
  )
})
