import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { contrastRatio } from '../../lib/colour-vision.ts'
import type { Srgb } from '../../lib/colour-vision.ts'
import { readCustomProperty } from '../../lib/custom-property.ts'
import { decodePng } from '../../lib/png-pixels.ts'
import type { PngPixels } from '../../lib/png-pixels.ts'

import { faviconFile, icoOfPng, pngOfDataAddress } from './site-icon.ts'

/** Blume's mark, the picture every page's head names as the site's icon in a light browser (its `favicon`). */
const BLUME_LIGHT_ICON = new URL(
  '../../node_modules/blume/src/assets/icon.png',
  import.meta.url,
)

/** Blume's mark in white, the picture every page's head names as the site's icon in a dark browser (`favicon.dark`). */
const BLUME_DARK_ICON = new URL(
  '../../node_modules/blume/src/assets/icon-dark.png',
  import.meta.url,
)

/**
 * Writes a picture file into a link's data address, as Blume writes the site's icon into every page's head.
 *
 * @param file - The picture's file.
 * @returns The data address.
 */
function dataAddressOf(file: URL): string {
  return `data:image/png;base64,${readFileSync(file).toString('base64')}`
}

/**
 * Reads one pixel of an RGBA picture as a browser shows it over a ground of one colour.
 *
 * @param picture - The picture, four channels.
 * @param column - The pixel's column.
 * @param row - The pixel's row.
 * @param ground - The colour under the picture.
 * @returns The colour seen.
 */
function seenOver(
  picture: PngPixels,
  column: number,
  row: number,
  ground: Srgb,
): Srgb {
  const at = (row * picture.width + column) * 4
  const cover = (picture.data[at + 3] ?? 0) / 255
  const channel = (index: 0 | 1 | 2): number =>
    (picture.data[at + index] ?? 0) * cover + ground[index] * (1 - cover)
  return [channel(0), channel(1), channel(2)]
}

// protects=/favicon.ico reads on a dark tab strip as on a light one (the reviews' pr564-dr-102, pr564-wd-105,
// pr564-mi-104: the black mark alone all but vanished on a dark one); fails_when=the picture is the head's black mark
// on nothing, or the mark is cut, moved or resampled; no_claim=how each browser scales the picture to its tab
test('the icon at /favicon.ico is one 48 by 48 picture: Blume’s white mark, every pixel of it, in the middle of a black disc whose corners show what lies under it', () => {
  // Arrange
  const favicon = {
    href: dataAddressOf(BLUME_LIGHT_ICON),
    dark: { href: dataAddressOf(BLUME_DARK_ICON) },
  }
  const mark = decodePng(readFileSync(BLUME_DARK_ICON))

  // Act
  const file = faviconFile(favicon)
  const head = new DataView(file.buffer)
  const picture = decodePng(file.subarray(22))
  const markPixelsOnPlate = Array.from({ length: 32 * 32 }, (_, index) => {
    const column = index % 32
    const row = Math.floor(index / 32)
    const at = index * 4
    return {
      expected: (mark.data[at + 3] ?? 0) === 255,
      seen: seenOver(picture, column + 8, row + 8, [255, 0, 0]).join(),
      mark: [mark.data[at], mark.data[at + 1], mark.data[at + 2]].join(),
    }
  }).filter((pixel) => pixel.expected)

  // Assert
  expect([head.getUint16(4, true), head.getUint8(6), head.getUint8(7)]).toEqual(
    [1, 48, 48],
  )
  expect([picture.width, picture.height, picture.channels]).toEqual([48, 48, 4])
  // Every pixel the mark covers whole stands on the plate as it is in the mark: nothing of it is moved or resampled
  expect(markPixelsOnPlate.length).toBeGreaterThan(300)
  expect(
    markPixelsOnPlate.filter((pixel) => pixel.seen !== pixel.mark),
  ).toEqual([])
  // The disc fills the margin round the mark, and a corner of the square is empty
  expect(seenOver(picture, 24, 3, [255, 0, 0])).toEqual([0, 0, 0])
  expect(seenOver(picture, 0, 0, [255, 0, 0])).toEqual([255, 0, 0])
})

