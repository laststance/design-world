import type { Srgb } from '../../lib/colour-vision.ts'
import { decodePng, encodePng } from '../../lib/png-pixels.ts'
import type { PngPixels } from '../../lib/png-pixels.ts'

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

/**
 * The side of the picture at `/favicon.ico`, in pixels: the size Google asks of a favicon (a multiple of 48), which
 * holds Blume's 32px mark as it is, with 8px of the plate round it, so that no pixel of the mark is resampled.
 */
const PLATE_SIDE = 48

/**
 * The colour of the plate: black, the site's ground (`--bg` of `theme.css`, `#000`, which `site-icon.test.ts` holds it
 * to). The mark set on it is Blume's picture for a dark browser, white.
 */
const PLATE_COLOUR: Srgb = [0, 0, 0]

/** One pixel's colour and how much of what lies under it the colour covers: each channel from 0 to 255, the cover from 0 to 1. */
interface Paint {
  readonly colour: Srgb
  readonly cover: number
}

/**
 * Lays one paint over another, as a browser lays a picture's pixel over what lies under it (source over).
 *
 * {@link markOnPlate} calls it for each pixel, with the mark over the plate.
 *
 * @param top - The paint above.
 * @param under - The paint below.
 * @returns The paint the two make.
 */
function paintOver(top: Paint, under: Paint): Paint {
  const cover = top.cover + under.cover * (1 - top.cover)
  // Where neither covers anything the pixel is empty, and its colour is nothing
  if (cover === 0) {
    return { colour: [0, 0, 0], cover: 0 }
  }
  const mix = (channel: 0 | 1 | 2): number =>
    (top.colour[channel] * top.cover +
      under.colour[channel] * under.cover * (1 - top.cover)) /
    cover
  return { colour: [mix(0), mix(1), mix(2)], cover }
}

/**
 * Reads one pixel of a mark as a paint, or nothing where the place lies outside the mark's square.
 *
 * {@link markOnPlate} calls it for each pixel of the plate.
 *
 * @param mark - The mark, four channels (RGBA).
 * @param column - The pixel's column in the mark; outside it when below 0 or past its width.
 * @param row - The pixel's row in the mark; outside it when below 0 or past its height.
 * @returns The pixel's colour and cover.
 */
function markPaintAt(mark: PngPixels, column: number, row: number): Paint {
  // Outside the mark's square nothing of the mark paints the pixel
  if (column < 0 || column >= mark.width || row < 0 || row >= mark.height) {
    return { colour: [0, 0, 0], cover: 0 }
  }
  const at = (row * mark.width + column) * 4
  return {
    colour: [
      mark.data[at] ?? 0,
      mark.data[at + 1] ?? 0,
      mark.data[at + 2] ?? 0,
    ],
    cover: (mark.data[at + 3] ?? 0) / 255,
  }
}

/**
 * Sets a mark in the middle of a round plate of one colour, so that a mark drawn for one ground reads on any: a white
 * mark on a black disc stands out on a light tab strip and on a dark one alike. The disc's edge is smoothed over one
 * pixel; the mark keeps every pixel it has.
 *
 * {@link faviconFile} calls it for the picture of `/favicon.ico`.
 *
 * @param mark - The mark, four channels (RGBA), no wider and no higher than the plate.
 * @param plateColour - The plate's colour.
 * @returns The picture, {@link PLATE_SIDE} pixels square, four channels.
 * @throws When the mark has no alpha channel or is larger than the plate.
 *
 * @example
 * ```ts
 * markOnPlate(blumesWhiteMark, PLATE_COLOUR).width // => 48
 * ```
 */
function markOnPlate(mark: PngPixels, plateColour: Srgb): PngPixels {
  // A mark with no alpha would cover the plate with its own ground, and a larger one would be cut
  if (
    mark.channels !== 4 ||
    mark.width > PLATE_SIDE ||
    mark.height > PLATE_SIDE
  ) {
    throw new Error(
      `The mark is no RGBA picture of ${String(PLATE_SIDE)} pixels or less a side.`,
    )
  }
  const left = Math.floor((PLATE_SIDE - mark.width) / 2)
  const top = Math.floor((PLATE_SIDE - mark.height) / 2)
  const radius = PLATE_SIDE / 2
  const data = new Uint8Array(PLATE_SIDE * PLATE_SIDE * 4)
  // Each pixel of the picture, row by row
  for (let row = 0; row < PLATE_SIDE; row += 1) {
    // Each pixel of the row
    for (let column = 0; column < PLATE_SIDE; column += 1) {
      // The disc covers a pixel by how far inside its edge the pixel's centre stands, up to one pixel
      const fromCentre = Math.hypot(column + 0.5 - radius, row + 0.5 - radius)
      const plate: Paint = {
        colour: plateColour,
        cover: Math.min(1, Math.max(0, radius - fromCentre + 0.5)),
      }
      const pixel = paintOver(
        markPaintAt(mark, column - left, row - top),
        plate,
      )
      data.set(
        [...pixel.colour, pixel.cover * 255].map((value) => Math.round(value)),
        (row * PLATE_SIDE + column) * 4,
      )
    }
  }
  return { width: PLATE_SIDE, height: PLATE_SIDE, channels: 4, data }
}

/**
 * Makes the file of `/favicon.ico` from the site's icon as Blume writes it into every page's head: its picture for a
 * dark browser (Blume's mark in white) set on a black plate ({@link markOnPlate}) and packed as an icon file of one
 * picture ({@link icoOfPng}). A browser, a crawler or a tool that asks for `/favicon.ico` reads no colour scheme, so the
 * head's pair (the black mark for a light browser, the white one for a dark one) cannot reach it: the black mark alone
 * all but vanished on a dark tab strip (the reviews' `pr564-dr-102`, `pr564-wd-105`, `pr564-mi-104`).
 *
 * The favicon route (`favicon-endpoint.ts`) calls it at build time with Blume's `favicon`.
 *
 * @param favicon - The site's icon as Blume resolves it: the head's links, each a data address.
 * @returns The ICO file.
 * @throws When the icon has no picture for a dark browser, or it is no PNG in a data address.
 *
 * @example
 * ```ts
 * faviconFile(blumeData.config.favicon).subarray(0, 6) // => 0, 0, 1, 0, 1, 0: an icon file of one picture
 * ```
 */
export function faviconFile(favicon: {
  readonly href: string
  readonly dark?: { readonly href: string }
}): Uint8Array<ArrayBuffer> {
  // Without Blume's white mark there is nothing to set on the black plate
  if (favicon.dark === undefined) {
    throw new Error(
      "The site's icon has no picture for a dark browser to set on the plate of /favicon.ico.",
    )
  }
  const mark = decodePng(pngOfDataAddress(favicon.dark.href))
  return icoOfPng(encodePng(markOnPlate(mark, PLATE_COLOUR)))
}
