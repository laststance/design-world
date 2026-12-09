import { expect, test } from 'vitest'

import { scrollLeftAfterWheel } from './sideways-wheel.ts'

test('moves the row by the height of a wheel that runs up and down, so that a mouse with no sideways wheel reaches the tabs and the chips', () => {
  // Arrange
  const track = { scrollLeft: 0, clientWidth: 342, scrollWidth: 600 }

  // Act
  const scrollLeft = scrollLeftAfterWheel(track, {
    deltaX: 0,
    deltaY: 100,
    deltaMode: 0,
  })

  // Assert
  expect(scrollLeft).toBe(100)
})

test('moves the row back for a wheel that runs up', () => {
  // Arrange
  const track = { scrollLeft: 150, clientWidth: 342, scrollWidth: 600 }

  // Act
  const scrollLeft = scrollLeftAfterWheel(track, {
    deltaX: 0,
    deltaY: -100,
    deltaMode: 0,
  })

  // Assert
  expect(scrollLeft).toBe(50)
})

test('stops the row at its end for a wheel that goes further, and leaves the wheel to the page once the row is there', () => {
  // Arrange
  const nearTheEnd = { scrollLeft: 250, clientWidth: 342, scrollWidth: 600 }
  const atTheEnd = { scrollLeft: 258, clientWidth: 342, scrollWidth: 600 }
  const wheel = { deltaX: 0, deltaY: 100, deltaMode: 0 }

  // Act
  const toTheEnd = scrollLeftAfterWheel(nearTheEnd, wheel)
  const pastTheEnd = scrollLeftAfterWheel(atTheEnd, wheel)

  // Assert
  expect([toTheEnd, pastTheEnd]).toEqual([258, null])
})

test('leaves a wheel that runs up to the page at the start of the row, so that a reader is never held by the row', () => {
  // Arrange
  const track = { scrollLeft: 0, clientWidth: 342, scrollWidth: 600 }

  // Act
  const scrollLeft = scrollLeftAfterWheel(track, {
    deltaX: 0,
    deltaY: -100,
    deltaMode: 0,
  })

  // Assert
  expect(scrollLeft).toBeNull()
})

test('leaves a wheel that runs along the row to the browser, which moves it by itself', () => {
  // Arrange
  const track = { scrollLeft: 0, clientWidth: 342, scrollWidth: 600 }

  // Act
  const scrollLeft = scrollLeftAfterWheel(track, {
    deltaX: 100,
    deltaY: 10,
    deltaMode: 0,
  })

  // Assert
  expect(scrollLeft).toBeNull()
})

test('leaves a wheel to the page when everything in the row fits and there is no row to move', () => {
  // Arrange
  const track = { scrollLeft: 0, clientWidth: 342, scrollWidth: 342 }

  // Act
  const scrollLeft = scrollLeftAfterWheel(track, {
    deltaX: 0,
    deltaY: 100,
    deltaMode: 0,
  })

  // Assert
  expect(scrollLeft).toBeNull()
})

test('reads a wheel of lines as 16 px a line and a wheel of pages as the width of the track', () => {
  // Arrange
  const track = { scrollLeft: 0, clientWidth: 342, scrollWidth: 1104 }

  // Act
  const byLines = scrollLeftAfterWheel(track, {
    deltaX: 0,
    deltaY: 3,
    deltaMode: 1,
  })
  const byPages = scrollLeftAfterWheel(track, {
    deltaX: 0,
    deltaY: 1,
    deltaMode: 2,
  })

  // Assert
  expect([byLines, byPages]).toEqual([48, 342])
})
