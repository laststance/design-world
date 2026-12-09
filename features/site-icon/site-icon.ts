/** The eight bytes every PNG file opens with. */
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

/** Where a PNG's width stands: after the signature, the length and the type of its first chunk, IHDR. */
const PNG_WIDTH_OFFSET = 16

/** Where a PNG's height stands, after its width. */
const PNG_HEIGHT_OFFSET = 20

/** The bytes of an ICO file before its picture: the header (6) and the one entry that names the picture (16). */
const ICO_HEAD_BYTES = 22

/** The widest picture an entry of an ICO file can name by its size: 256 is written as 0. */
const ICO_LARGEST_SIDE = 256

/** A link's address that holds the picture itself: `data:<type>;base64,<bytes>`. */
const BASE64_DATA_ADDRESS = /^data:(?<type>[^;,]+);base64,(?<bytes>.+)$/u

/**
 * Reads the picture of an icon link whose address holds the picture itself (a `data:` address), as Blume writes the
 * site's icon into every page's head.
 *
 * The favicon route (`favicon-endpoint.ts`) calls it at build time with the address of the head's first icon link.
 *
 * @param address - The link's address.
 * @returns The picture's bytes.
 * @throws When the address does not hold a PNG in base64: the icon would have to be served from another file.
 *
 * @example
 * ```ts
 * pngOfDataAddress('data:image/png;base64,iVBORw0KGgo=').length // => 8
 * ```
 */
export function pngOfDataAddress(address: string): Uint8Array {
  const match = BASE64_DATA_ADDRESS.exec(address)
  // Only a PNG written into the address can be packed into an ICO file here
  if (match?.groups?.type !== 'image/png' || match.groups.bytes === undefined) {
    throw new Error(
      `The site's icon is no PNG in a data address (${address.slice(0, 40)}…): serve its file at /favicon.ico instead.`,
    )
  }
  return Uint8Array.from(Buffer.from(match.groups.bytes, 'base64'))
}

/**
 * Packs a PNG into an ICO file of one picture, the file that browsers, crawlers and other tools ask for at
 * `/favicon.ico` when a page names no icon they read. An ICO entry may hold a PNG as it is (since Windows Vista), so
 * the picture keeps every byte.
 *
 * The favicon route (`favicon-endpoint.ts`) calls it at build time.
 *
 * @param png - The picture.
 * @returns The ICO file's bytes: its header, the entry that names the picture's size, then the picture.
 * @throws When the bytes are no PNG.
 *
 * @example
 * ```ts
 * icoOfPng(png).subarray(0, 6) // => the header of an icon file of one picture: 0, 0, 1, 0, 1, 0
 * ```
 */
export function icoOfPng(png: Uint8Array): Uint8Array<ArrayBuffer> {
  // A picture of another kind would need its own way into the file
  if (!PNG_SIGNATURE.every((byte, index) => png[index] === byte)) {
    throw new Error(
      'The icon is no PNG: its first bytes are not the signature of one.',
    )
  }
  const pictureView = new DataView(png.buffer, png.byteOffset, png.byteLength)
  const width = pictureView.getUint32(PNG_WIDTH_OFFSET)
  const height = pictureView.getUint32(PNG_HEIGHT_OFFSET)
  const file = new Uint8Array(ICO_HEAD_BYTES + png.length)
  const head = new DataView(file.buffer)
  // The header: reserved, the type (1, an icon) and the number of pictures
  head.setUint16(0, 0, true)
  head.setUint16(2, 1, true)
  head.setUint16(4, 1, true)
  // The entry: the picture's sides (256 written as 0), no palette, one plane, 32 bits a pixel, its length and its place
  head.setUint8(6, width >= ICO_LARGEST_SIDE ? 0 : width)
  head.setUint8(7, height >= ICO_LARGEST_SIDE ? 0 : height)
  head.setUint8(8, 0)
  head.setUint8(9, 0)
  head.setUint16(10, 1, true)
  head.setUint16(12, 32, true)
  head.setUint32(14, png.length, true)
  head.setUint32(18, ICO_HEAD_BYTES, true)
  file.set(png, ICO_HEAD_BYTES)
  return file
}
