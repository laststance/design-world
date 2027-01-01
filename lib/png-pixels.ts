import { crc32, deflateSync, inflateSync } from 'node:zlib'

/** The eight bytes every PNG file starts with. */
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

/**
 * The PNG colour types read here, eight bits each, and the bytes a pixel takes in the stored rows: three channels (RGB)
 * or four (RGBA), as the site's stills are written, or one index into the palette, as Blume's social cards are.
 */
const STORED_BYTES_OF_COLOUR_TYPE: Readonly<Record<number, 1 | 3 | 4>> = {
  2: 3,
  3: 1,
  6: 4,
}

/** The colour type of a palette picture, whose pixels are indexes into its `PLTE` chunk. */
const PALETTE_COLOUR_TYPE = 3

/** The colour type each number of channels is written with: RGB (2) or RGBA (6). */
const COLOUR_TYPE_OF_CHANNELS: Readonly<Record<3 | 4, number>> = {
  3: 2,
  4: 6,
}

/** The bytes a chunk takes besides its data: a four-byte length, a four-letter type and a four-byte checksum. */
const CHUNK_FRAME_BYTES = 12

/** A picture's pixels, row by row, each pixel as its channels one after the other. */
export interface PngPixels {
  /** The picture's width, in pixels. */
  readonly width: number
  /** The picture's height, in pixels. */
  readonly height: number
  /** How many bytes a pixel takes: 3 for red, green, blue; 4 with an alpha channel after them. */
  readonly channels: 3 | 4
  /** The bytes of every pixel, `width * height * channels` of them. */
  readonly data: Uint8Array
}

/**
 * Reads a big-endian 32-bit number out of a byte array.
 *
 * @param bytes - The bytes.
 * @param offset - Where the number starts.
 * @returns The number.
 */
function readUint32(bytes: Uint8Array, offset: number): number {
  return new DataView(bytes.buffer, bytes.byteOffset).getUint32(offset)
}

/**
 * Picks the Paeth predictor of a pixel: whichever of the pixel to the left, above and above-left lies nearest to
 * `left + above - upperLeft` (PNG specification, 9.4).
 *
 * @param left - The byte of the same channel in the pixel to the left.
 * @param above - The byte of the same channel in the pixel above.
 * @param upperLeft - The byte of the same channel in the pixel above and to the left.
 * @returns The predicted byte.
 */
function paeth(left: number, above: number, upperLeft: number): number {
  const estimate = left + above - upperLeft
  const distanceLeft = Math.abs(estimate - left)
  const distanceAbove = Math.abs(estimate - above)
  const distanceUpperLeft = Math.abs(estimate - upperLeft)
  // The nearest wins, and a tie goes to the left, then to the one above
  if (distanceLeft <= distanceAbove && distanceLeft <= distanceUpperLeft) {
    return left
  }
  return distanceAbove <= distanceUpperLeft ? above : upperLeft
}

/** What a PNG file's header says of its picture. */
interface PngHeader {
  readonly width: number
  readonly height: number
  /** How many bytes a pixel takes in the stored rows: 1 for an index into the palette, else its channels. */
  readonly storedBytes: 1 | 3 | 4
  /** Whether the pixels are indexes into the palette, which the `PLTE` chunk holds. */
  readonly isPalette: boolean
}

/**
 * Reads what a PNG file's header chunk (`IHDR`) says of its picture.
 *
 * {@link readChunks} calls it with the data of the file's header.
 *
 * @param data - The header's 13 bytes: the width, the height, the bit depth, the colour type, the compression, the filter
 *   method and the interlace method.
 * @returns The picture's size, the bytes a stored pixel takes and whether the pixels are indexes into a palette.
 * @throws When the picture is in a form this does not read (another bit depth or colour type, interlaced).
 */
function headerOf(data: Uint8Array): PngHeader {
  const storedBytes = STORED_BYTES_OF_COLOUR_TYPE[data[9] ?? -1]
  // Only eight-bit RGB, RGBA and palette pictures, with no interlacing, are read
  if (data[8] !== 8 || storedBytes === undefined || data[12] !== 0) {
    throw new Error(
      'The PNG file is not an 8-bit RGB, RGBA or palette picture without interlacing.',
    )
  }
  return {
    width: readUint32(data, 0),
    height: readUint32(data, 4),
    storedBytes,
    isPalette: data[9] === PALETTE_COLOUR_TYPE,
  }
}

