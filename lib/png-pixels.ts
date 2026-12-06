import { inflateSync } from 'node:zlib'

/** The eight bytes every PNG file starts with. */
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

/** The PNG colour types the site's stills are written in: three channels (RGB) or four (RGBA), eight bits each. */
const CHANNELS_OF_COLOUR_TYPE: Readonly<Record<number, 3 | 4>> = {
  2: 3,
  6: 4,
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
  readonly channels: 3 | 4
}

/**
 * Reads a PNG file's header and its compressed rows, chunk by chunk: each chunk is a length, a four-letter type, its data
 * and a checksum (which is not checked: a test needs the pixels, and a damaged file fails to inflate).
 *
 * {@link decodePng} calls it.
 *
 * @param file - The bytes of the PNG file.
 * @returns The header, and the data of every `IDAT` chunk in the order they come.
 * @throws When the bytes are no PNG file, have no header, or are a picture in a form this does not read.
 */
function readChunks(file: Uint8Array): {
  header: PngHeader
  compressed: Uint8Array[]
} {
  // A file that starts otherwise is something else
  if (!PNG_SIGNATURE.every((byte, index) => file[index] === byte)) {
    throw new Error('The bytes are not a PNG file.')
  }
  let header: PngHeader | undefined
  const compressed: Uint8Array[] = []
  // The chunks follow the signature, one after the other
  for (let offset = PNG_SIGNATURE.length; offset < file.length;) {
    const length = readUint32(file, offset)
    const type = String.fromCodePoint(...file.subarray(offset + 4, offset + 8))
    const data = file.subarray(offset + 8, offset + 8 + length)
    // The header says how the rows are laid out
    if (type === 'IHDR') {
      const channels = CHANNELS_OF_COLOUR_TYPE[data[9] ?? -1]
      // Only eight-bit RGB and RGBA, with no interlacing, are read
      if (data[8] !== 8 || channels === undefined || data[12] !== 0) {
        throw new Error(
          'The PNG file is not an 8-bit RGB or RGBA picture without interlacing.',
        )
      }
      header = {
        width: readUint32(data, 0),
        height: readUint32(data, 4),
        channels,
      }
    }
    // The rows' bytes come in as many data chunks as the writer chose
    if (type === 'IDAT') {
      compressed.push(data)
    }
    offset += CHUNK_FRAME_BYTES + length
  }
  // A file with no header has no size to read the rows by
  if (header === undefined) {
    throw new Error('The PNG file has no header.')
  }
  return { header, compressed }
}

/**
 * Predicts a byte from the bytes around it, by the filter its row names (PNG specification, 9.2).
 *
 * @param filter - The row's filter type, 0 to 4.
 * @param left - The byte of the same channel in the pixel to the left.
 * @param above - The byte of the same channel in the pixel above.
 * @param upperLeft - The byte of the same channel in the pixel above and to the left.
 * @returns The prediction, which the stored byte is added to.
 * @throws When the filter is none of the five the specification names.
 */
function predictionOf(
  filter: number,
  left: number,
  above: number,
  upperLeft: number,
): number {
  const predictions: Readonly<Record<number, number>> = {
    0: 0,
    1: left,
    2: above,
    3: Math.floor((left + above) / 2),
    4: paeth(left, above, upperLeft),
  }
  const prediction = predictions[filter]
  // A filter the specification does not know makes the file unreadable
  if (prediction === undefined) {
    throw new Error(`The PNG file has an unknown filter, ${String(filter)}.`)
  }
  return prediction
}

/**
 * Reads the three pixels that a byte is predicted from: the one to its left, the one above it and the one above and to
 * its left, in the same channel. Outside the picture they are 0.
 *
 * {@link unfilter} calls it for every byte.
 *
 * @param pixels - The pixels read so far.
 * @param at - Where the byte stands in `pixels`.
 * @param place - The byte's row, and its place in its row.
 * @param header - The picture's size and channels.
 * @returns The byte to the left, the byte above and the byte above and to the left.
 */
function neighboursOf(
  pixels: Uint8Array,
  at: number,
  place: { row: number; index: number },
  header: PngHeader,
): [number, number, number] {
  const stride = header.width * header.channels
  const hasLeft = place.index >= header.channels
  const hasAbove = place.row > 0
  return [
    hasLeft ? (pixels[at - header.channels] ?? 0) : 0,
    hasAbove ? (pixels[at - stride] ?? 0) : 0,
    hasLeft && hasAbove ? (pixels[at - stride - header.channels] ?? 0) : 0,
  ]
}

/**
 * Undoes the filters of the rows: each byte of a row is stored as its difference from a prediction made out of the
 * bytes before it, and the row's first byte names which prediction.
 *
 * {@link decodePng} calls it.
 *
 * @param rows - The inflated rows, each one filter byte and then the row's bytes.
 * @param header - The picture's size and channels.
 * @returns The pixels, `width * height * channels` bytes.
 * @throws When a row names a filter that does not exist.
 */
function unfilter(rows: Uint8Array, header: PngHeader): Uint8Array {
  const stride = header.width * header.channels
  const pixels = new Uint8Array(header.height * stride)
  // Each row starts with the byte that names how it was filtered
  for (let row = 0; row < header.height; row += 1) {
    const filter = rows[row * (stride + 1)] ?? 0
    const source = row * (stride + 1) + 1
    // Each byte is added to the prediction from the pixels already read
    for (let index = 0; index < stride; index += 1) {
      const at = row * stride + index
      const [left, above, upperLeft] = neighboursOf(
        pixels,
        at,
        { row, index },
        header,
      )
      pixels[at] =
        ((rows[source + index] ?? 0) +
          predictionOf(filter, left, above, upperLeft)) &
        0xff
    }
  }
  return pixels
}

/**
 * Reads the pixels of a PNG file: an 8-bit RGB or RGBA picture with no interlacing, which is what the recording of
 * the specimens' stills writes (`pnpm specimens:record`). No library is kept for it: a test needs the pixels of a few
 * hundred stills and nothing else of a picture.
 *
 * `features/indexes/area-cover-crops.test.ts` and `features/indexes/cover-crop.test.ts` call it, to see whether the edges of an Atlas
 * tile's crop cross anything of its still.
 *
 * @param file - The bytes of the PNG file.
 * @returns The picture's size and pixels.
 * @throws When the bytes are no PNG file, or are one in a form this does not read (another bit depth or colour type,
 *   interlaced).
 *
 * @example
 * ```ts
 * const still = decodePng(readFileSync('variants/gauge/gauge--readouts.png'))
 * still.width // => 1024
 * ```
 */
export function decodePng(file: Uint8Array): PngPixels {
  const { header, compressed } = readChunks(file)
  const rows = inflateSync(Buffer.concat(compressed))
  return { ...header, data: unfilter(rows, header) }
}
