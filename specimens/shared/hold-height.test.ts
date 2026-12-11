// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from 'vitest'

import { holdHeight, releaseHeight } from './hold-height.ts'

afterEach(() => {
  vi.restoreAllMocks()
})

test('a press that makes a panel shorter keeps its height as room, and never lets a later hold shrink it', () => {
  // Arrange
  const panel = document.createElement('div')
  const heights = [480, 120]
  vi.spyOn(panel, 'getBoundingClientRect').mockImplementation(
    () => new DOMRect(0, 0, 300, heights.shift() ?? 0),
  )

  // Act
  holdHeight(panel)
  holdHeight(panel)

  // Assert
  expect(panel.style.minHeight).toBe('480px')
})

test('the room goes once the specimen lets it go, so the next state draws its own height', () => {
  // Arrange
  const panel = document.createElement('div')
  vi.spyOn(panel, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 300, 480),
  )
  holdHeight(panel)

  // Act
  releaseHeight(panel)

  // Assert
  expect(panel.style.minHeight).toBe('')
})
