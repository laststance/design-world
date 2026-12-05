import { expect, test } from 'vitest'

import {
  ARTICLE_PARAGRAPHS,
  isButtonShown,
  SHOW_AFTER_SCREENS,
} from './back-to-top-model.ts'

test('the button waits for one screen of scrolling, the height of the box', () => {
  // Arrange
  const boxHeight = 448

  // Act
  const justBefore = isButtonShown(447, boxHeight)
  const exactlyOneScreen = isButtonShown(448, boxHeight)

  // Assert
  expect(SHOW_AFTER_SCREENS).toBe(1)
  expect(justBefore).toBe(false)
  expect(exactlyOneScreen).toBe(true)
})

test('the button stays shown all the way to the end of the article', () => {
  // Arrange
  const boxHeight = 448

  // Act
  const atTheEnd = isButtonShown(5000, boxHeight)

  // Assert
  expect(atTheEnd).toBe(true)
})

test('a box that has not been scrolled never shows the button, even one that reports no height', () => {
  // Arrange
  const unscrolled = 0

  // Act
  const withNoHeight = isButtonShown(unscrolled, 0)
  const withHeight = isButtonShown(unscrolled, 448)

  // Assert
  expect(withNoHeight).toBe(false)
  expect(withHeight).toBe(false)
})

test('the article has fourteen paragraphs, long enough to scroll the box well past the one screen the button waits for', () => {
  // Arrange
  const paragraphs = ARTICLE_PARAGRAPHS

  // Act
  const characters = paragraphs.join('').length

  // Assert
  expect(paragraphs).toHaveLength(14)
  expect(characters).toBeGreaterThan(3000)
})