/**
 * Reads a PNG file's header, its palette and its compressed rows, chunk by chunk: each chunk is a length, a four-letter
 * type, its data and a checksum (which is not checked: a test needs the pixels, and a damaged file fails to inflate).
 *
 * {@link decodePng} calls it.
 *
 * @param file - The bytes of the PNG file.
 * @returns The header, the palette (`PLTE`) where the file has one, and the data of every `IDAT` chunk in the order they
 *   come.
 * @throws When the bytes are no PNG file, have no header, have transparency in a palette, or are a picture in a form
 *   this does not read.
 */
function readChunks(file: Uint8Array): {
  header: PngHeader
  compressed: Uint8Array[]
  palette: Uint8Array | undefined
} {
  // A file that starts otherwise is something else
  if (!PNG_SIGNATURE.every((byte, index) => file[index] === byte)) {
    throw new Error('The bytes are not a PNG file.')
  }
  const chunksByType = new Map<string, Uint8Array[]>()
  // The chunks follow the signature, one after the other; the rows' bytes come in as many data chunks as the writer chose
  for (let offset = PNG_SIGNATURE.length; offset < file.length;) {
    const length = readUint32(file, offset)
    const type = String.fromCodePoint(...file.subarray(offset + 4, offset + 8))
    const data = file.subarray(offset + 8, offset + 8 + length)
    chunksByType.set(type, [...(chunksByType.get(type) ?? []), data])
    offset += CHUNK_FRAME_BYTES + length
  }
  const [headerData] = chunksByType.get('IHDR') ?? []
  // A file with no header has no size to read the rows by
  if (headerData === undefined) {
    throw new Error('The PNG file has no header.')
  }
  const header = headerOf(headerData)
  // A palette with transparency would need a fourth channel, which no picture read here has
  if (header.isPalette && chunksByType.has('tRNS')) {
    throw new Error('The PNG file has transparency in its palette.')
  }
  return {
    header,
    compressed: chunksByType.get('IDAT') ?? [],
    palette: chunksByType.get('PLTE')?.[0],
  }
}

/** What a row's filter is undone with. */
interface FilteredRow {
  /** The row's bytes as they were stored, which the filter is undone in. */
  readonly row: Uint8Array
  /** The bytes of the row above, already read; zeros above the first row. */
  readonly above: Uint8Array
  /** How many bytes a pixel takes: the pixel to the left of a byte stands that many bytes before it. */
  readonly channels: number
}

/**
 * Leaves a row of the None filter (0) as it was stored (PNG specification, 9.2).
 *
 * {@link unfilter} calls it through {@link UNDO_FILTER}.
 */
function undoNone(): void {
  // The stored bytes are the pixels
}

/**
 * Undoes the Sub filter (1) of a row: each byte is stored as its difference from the same channel of the pixel to its
 * left (PNG specification, 9.2).
 *
 * {@link unfilter} calls it through {@link UNDO_FILTER}.
 *
 * @param filtered - The row, the row above it and the bytes of a pixel.
 */
function undoSub({ row, channels }: FilteredRow): void {
  // The first pixel has nothing to its left and stays as stored
  for (let index = channels; index < row.length; index += 1) {
    row[index] = ((row[index] ?? 0) + (row[index - channels] ?? 0)) & 0xff
  }
}

/**
 * Undoes the Up filter (2) of a row: each byte is stored as its difference from the same byte of the row above (PNG
 * specification, 9.2).
 *
 * {@link unfilter} calls it through {@link UNDO_FILTER}.
 *
 * @param filtered - The row, the row above it and the bytes of a pixel.
 */
function undoUp({ row, above }: FilteredRow): void {
  // Each byte of the row
  for (let index = 0; index < row.length; index += 1) {
    row[index] = ((row[index] ?? 0) + (above[index] ?? 0)) & 0xff
  }
}

/**
 * Undoes the Average filter (3) of a row: each byte is stored as its difference from the mean, rounded down, of the
 * byte to its left and the byte above it (PNG specification, 9.2).
 *
 * {@link unfilter} calls it through {@link UNDO_FILTER}.
 *
 * @param filtered - The row, the row above it and the bytes of a pixel.
 */
function undoAverage({ row, above, channels }: FilteredRow): void {
  // Each byte of the row; a place before the row's first pixel holds nothing and reads as 0
  for (let index = 0; index < row.length; index += 1) {
    const mean = Math.floor(
      ((row[index - channels] ?? 0) + (above[index] ?? 0)) / 2,
    )
    row[index] = ((row[index] ?? 0) + mean) & 0xff
  }
}

