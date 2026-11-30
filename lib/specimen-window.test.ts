import { expect, test } from 'vitest'

import { specimenWindowOf } from './specimen-window.ts'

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
