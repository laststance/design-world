import { expect, test } from 'vitest'

import { nextTileIndex } from './grid-navigation.ts'

test('the right arrow goes to the next tile in reading order, across the end of a row, and stops at the last tile', () => {
  // Arrange
  const grid = { columns: 3, count: 9 }

  // Act
  const fromMiddle = nextTileIndex({ ...grid, index: 1 }, 'ArrowRight')
  const acrossRows = nextTileIndex({ ...grid, index: 2 }, 'ArrowRight')
  const atTheEnd = nextTileIndex({ ...grid, index: 8 }, 'ArrowRight')

  // Assert
  expect(fromMiddle).toBe(2)
  expect(acrossRows).toBe(3)
  expect(atTheEnd).toBe(8)
})

test('the left arrow goes to the previous tile in reading order and stops at the first tile', () => {
  // Arrange
  const grid = { columns: 3, count: 9 }

  // Act
  const fromMiddle = nextTileIndex({ ...grid, index: 4 }, 'ArrowLeft')
  const acrossRows = nextTileIndex({ ...grid, index: 3 }, 'ArrowLeft')
  const atTheStart = nextTileIndex({ ...grid, index: 0 }, 'ArrowLeft')

  // Assert
  expect(fromMiddle).toBe(3)
  expect(acrossRows).toBe(2)
  expect(atTheStart).toBe(0)
})

test('the down arrow goes one row down in the same column and stays put in the last row', () => {
  // Arrange
  const grid = { columns: 3, count: 9 }

  // Act
  const fromTopRow = nextTileIndex({ ...grid, index: 1 }, 'ArrowDown')
  const fromMiddleRow = nextTileIndex({ ...grid, index: 3 }, 'ArrowDown')
  const fromLastRow = nextTileIndex({ ...grid, index: 7 }, 'ArrowDown')

  // Assert
  expect(fromTopRow).toBe(4)
  expect(fromMiddleRow).toBe(6)
  expect(fromLastRow).toBe(7)
})

test('the down arrow from above a short last row goes to the last tile, which is the nearest one', () => {
  // Arrange
  const grid = { columns: 3, count: 8 }

  // Act
  const fromRightColumn = nextTileIndex({ ...grid, index: 5 }, 'ArrowDown')

  // Assert
  expect(fromRightColumn).toBe(7)
})

test('the up arrow goes one row up in the same column and stays put in the top row', () => {
  // Arrange
  const grid = { columns: 3, count: 9 }

  // Act
  const fromLastRow = nextTileIndex({ ...grid, index: 7 }, 'ArrowUp')
  const fromTopRow = nextTileIndex({ ...grid, index: 2 }, 'ArrowUp')

  // Assert
  expect(fromLastRow).toBe(4)
  expect(fromTopRow).toBe(2)
})

test('Home goes to the first tile and End to the last one, from anywhere', () => {
  // Arrange
  const grid = { columns: 3, count: 9 }

  // Act
  const home = nextTileIndex({ ...grid, index: 5 }, 'Home')
  const end = nextTileIndex({ ...grid, index: 5 }, 'End')

  // Assert
  expect(home).toBe(0)
  expect(end).toBe(8)
})

test('a key that is no movement key gives no tile, so that the page keeps it', () => {
  // Arrange
  const grid = { columns: 3, count: 9, index: 4 }

  // Act
  const letter = nextTileIndex(grid, 'a')
  const tab = nextTileIndex(grid, 'Tab')
  const escape = nextTileIndex(grid, 'Escape')

  // Assert
  expect(letter).toBeNull()
  expect(tab).toBeNull()
  expect(escape).toBeNull()
})
