import { readFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

import { expect, test } from 'vitest'

import { decodePng } from './png-pixels.ts'

/**
 * Writes the bytes of a PNG file out of rows that are already filtered. The checksums are left at zero: the reader
 * does not check them, and what the tests ask of it is the pixels.
 *
 * @param header - The picture's width, height, bit depth, colour type and interlace method.
 * @param filteredRows - The bytes of the rows, each with its filter byte first.
 * @returns The file's bytes.
 */
function pngOf(
  header: {
    width: number
    height: number
    bitDepth: number
    colourType: number
    interlace: number
  },
  filteredRows: readonly number[],
): Uint8Array {
  const chunk = (type: string, data: Uint8Array): number[] => {
    const length = new Uint8Array(4)
    new DataView(length.buffer).setUint32(0, data.length)
    return [
      ...length,
      ...[...type].map((letter) => letter.charCodeAt(0)),
      ...data,
      0,
      0,
      0,
      0,
    ]
  }
  const headerBytes = new Uint8Array(13)
  const view = new DataView(headerBytes.buffer)
  view.setUint32(0, header.width)
  view.setUint32(4, header.height)
  headerBytes.set(
    [header.bitDepth, header.colourType, 0, 0, header.interlace],
    8,
  )
  return Uint8Array.from([
    0x89,
    0x50,
    0x4e,
    0x47,
    0x0d,
    0x0a,
    0x1a,
    0x0a,
    ...chunk('IHDR', headerBytes),
    ...chunk('IDAT', deflateSync(Uint8Array.from(filteredRows))),
    ...chunk('IEND', new Uint8Array(0)),
  ])
}

test('reads the five filters of a PNG row: none, sub, up, average and Paeth, each against the row before it', () => {
  // Arrange
  const file = pngOf(
    { width: 2, height: 5, bitDepth: 8, colourType: 2, interlace: 0 },
    [
      // None: the bytes are the pixels
      0, 10, 20, 30, 40, 50, 60,
      // Sub: each byte adds the pixel to its left
      1, 5, 5, 5, 1, 1, 1,
      // Up: each byte adds the pixel above
      2, 1, 2, 3, 4, 5, 6,
      // Average: each byte adds the floor of the mean of the pixel to its left and the one above
      3,
      2, 2, 2, 2, 2, 2,
      // Paeth: each byte adds the nearest of left, above and upper left to what they predict
      4,
      1, 1, 1, 1, 1, 1,
    ],
  )

  // Act
  const picture = decodePng(file)

  // Assert
  expect(picture.width).toBe(2)
  expect(picture.height).toBe(5)
  expect(picture.channels).toBe(3)
  expect([...picture.data]).toEqual([
    10, 20, 30, 40, 50, 60, 5, 5, 5, 6, 6, 6, 6, 7, 8, 10, 11, 12, 5, 5, 6, 9,
    10, 11, 6, 6, 7, 10, 11, 12,
  ])
})

test('reads a picture with an alpha channel as four bytes to a pixel', () => {
  // Arrange
  const file = pngOf(
    { width: 2, height: 1, bitDepth: 8, colourType: 6, interlace: 0 },
    [0, 255, 0, 0, 255, 0, 0, 255, 128],
  )

  // Act
  const picture = decodePng(file)

  // Assert
  expect(picture.channels).toBe(4)
  expect([...picture.data]).toEqual([255, 0, 0, 255, 0, 0, 255, 128])
})

test('reads the pixels of a recorded still: the page ground, a card, a blue bar and an anti-aliased letter of the gauge', () => {
  // Arrange
  const file = readFileSync(
    new URL('../variants/gauge/gauge--readouts.png', import.meta.url),
  )

  // Act
  const still = decodePng(file)
  const pixelAt = (column: number, row: number): number[] => {
    const start = (row * still.width + column) * still.channels
    return [...still.data.subarray(start, start + still.channels)]
  }

  // Assert
  expect([still.width, still.height]).toEqual([1024, 576])
  // The page's ground in two corners, and a card's ground
  expect(pixelAt(0, 0)).toEqual([10, 10, 10])
  expect(pixelAt(1023, 575)).toEqual([10, 10, 10])
  expect(pixelAt(162, 214)).toEqual([20, 20, 20])
  // The blue of a band of the dial, and the green of the word "Comfortable"
  expect(pixelAt(200, 300)).toEqual([124, 183, 255])
  expect(pixelAt(219, 288)).toEqual([95, 208, 138])
})

test('refuses bytes that are no PNG file', () => {
  // Arrange
  const notAPicture = new TextEncoder().encode('GIF89a and nothing else')

  // Act
  const read = (): unknown => decodePng(notAPicture)

  // Assert
  expect(read).toThrow('The bytes are not a PNG file.')
})

test('refuses a palette picture, a picture of 16 bits and an interlaced one, which the stills never are', () => {
  // Arrange
  const rows = [0, 0, 0, 0]
  const palette = pngOf(
    { width: 1, height: 1, bitDepth: 8, colourType: 3, interlace: 0 },
    rows,
  )
  const sixteenBits = pngOf(
    { width: 1, height: 1, bitDepth: 16, colourType: 2, interlace: 0 },
    rows,
  )
  const interlaced = pngOf(
    { width: 1, height: 1, bitDepth: 8, colourType: 2, interlace: 1 },
    rows,
  )

  // Act
  const reads = [palette, sixteenBits, interlaced].map(
    (file) => () => decodePng(file),
  )

  // Assert
  for (const read of reads) {
    expect(read).toThrow(
      'The PNG file is not an 8-bit RGB or RGBA picture without interlacing.',
    )
  }
})

test('refuses a row with a filter the specification does not name', () => {
  // Arrange
  const file = pngOf(
    { width: 1, height: 1, bitDepth: 8, colourType: 2, interlace: 0 },
    [9, 1, 2, 3],
  )

  // Act
  const read = (): unknown => decodePng(file)

  // Assert
  expect(read).toThrow('The PNG file has an unknown filter, 9.')
})
