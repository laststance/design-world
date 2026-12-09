import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { icoOfPng, pngOfDataAddress } from './site-icon.ts'

/** Blume's mark, the picture every page's head names as the site's icon in a light browser (its `favicon`). */
const BLUME_LIGHT_ICON = new URL(
  '../../node_modules/blume/src/assets/icon.png',
  import.meta.url,
)

// protects=/favicon.ico holds the head's own icon, whole, as an icon file of one picture (#541); fails_when=the header or
// the entry names another number of pictures, another size or another place, or the picture loses a byte;
// no_claim=that the build writes the file, which `tests/site/agents-files.spec.ts` reads
test('the icon at /favicon.ico is an icon file of one 32 by 32 picture that holds the head’s PNG byte for byte', () => {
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
