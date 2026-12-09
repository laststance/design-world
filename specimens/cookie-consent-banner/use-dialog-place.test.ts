import { expect, test } from 'vitest'

import { dialogTopUnder } from './use-dialog-place.ts'

test('a dialog opened under the sample bar of a laptop starts 8 px under the foot of the bar, leaving its second line clear', () => {
  // Arrange
  const barBottom = 73.4

  // Act
  const top = dialogTopUnder(barBottom)

  // Assert
  expect(top).toBe(82)
})

test('a dialog opened once the page has scrolled the sample bar away keeps 16 px from the top of the window', () => {
  // Arrange
  const barBottom = -320

  // Act
  const top = dialogTopUnder(barBottom)

  // Assert
  expect(top).toBe(16)
})
