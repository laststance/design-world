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

test('says that an app screen whose document fits the window still has more below while its scrolling main does', () => {
  // Arrange
  const document = { scrollTop: 0, clientHeight: 576, scrollHeight: 576 }
  const main = {
    scrollTop: 0,
    clientHeight: 576,
    scrollHeight: 1477,
    overflowY: 'auto',
    isInert: false,
  }

  // Act
  const atTop = hasMoreBelow(document, main)
  const atEnd = hasMoreBelow(document, { ...main, scrollTop: 901 })
  const nonScrolling = hasMoreBelow(document, {
    ...main,
    overflowY: 'visible',
  })

  // Assert
  expect([atTop, atEnd, nonScrolling]).toEqual([true, false, false])
})

test('reads the document alone when the document itself scrolls, so reaching the document’s end removes the fade even with a scrollable main above it', () => {
  // Arrange
  const document = { scrollTop: 900, clientHeight: 576, scrollHeight: 1476 }
  const main = {
    scrollTop: 0,
    clientHeight: 500,
    scrollHeight: 1400,
    overflowY: 'auto',
    isInert: false,
  }

  // Act
  const result = hasMoreBelow(document, main)

  // Assert
  expect(result).toBe(false)
})

test('says that an app screen a modal holds back has nothing below: its last buttons stand clear of the fade', () => {
  // Arrange
  const document = { scrollTop: 0, clientHeight: 576, scrollHeight: 576 }
  const main = {
    scrollTop: 0,
    clientHeight: 576,
    scrollHeight: 1477,
    overflowY: 'auto',
    isInert: false,
  }

  // Act
  const whileOpen = hasMoreBelow(document, { ...main, isInert: true })
  const onceAnswered = hasMoreBelow(document, main)

  // Assert
  expect([whileOpen, onceAnswered]).toEqual([false, true])
})
