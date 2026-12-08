import { expect, test } from 'vitest'

import {
  firstTileAfterWindow,
  TILE_WINDOW,
  windowedTiles,
} from './variants-window.ts'

test('the window shows the first kept tiles up to its size and leaves the rest for "Show more"', () => {
  // Arrange
  const kept = [true, false, true, true, true]

  // Act
  const onScreen = windowedTiles(kept, 2)

  // Assert
  expect(onScreen).toEqual([true, false, true, false, false])
})

test('a list the filters keep shorter than the window shows whole', () => {
  // Arrange
  const kept = [true, false, true]

  // Act
  const onScreen = windowedTiles(kept, TILE_WINDOW)

  // Assert
  expect(onScreen).toEqual([true, false, true])
})

test('"Show more" moves the focus to the kept tile just after the window, and to none once the window holds them all', () => {
  // Arrange
  const kept = [true, false, true, false, true]

  // Act
  const afterTwo = firstTileAfterWindow(kept, 2)
  const afterThree = firstTileAfterWindow(kept, 3)

  // Assert
  expect(afterTwo).toBe(4)
  expect(afterThree).toBe(-1)
})
