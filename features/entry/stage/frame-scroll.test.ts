import { expect, test } from 'vitest'

import { hasMoreBelow } from './frame-scroll.ts'

test('says that a tall specimen at its top has more below: the view fades at its lower edge', () => {
  // Arrange
  const document = { scrollTop: 0, clientHeight: 576, scrollHeight: 4417 }

  // Act
  const result = hasMoreBelow(document)

  // Assert
  expect(result).toBe(true)
})

test('says that a specimen that fits its window has nothing below: a fade would promise what is not there', () => {
  // Arrange
  const document = { scrollTop: 0, clientHeight: 576, scrollHeight: 576 }

  // Act
  const result = hasMoreBelow(document)

  // Assert
  expect(result).toBe(false)
})

test('says that a specimen scrolled to its end has nothing below', () => {
  // Arrange
  const document = { scrollTop: 3841, clientHeight: 576, scrollHeight: 4417 }

  // Act
  const result = hasMoreBelow(document)

  // Assert
  expect(result).toBe(false)
})

test('takes a scroll position a third of a pixel short of the end as the end: a device pixel ratio of 3 scrolls in thirds', () => {
  // Arrange
  const document = {
    scrollTop: 3840.67,
    clientHeight: 576,
    scrollHeight: 4417,
  }

  // Act
  const result = hasMoreBelow(document)

  // Assert
  expect(result).toBe(false)
})

test('says that a specimen two pixels short of its end has more below', () => {
  // Arrange
  const document = { scrollTop: 3839, clientHeight: 576, scrollHeight: 4417 }

  // Act
  const result = hasMoreBelow(document)

  // Assert
  expect(result).toBe(true)
})