// protects=the dots of /favicon.ico stand out on a light and on a dark tab strip (the reviews' pr564-dr-102,
// pr564-wd-105, pr564-mi-104); fails_when=the dots and what lies round them come within 4.5:1 of each other on either
// strip; no_claim=the head's own icons, which switch with the colour scheme
test('on a light and on a dark tab strip the middle dot of /favicon.ico stands out from the disc round it by 4.5:1 at least', () => {
  // Arrange
  const favicon = {
    href: dataAddressOf(BLUME_LIGHT_ICON),
    dark: { href: dataAddressOf(BLUME_DARK_ICON) },
  }
  const strips: Record<string, Srgb> = {
    light: [255, 255, 255],
    dark: [32, 33, 36],
  }

  // Act
  const picture = decodePng(faviconFile(favicon).subarray(22))
  const contrasts = Object.fromEntries(
    Object.entries(strips).map(([name, strip]) => [
      name,
      contrastRatio(
        seenOver(picture, 24, 24, strip),
        seenOver(picture, 24, 3, strip),
      ) >= 4.5,
    ]),
  )

  // Assert
  expect(contrasts).toEqual({ light: true, dark: true })
})

// protects=the plate of /favicon.ico is the site's ground; fails_when=theme.css changes its ground and the icon keeps the
// old one; no_claim=the colours of the head's own icons
test('the plate of /favicon.ico is the site’s ground, black', () => {
  // Arrange
  // The tests run from the project's root, where the theme stands
  const theme = readFileSync('theme.css', 'utf8')
  const favicon = {
    href: dataAddressOf(BLUME_LIGHT_ICON),
    dark: { href: dataAddressOf(BLUME_DARK_ICON) },
  }

  // Act
  const ground = readCustomProperty(theme, '--bg')
  const picture = decodePng(faviconFile(favicon).subarray(22))

  // Assert
  expect(ground).toBe('#000')
  expect(seenOver(picture, 24, 3, [255, 255, 255])).toEqual([0, 0, 0])
})

// protects=a later icon with no picture for a dark browser stops the build, where /favicon.ico would have nothing to set
// on its plate; fails_when=the route writes a file without the white mark; no_claim=how such an icon would be served
test('an icon with no picture for a dark browser stops the build with what is missing', () => {
  // Arrange
  const favicon = { href: dataAddressOf(BLUME_LIGHT_ICON) }

  // Act
  const make = (): Uint8Array => faviconFile(favicon)

  // Assert
  expect(make).toThrow('has no picture for a dark browser')
})

// protects=an icon file packs its one picture whole (#541); fails_when=the header or the entry names another number of
// pictures, another size or another place, or the picture loses a byte; no_claim=that the build writes the file, which
// `tests/site/agents-files.spec.ts` reads
test('an icon file of one 32 by 32 picture holds the PNG byte for byte, with its size and its place', () => {
  // Arrange
  const png = Uint8Array.from(readFileSync(BLUME_LIGHT_ICON))

  // Act
  const file = icoOfPng(png)
  const head = new DataView(file.buffer)

  // Assert
  expect([
    head.getUint16(0, true),
    head.getUint16(2, true),
    head.getUint16(4, true),
  ]).toEqual([0, 1, 1])
  expect([head.getUint8(6), head.getUint8(7)]).toEqual([32, 32])
  expect([head.getUint16(10, true), head.getUint16(12, true)]).toEqual([1, 32])
  expect(head.getUint32(14, true)).toBe(png.length)
  expect(head.getUint32(18, true)).toBe(22)
  expect(file.subarray(22)).toEqual(png)
})

// protects=the favicon route reads the picture Blume writes into the head's icon link; fails_when=the base64 of a data
// address is read wrong; no_claim=which icon Blume chooses
test('a PNG written into a link’s data address is read back byte for byte', () => {
  // Arrange
  const png = Uint8Array.from(readFileSync(BLUME_LIGHT_ICON))
  const address = `data:image/png;base64,${Buffer.from(png).toString('base64')}`

  // Act
  const read = pngOfDataAddress(address)

  // Assert
  expect(read).toEqual(png)
})

// protects=a later icon that is an SVG or a file of public/ is not served as a broken ICO; fails_when=the route packs
// whatever the address holds; no_claim=how such an icon would be served
test('an icon link that holds no PNG, or names a file, stops the build with what to do instead', () => {
  // Arrange
  const svgAddress = 'data:image/svg+xml;base64,PHN2Zy8+'
  const fileAddress = '/favicon.svg'

  // Act
  const readSvg = (): Uint8Array => pngOfDataAddress(svgAddress)
  const readFile = (): Uint8Array => pngOfDataAddress(fileAddress)

  // Assert
  expect(readSvg).toThrow('serve its file at /favicon.ico instead')
  expect(readFile).toThrow('serve its file at /favicon.ico instead')
})

// protects=only a PNG goes into the ICO as it is; fails_when=other bytes are packed as a picture; no_claim=the PNG's
// own soundness
test('bytes that are no PNG are not packed into an icon file', () => {
  // Arrange
  const notAPicture = Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8, 9])

  // Act
  const pack = (): Uint8Array => icoOfPng(notAPicture)

  // Assert
  expect(pack).toThrow('The icon is no PNG')
})
