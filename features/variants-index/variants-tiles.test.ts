// @vitest-environment happy-dom
import { expect, test } from 'vitest'

import { showKeptTiles } from './variants-tiles.ts'

/** Builds a list of tiles in the page's body, as the Variants index writes them, and a paragraph that is no tile. */
function listOfTiles(count: number): void {
  const list = document.createElement('ul')
  // One list item for each tile, marked as the page marks them
  for (let index = 0; index < count; index += 1) {
    const tile = document.createElement('li')
    tile.setAttribute('data-variant-tile', '')
    tile.textContent = `Tile ${index}`
    list.append(tile)
  }
  const other = document.createElement('p')
  other.setAttribute('data-other', '')
  other.textContent = 'Not a tile'
  document.body.replaceChildren(list, other)
}

test('hides the tiles the filters do not keep and shows the ones they keep', () => {
  // Arrange
  listOfTiles(3)

  // Act
  showKeptTiles(document, [true, false, true])

  // Assert
  expect(
    [...document.querySelectorAll<HTMLElement>('[data-variant-tile]')].map(
      (tile) => tile.hidden,
    ),
  ).toEqual([false, true, false])
})

test('shows again a tile that an earlier filter had hidden', () => {
  // Arrange
  listOfTiles(2)
  showKeptTiles(document, [false, false])

  // Act
  showKeptTiles(document, [true, true])

  // Assert
  expect(
    [...document.querySelectorAll<HTMLElement>('[data-variant-tile]')].map(
      (tile) => tile.hidden,
    ),
  ).toEqual([false, false])
})

test('hides a tile that has no flag, and leaves every element that is no tile alone', () => {
  // Arrange
  listOfTiles(3)

  // Act
  showKeptTiles(document, [true])

  // Assert
  expect([
    [...document.querySelectorAll<HTMLElement>('[data-variant-tile]')].map(
      (tile) => tile.hidden,
    ),
    document.querySelector<HTMLElement>('[data-other]')?.hidden,
  ]).toEqual([[false, true, true], false])
})