/**
 * Undoes the Paeth filter (4) of a row: each byte is stored as its difference from the {@link paeth} predictor of the
 * bytes to its left, above it and above and to its left (PNG specification, 9.2).
 *
 * {@link unfilter} calls it through {@link UNDO_FILTER}.
 *
 * @param filtered - The row, the row above it and the bytes of a pixel.
 */
function undoPaeth({ row, above, channels }: FilteredRow): void {
  // Each byte of the row; a place before the row's first pixel holds nothing and reads as 0
  for (let index = 0; index < row.length; index += 1) {
    const predicted = paeth(
      row[index - channels] ?? 0,
      above[index] ?? 0,
      above[index - channels] ?? 0,
    )
    row[index] = ((row[index] ?? 0) + predicted) & 0xff
  }
}

/**
 * How a row of each filter type is read, by the number its first byte names (PNG specification, 9.2). A row is undone by
 * one loop of its own filter, with nothing made for a byte: a still is a few million bytes, and the unit suite decodes
 * the cover of every area under coverage.
 */
const UNDO_FILTER: readonly ((filtered: FilteredRow) => void)[] = [
  undoNone,
  undoSub,
  undoUp,
  undoAverage,
  undoPaeth,
]

/**
 * Undoes the filters of the rows: each byte of a row is stored as its difference from a prediction made out of the
 * bytes before it, and the row's first byte names which prediction.
 *
 * {@link decodePng} calls it.
 *
 * @param rows - The inflated rows, each one filter byte and then the row's bytes.
 * @param header - The picture's size and the bytes of a stored pixel.
 * @returns The stored pixels, `width * height * storedBytes` bytes.
 * @throws When a row names a filter that does not exist.
 */
function unfilter(rows: Uint8Array, header: PngHeader): Uint8Array {
  const stride = header.width * header.storedBytes
  const pixels = new Uint8Array(header.height * stride)
  // Above the first row there is nothing: every byte predicted from it is predicted from 0
  let above: Uint8Array = new Uint8Array(stride)
  // Each row starts with the byte that names how it was filtered
  for (let line = 0; line < header.height; line += 1) {
    const source = line * (stride + 1)
    const filter = rows[source] ?? 0
    const undo = UNDO_FILTER[filter]
    // A filter the specification does not know makes the file unreadable
    if (undo === undefined) {
      throw new Error(`The PNG file has an unknown filter, ${String(filter)}.`)
    }
    const row = pixels.subarray(line * stride, (line + 1) * stride)
    // The stored bytes go in as they are, and the filter is undone where they stand
    row.set(rows.subarray(source + 1, source + 1 + stride))
    undo({ row, above, channels: header.storedBytes })
    above = row
  }
  return pixels
}

/**
 * Turns the indexes of a palette picture into the colours they name: three bytes for each pixel.
 *
 * {@link decodePng} calls it for a palette picture.
 *
 * @param indexes - One byte for each pixel, its place in the palette.
 * @param palette - The `PLTE` chunk: three bytes, red, green and blue, for each colour.
 * @returns The pixels, three bytes each.
 * @throws When a pixel names a colour the palette does not hold.
 */
function coloursOfIndexes(
  indexes: Uint8Array,
  palette: Uint8Array,
): Uint8Array {
  const pixels = new Uint8Array(indexes.length * 3)
  // Each pixel takes the three bytes its index names
  indexes.forEach((index, pixel) => {
    // An index past the palette's end names no colour
    if ((index + 1) * 3 > palette.length) {
      throw new Error(
        `The PNG file names colour ${String(index)} of a palette that has no such colour.`,
      )
    }
    pixels.set(palette.subarray(index * 3, index * 3 + 3), pixel * 3)
  })
  return pixels
}

