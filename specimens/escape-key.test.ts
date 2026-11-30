import { expect, test } from 'vitest'

import { isEscapeOfPage } from './escape-key.ts'

test('Escape is the page’s, so it closes what is open and leaves a specimen', () => {
  // Arrange
  const press = { key: 'Escape', isComposing: false, keyCode: 27 }

  // Act
  const isPages = isEscapeOfPage(press)

  // Assert
  expect(isPages).toBe(true)
})

test('an Escape that puts away what an input method is composing closes nothing', () => {
  // Arrange
  const press = { key: 'Escape', isComposing: true, keyCode: 229 }

  // Act
  const isPages = isEscapeOfPage(press)

  // Assert
  expect(isPages).toBe(false)
})

test('in Safari, which ends the composition before it reports the Escape that ended it, that Escape closes nothing', () => {
  // Arrange
  const press = { key: 'Escape', isComposing: false, keyCode: 229 }

  // Act
  const isPages = isEscapeOfPage(press)

  // Assert
  expect(isPages).toBe(false)
})

test('any other key closes nothing', () => {
  // Arrange
  const press = { key: 'Enter', isComposing: false, keyCode: 13 }

  // Act
  const isPages = isEscapeOfPage(press)

  // Assert
  expect(isPages).toBe(false)
})
