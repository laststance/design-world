import { expect, test } from 'vitest'

import {
  narrowStillContextOf,
  narrowWindowOf,
  ownStillContextOf,
  specimenWindowOf,
} from './specimen-window.ts'

test('runs web, desktop and terminal variants in a 1024 by 576 window', () => {
  // Arrange
  const platforms = ['web', 'desktop', 'terminal'] as const

  // Act
  const windows = platforms.map(specimenWindowOf)

  // Assert
  expect(windows).toEqual([
    { widthPx: 1024, heightPx: 576 },
    { widthPx: 1024, heightPx: 576 },
    { widthPx: 1024, heightPx: 576 },
  ])
})

test('runs a mobile variant in an upright 390 by 844 window', () => {
  // Arrange
  const platform = 'mobile'

  // Act
  const window = specimenWindowOf(platform)

  // Assert
  expect(window).toEqual({ widthPx: 390, heightPx: 844 })
})

test("gives a phone's stage a window as wide as the stage for a wide variant and for a mobile one, which differ in height", () => {
  // Arrange
  const platforms = ['web', 'mobile'] as const

  // Act
  const windows = platforms.map(narrowWindowOf)

  // Assert
  expect(windows).toEqual([
    { widthPx: 342, heightPx: 576 },
    { widthPx: 342, heightPx: 844 },
  ])
})

test("takes a variant's own still with a mouse, in the variant's own window", () => {
  // Arrange
  const platforms = ['web', 'mobile'] as const

  // Act
  const contexts = platforms.map(ownStillContextOf)

  // Assert
  expect(contexts).toEqual([
    { viewport: { width: 1024, height: 576 } },
    { viewport: { width: 390, height: 844 } },
  ])
})

test("takes the still of a phone's stage as a phone with a touch screen, so that its controls have a finger's 44px", () => {
  // Arrange
  const platforms = ['web', 'mobile'] as const

  // Act
  const contexts = platforms.map(narrowStillContextOf)

  // Assert
  expect(contexts).toEqual([
    {
      viewport: { width: 342, height: 576 },
      isMobile: true,
      hasTouch: true,
    },
    {
      viewport: { width: 342, height: 844 },
      isMobile: true,
      hasTouch: true,
    },
  ])
})
