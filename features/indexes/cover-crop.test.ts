import { expect, test } from 'vitest'

import type { PngPixels } from '../../lib/png-pixels.ts'

import { cropBoxOf, cropStyleOf, crossedEdgesOf } from './cover-crop.ts'

/**
 * Makes a picture of one flat colour with rectangles of other colours laid on it, the way a recorded still is a ground
 * with words and shapes on it.
 *
 * @param rectangles - The rectangles to lay on the ground, each with its place, size and colour.
 * @returns A 1024 by 576 picture of three channels.
 */
function stillWith(
  rectangles: readonly {
    x: number
    y: number
    width: number
    height: number
    colour: readonly [number, number, number]
  }[],
): PngPixels {
  const width = 1024
  const height = 576
  const data = new Uint8Array(width * height * 3).fill(16)
  // Each rectangle is painted pixel by pixel over the ground
  for (const rectangle of rectangles) {
    // Each row of the rectangle
    for (
      let row = rectangle.y;
      row < rectangle.y + rectangle.height;
      row += 1
    ) {
      // Each pixel of the row
      for (
        let column = rectangle.x;
        column < rectangle.x + rectangle.width;
        column += 1
      ) {
        data.set(rectangle.colour, (row * width + column) * 3)
      }
    }
  }
  return { width, height, channels: 3, data }
}

test('gives a crop the height of a 16:9 picture as wide as it, to the pixel', () => {
  // Arrange
  const crop = { x: 40, y: 20, width: 592 }

  // Act
  const box = cropBoxOf(crop)

  // Assert
  expect(box).toEqual({ x: 40, y: 20, width: 592, height: 333 })
})

test('finds no edge crossed where the crop stands on the ground between a picture’s parts, whatever the parts hold', () => {
  // Arrange
  // A card of 400 by 300 with a word inside it, and the crop around the card with ground on every side of it
  const still = stillWith([
    { x: 200, y: 100, width: 400, height: 300, colour: [32, 32, 32] },
    { x: 260, y: 160, width: 120, height: 14, colour: [255, 255, 255] },
  ])

  // Act
  const edges = crossedEdgesOf(still, { x: 180, y: 70, width: 640 })

  // Assert
  expect(edges).toEqual([])
})

test('finds the edges that a card’s border crosses, since a crop that begins inside a card and ends outside it cuts the card', () => {
  // Arrange
  const still = stillWith([
    { x: 200, y: 100, width: 400, height: 300, colour: [32, 32, 32] },
  ])

  // Act
  // The crop's left edge is inside the card and its right edge on the ground: the card's right border crosses the top and the bottom
  const edges = crossedEdgesOf(still, { x: 480, y: 120, width: 320 })

  // Assert
  expect(edges).toEqual(['top', 'bottom'])
})

test('finds an edge that cuts a word, and names only that edge', () => {
  // Arrange
  // A word of 200 by 14 whose middle the crop's top edge passes through, on a crop whose other edges are on the ground
  const still = stillWith([
    { x: 300, y: 150, width: 200, height: 14, colour: [255, 255, 255] },
  ])

  // Act
  const edges = crossedEdgesOf(still, { x: 280, y: 156, width: 320 })

  // Assert
  expect(edges).toEqual(['top'])
})

test('finds an edge that a word comes within 2px of on the outside, since the tile draws the crop smaller than the still and mixes its rim', () => {
  // Arrange
  // The word's last row is 2 rows above the crop's top edge, which is on the ground itself
  const still = stillWith([
    { x: 300, y: 150, width: 200, height: 14, colour: [255, 255, 255] },
  ])

  // Act
  const edges = crossedEdgesOf(still, { x: 280, y: 165, width: 320 })

  // Assert
  expect(edges).toEqual(['top'])
})

test('finds an edge that a word stands within 6px inside of, since a part that touches the tile’s rim reads as cut', () => {
  // Arrange
  // The word starts 4 rows under the crop's top edge, which is on the ground itself
  const still = stillWith([
    { x: 300, y: 154, width: 200, height: 14, colour: [255, 255, 255] },
  ])

  // Act
  const edges = crossedEdgesOf(still, { x: 280, y: 150, width: 320 })

  // Assert
  expect(edges).toEqual(['top'])
})

test('reads a crop at the still’s own border, where there are no lines outside it to read', () => {
  // Arrange
  const still = stillWith([])

  // Act
  const edges = crossedEdgesOf(still, { x: 0, y: 0, width: 320 })

  // Assert
  expect(edges).toEqual([])
})

test('refuses a crop that reaches past the still', () => {
  // Arrange
  const still = stillWith([])

  // Act
  const read = (): unknown =>
    crossedEdgesOf(still, { x: 800, y: 0, width: 320 })

  // Assert
  expect(read).toThrow('The crop does not lie inside the still.')
})

test('writes the zoom and the start of a crop as numbers that the style sheet turns into the picture’s size and place', () => {
  // Arrange
  const crop = { x: 256, y: 144, width: 512 }

  // Act
  const style = cropStyleOf(crop, 1024)

  // Assert
  expect(style).toBe('--crop-zoom:2;--crop-left:0.5;--crop-top:0.28125')
})

test('rounds a zoom that is not whole to five decimals', () => {
  // Arrange
  const crop = { x: 156, y: 192, width: 336 }

  // Act
  const style = cropStyleOf(crop, 1024)

  // Assert
  expect(style).toBe(
    '--crop-zoom:3.04762;--crop-left:0.46429;--crop-top:0.57143',
  )
})

test('writes no style for a cover with no crop, so that the still fills its box whole', () => {
  // Arrange
  const crop = undefined

  // Act
  const style = cropStyleOf(crop, 1024)

  // Assert
  expect(style).toBe('')
})