/**
 * Reads the pixels of a PNG file: an 8-bit RGB, RGBA or palette picture with no interlacing. The recording of the
 * specimens' stills writes the first two (`pnpm specimens:record`), and Blume draws its social cards in the third. No
 * library is kept for it: a test needs the pixels of a few hundred stills and of a few cards, and nothing else of a
 * picture.
 *
 * `features/indexes/area-cover-crops.test.ts` and `features/indexes/cover-crop.test.ts` call it, to see whether the edges of an Atlas
 * tile's crop cross anything of its still; `blume-config.test.ts` and `scripts/patches/blume-patch.test.ts` to read a drawn
 * social card; {@link faviconFile} of `features/site-icon/site-icon.ts`, at build time, to read the mark it sets on its plate,
 * and `tests/site/agents-files.spec.ts` to read the built `/favicon.ico`.
 *
 * @param file - The bytes of the PNG file.
 * @returns The picture's size and pixels: a palette picture's pixels as the three channels of their colours.
 * @throws When the bytes are no PNG file, or are one in a form this does not read (another bit depth or colour type,
 *   interlaced, a palette with transparency or with no `PLTE` chunk).
 *
 * @example
 * ```ts
 * const still = decodePng(readFileSync('variants/gauge/gauge--readouts.png'))
 * still.width // => 1024
 * ```
 */
export function decodePng(file: Uint8Array): PngPixels {
  const { header, compressed, palette } = readChunks(file)
  const stored = unfilter(inflateSync(Buffer.concat(compressed)), header)
  const { width, height } = header
  // The stored bytes of an RGB or an RGBA picture are its pixels
  if (!header.isPalette) {
    return {
      width,
      height,
      channels: header.storedBytes === 4 ? 4 : 3,
      data: stored,
    }
  }
  // A palette picture's pixels are indexes, and without the palette they name nothing
  if (palette === undefined) {
    throw new Error('The PNG file is a palette picture with no palette.')
  }
  return {
    width,
    height,
    channels: 3,
    data: coloursOfIndexes(stored, palette),
  }
}

/**
 * Frames the data of one chunk of a PNG file: its length, its four-letter type, the data and the checksum (CRC-32) of
 * the type and the data.
 *
 * {@link encodePng} calls it for each chunk it writes.
 *
 * @param type - The chunk's four-letter type.
 * @param data - The chunk's data.
 * @returns The chunk's bytes.
 */
function chunkOf(type: string, data: Uint8Array): Uint8Array {
  const typeBytes = new TextEncoder().encode(type)
  const chunk = new Uint8Array(CHUNK_FRAME_BYTES + data.length)
  const view = new DataView(chunk.buffer)
  view.setUint32(0, data.length)
  chunk.set(typeBytes, 4)
  chunk.set(data, 8)
  view.setUint32(8 + data.length, crc32(chunk.subarray(4, 8 + data.length)))
  return chunk
}

/**
 * Writes pixels as a PNG file: an 8-bit RGB or RGBA picture with no interlacing, each row stored with the None filter.
 * The same pixels give the same bytes on every run.
 *
 * {@link faviconFile} of `features/site-icon/site-icon.ts` calls it at build time for the picture of `/favicon.ico`, which
 * the site makes from Blume's mark and keeps no file of.
 *
 * @param pixels - The picture's size, channels and pixels.
 * @returns The bytes of the PNG file.
 * @throws When the pixels are not `width * height * channels` bytes.
 *
 * @example
 * ```ts
 * decodePng(encodePng({ width: 1, height: 1, channels: 3, data: Uint8Array.of(255, 0, 0) })).data // => [255, 0, 0]
 * ```
 */
export function encodePng(pixels: PngPixels): Uint8Array {
  const { width, height, channels, data } = pixels
  const stride = width * channels
  // A short or a long run of bytes would shift every row after the first that it misreads
  if (data.length !== height * stride) {
    throw new Error(
      `The pixels are ${String(data.length)} bytes, not the ${String(height * stride)} of a ${String(width)} by ${String(height)} picture.`,
    )
  }
  const rows = new Uint8Array(height * (stride + 1))
  // Each row is its filter byte, 0 (None), and then its pixels as they are
  for (let line = 0; line < height; line += 1) {
    rows.set(
      data.subarray(line * stride, (line + 1) * stride),
      line * (stride + 1) + 1,
    )
  }
  const header = new Uint8Array(13)
  const headerView = new DataView(header.buffer)
  headerView.setUint32(0, width)
  headerView.setUint32(4, height)
  // Eight bits a channel, the colour type, then the compression, the filter method and the interlace method, all 0
  header.set([8, COLOUR_TYPE_OF_CHANNELS[channels], 0, 0, 0], 8)
  return Uint8Array.from(
    Buffer.concat([
      Uint8Array.from(PNG_SIGNATURE),
      chunkOf('IHDR', header),
      chunkOf('IDAT', deflateSync(rows)),
      chunkOf('IEND', new Uint8Array(0)),
    ]),
  )
}
