import { brotliDecompressSync } from 'node:zlib'

/**
 * The tags a WOFF2 table directory names by index (W3C WOFF2 Recommendation, section 5.1). Index 63 means that the
 * tag follows in four bytes.
 */
const KNOWN_TABLE_TAGS = [
  'cmap',
  'head',
  'hhea',
  'hmtx',
  'maxp',
  'name',
  'OS/2',
  'post',
  'cvt ',
  'fpgm',
  'glyf',
  'loca',
  'prep',
  'CFF ',
  'VORG',
  'EBDT',
  'EBLC',
  'gasp',
  'hdmx',
  'kern',
  'LTSH',
  'PCLT',
  'VDMX',
  'vhea',
  'vmtx',
  'BASE',
  'GDEF',
  'GPOS',
  'GSUB',
  'EBSC',
  'JSTF',
  'MATH',
  'CBDT',
  'CBLC',
  'COLR',
  'CPAL',
  'SVG ',
  'sbix',
  'acnt',
  'avar',
  'bdat',
  'bloc',
  'bsln',
  'cvar',
  'fdsc',
  'feat',
  'fmtx',
  'fvar',
  'gvar',
  'hsty',
  'just',
  'lcar',
  'mort',
  'morx',
  'opbd',
  'prop',
  'trak',
  'Zapf',
  'Silf',
  'Glat',
  'Gloc',
  'Feat',
  'Sill',
] as const

/** The directory's table index that says the tag is written out after the flags. */
const ARBITRARY_TAG_INDEX = 63

/** The size of the header of a WOFF2 file, in bytes. */
const WOFF2_HEADER_SIZE = 48

/** The tables whose WOFF2 form is a transform of their bytes, not the bytes themselves (WOFF2, section 5.1). */
const TRANSFORMED_BY_DEFAULT = ['glyf', 'loca']

/** The value of a language system's required-feature index when it names none (OpenType, "LangSys table"). */
const NO_REQUIRED_FEATURE = 0xffff

/**
 * Reads a base-128 number of a WOFF2 table directory: seven bits per byte, the high bit set on every byte but the last.
 *
 * @param bytes - The file.
 * @param start - Where the number starts.
 * @returns The number and the offset after it.
 * @throws When the number is longer than five bytes, which the format does not allow.
 *
 * @example
 * ```ts
 * readBase128(new Uint8Array([0x81, 0x00]), 0) // => { value: 128, end: 2 }
 * ```
 */
function readBase128(
  bytes: Uint8Array,
  start: number,
): { value: number; end: number } {
  let value = 0
  // A number takes five bytes at most
  for (let offset = start; offset < start + 5; offset += 1) {
    const byte = bytes[offset] ?? 0
    value = value * 128 + (byte & 0x7f)
    // A byte without the high bit ends the number
    if ((byte & 0x80) === 0) {
      return { value, end: offset + 1 }
    }
  }
  throw new Error(`the base-128 number at ${start} is longer than 5 bytes`)
}

/**
 * Unpacks a WOFF2 file into its tables: the header, the table directory and the one Brotli stream that holds every
 * table, which `node:zlib` decompresses, so the project needs no font package to read a font.
 *
 * The font tests call it for the files of `fonts/albert-sans/` and the Fontsource originals they were made from.
 *
 * @param file - The bytes of a `.woff2` file.
 * @returns The font's tables by tag, as bytes; `glyf` and `loca` are left out, which WOFF2 holds transformed.
 * @throws When the file is not WOFF2.
 *
 * @example
 * ```ts
 * const font = readWoff2(readFileSync('fonts/albert-sans/albert-sans-latin-400-normal.woff2'))
 * font.has('GSUB') // => true
 * ```
 */
export function readWoff2(file: Uint8Array): ReadonlyMap<string, DataView> {
  const header = new DataView(file.buffer, file.byteOffset, file.byteLength)
  // Every WOFF2 file opens with its signature
  if (header.getUint32(0) !== 0x774f4632) {
    throw new Error('the file does not start with the WOFF2 signature (wOF2)')
  }
  const tableCount = header.getUint16(12)
  const compressedSize = header.getUint32(20)

  const entries: { tag: string; size: number; isTransformed: boolean }[] = []
  let offset = WOFF2_HEADER_SIZE
  // The directory: one entry for each table, with the size its bytes take in the decompressed stream
  for (let index = 0; index < tableCount; index += 1) {
    const flags = file[offset] ?? 0
    offset += 1
    const tagIndex = flags & 0x3f
    const transformVersion = flags >> 6
    const tag =
      tagIndex === ARBITRARY_TAG_INDEX
        ? new TextDecoder().decode(file.subarray(offset, offset + 4))
        : (KNOWN_TABLE_TAGS[tagIndex] ?? '')
    // A written-out tag takes four bytes of the entry
    if (tagIndex === ARBITRARY_TAG_INDEX) {
      offset += 4
    }
    const original = readBase128(file, offset)
    offset = original.end
    // For glyf and loca version 0 is the transform; for every other table version 0 is none
    const isTransformed = TRANSFORMED_BY_DEFAULT.includes(tag)
      ? transformVersion === 0
      : transformVersion !== 0
    let size = original.value
    // A transformed table gives the size of its transform, which is what the stream holds
    if (isTransformed) {
      const transformed = readBase128(file, offset)
      offset = transformed.end
      size = transformed.value
    }
    entries.push({ tag, size, isTransformed })
  }

  // The stream follows the directory, and holds the tables one after the other, in the directory's order
  const stream = brotliDecompressSync(
    file.subarray(offset, offset + compressedSize),
  )
  const tables = new Map<string, DataView>()
  let streamOffset = 0
  // Each table takes its entry's size of the stream, and only the untransformed ones are kept
  for (const { tag, size, isTransformed } of entries) {
    // A transformed table is not the font's own bytes, so it is not offered
    if (!isTransformed) {
      tables.set(
        tag,
        new DataView(stream.buffer, stream.byteOffset + streamOffset, size),
      )
    }
    streamOffset += size
  }
  return tables
}

/**
 * Gives a table of the font.
 *
 * @param font - The font's tables, as {@link readWoff2} gives them.
 * @param tag - The table's tag.
 * @returns The table's bytes.
 * @throws When the font has no such table.
 */
function tableOf(font: ReadonlyMap<string, DataView>, tag: string): DataView {
  const table = font.get(tag)
  // A test that asks for a table the font lacks has nothing to read
  if (table === undefined) {
    throw new Error(`the font has no ${tag} table`)
  }
  return table
}

/**
 * Reads the four letters of a tag.
 *
 * @param table - The table that holds it.
 * @param offset - Where the tag starts.
 * @returns The tag, such as `latn` or `tnum`.
 */
function tagAt(table: DataView, offset: number): string {
  return String.fromCharCode(
    ...[0, 1, 2, 3].map((position) => table.getUint8(offset + position)),
  )
}

/**
 * Lists the glyphs a Coverage table names, in the order of their coverage index (OpenType, "Coverage Table").
 *
 * @param table - The table that holds it (GSUB).
 * @param offset - Where the Coverage table starts.
 * @returns The glyph IDs.
 * @throws When the coverage format is none of the two the specification defines.
 *
 * @example
 * ```ts
 * // Format 1: a list of two glyphs, 7 and 9
 * coverageGlyphs(new DataView(new Uint8Array([0, 1, 0, 2, 0, 7, 0, 9]).buffer), 0) // => [7, 9]
 * ```
 */
export function coverageGlyphs(table: DataView, offset: number): number[] {
  const format = table.getUint16(offset)
  const count = table.getUint16(offset + 2)
  // Format 1 lists the glyphs one by one
  if (format === 1) {
    return Array.from({ length: count }, (_, index) =>
      table.getUint16(offset + 4 + 2 * index),
    )
  }
  // Format 2 lists runs of glyphs, a start and an end each
  if (format === 2) {
    return Array.from({ length: count }, (_, index) => {
      const start = table.getUint16(offset + 4 + 6 * index)
      const end = table.getUint16(offset + 6 + 6 * index)
      return Array.from({ length: end - start + 1 }, (__, step) => start + step)
    }).flat()
  }
  throw new Error(`coverage format ${format} is not defined`)
}

/**
 * Reads a single substitution (GSUB lookup type 1, OpenType "Single Substitution Subtable").
 *
 * @param table - The table that holds it (GSUB).
 * @param offset - Where the subtable starts.
 * @returns Each glyph the subtable replaces, and the glyph it puts in its place.
 * @throws When the subtable format is none of the two the specification defines.
 *
 * @example
 * ```ts
 * // Format 1: glyphs 7 and 9 move by +100; its coverage (format 1, glyphs 7 and 9) stands 6 bytes in
 * const bytes = [0, 1, 0, 6, 0, 100, 0, 1, 0, 2, 0, 7, 0, 9]
 * singleSubstitutions(new DataView(new Uint8Array(bytes).buffer), 0) // => Map { 7 => 107, 9 => 109 }
 * ```
 */
export function singleSubstitutions(
  table: DataView,
  offset: number,
): Map<number, number> {
  const format = table.getUint16(offset)
  const covered = coverageGlyphs(table, offset + table.getUint16(offset + 2))
  // Format 1 moves every covered glyph by one number
  if (format === 1) {
    const delta = table.getInt16(offset + 4)
    return new Map(covered.map((glyph) => [glyph, (glyph + delta) & 0xffff]))
  }
  // Format 2 names the glyph for each covered glyph, in the order of coverage
  if (format === 2) {
    return new Map(
      covered.map((glyph, index) => [
        glyph,
        table.getUint16(offset + 6 + 2 * index),
      ]),
    )
  }
  throw new Error(`single substitution format ${format} is not defined`)
}

/**
 * Reads a list of tagged records of GSUB: the script list, a script's language systems or the feature list. Each is a
 * count followed by records of a tag and a 16-bit offset, which counts from the start of the table that holds the list
 * (the list itself, except for a script's language systems, which count from the Script table).
 *
 * @param gsub - The GSUB table.
 * @param countOffset - Where the count of the records stands.
 * @param tableStart - Where the offsets of the records count from.
 * @returns Each record's tag and the absolute offset of the table it names.
 */
function recordsOf(
  gsub: DataView,
  countOffset: number,
  tableStart: number,
): { tag: string; offset: number }[] {
  return Array.from({ length: gsub.getUint16(countOffset) }, (_, index) => ({
    tag: tagAt(gsub, countOffset + 2 + 6 * index),
    offset: tableStart + gsub.getUint16(countOffset + 2 + 6 * index + 4),
  }))
}

/**
 * Lists the features a language system of a script turns on, as a browser reads them for text of that script: the
 * script's default language system, or the one of a language that the font writes out, which does not inherit the
 * default one's features.
 *
 * @param font - The font's tables, as {@link readWoff2} gives them.
 * @param script - The script's tag, `latn` or `DFLT`.
 * @param language - The tag of a language system the script writes out, such as `ROM `; the default one when omitted.
 * @returns The feature tags, in the order of the feature list; none when the font has no such system.
 * @throws When the font has no GSUB table.
 *
 * @example
 * ```ts
 * featureTagsOfScript(font, 'latn') // => ['ccmp', 'frac', 'liga', 'tnum']
 * featureTagsOfScript(font, 'latn', 'CAT ') // => ['ccmp', 'frac', 'liga', 'locl', 'tnum']
 * ```
 */
export function featureTagsOfScript(
  font: ReadonlyMap<string, DataView>,
  script: string,
  language?: string,
): string[] {
  const gsub = tableOf(font, 'GSUB')
  const scriptListOffset = gsub.getUint16(4)
  const scriptRecord = recordsOf(gsub, scriptListOffset, scriptListOffset).find(
    ({ tag }) => tag === script,
  )
  // A script the font lacks turns nothing on
  if (scriptRecord === undefined) {
    return []
  }
  // The Script table opens with the offset of its default system (0 for none), then the count of the languages' systems
  const defaultOffset = gsub.getUint16(scriptRecord.offset)
  const languageSystem = recordsOf(
    gsub,
    scriptRecord.offset + 2,
    scriptRecord.offset,
  ).find(({ tag }) => tag === language)
  const defaultSystem =
    defaultOffset === 0 ? undefined : scriptRecord.offset + defaultOffset
  const system = language === undefined ? defaultSystem : languageSystem?.offset
  // A system the script lacks turns nothing on
  if (system === undefined) {
    return []
  }
  const required = gsub.getUint16(system + 2)
  const indices = Array.from(
    { length: gsub.getUint16(system + 4) },
    (_, index) => gsub.getUint16(system + 6 + 2 * index),
  )
  const featureListOffset = gsub.getUint16(6)
  const features = recordsOf(gsub, featureListOffset, featureListOffset)
  return [...(required === NO_REQUIRED_FEATURE ? [] : [required]), ...indices]
    .toSorted((first, second) => first - second)
    .map((index) => features[index]?.tag ?? '')
}

/**
 * Reads the single substitutions of one lookup of GSUB.
 *
 * @param gsub - The GSUB table.
 * @param lookupIndex - The lookup's index in the lookup list.
 * @returns Each glyph the lookup replaces, and the glyph it puts in its place.
 * @throws When the lookup is no single substitution.
 */
function lookupSubstitutions(
  gsub: DataView,
  lookupIndex: number,
): Map<number, number> {
  const lookupListOffset = gsub.getUint16(8)
  const lookupOffset =
    lookupListOffset + gsub.getUint16(lookupListOffset + 2 + 2 * lookupIndex)
  const lookupType = gsub.getUint16(lookupOffset)
  // Only a single substitution swaps one glyph for one glyph
  if (lookupType !== 1) {
    throw new Error(
      `lookup ${lookupIndex} is of type ${lookupType}, not a single substitution`,
    )
  }
  const subtableCount = gsub.getUint16(lookupOffset + 4)
  return new Map(
    Array.from({ length: subtableCount }, (_, subtable) =>
      singleSubstitutions(
        gsub,
        lookupOffset + gsub.getUint16(lookupOffset + 6 + 2 * subtable),
      ),
    ).flatMap((substitutions) => [...substitutions]),
  )
}

/**
 * Gives the glyphs a feature swaps one for another, through every single substitution of every feature record that
 * carries its tag.
 *
 * @param font - The font's tables, as {@link readWoff2} gives them.
 * @param feature - The feature's tag, such as `tnum`.
 * @returns Each glyph the feature replaces, and the glyph it puts in its place; empty when the font lacks the feature.
 * @throws When the feature has a lookup that is no single substitution.
 *
 * @example
 * ```ts
 * substitutionsOfFeature(font, 'tnum').get(glyphOfCharacter(font, '1')) // => the glyph of the tabular 1
 * ```
 */
export function substitutionsOfFeature(
  font: ReadonlyMap<string, DataView>,
  feature: string,
): Map<number, number> {
  const gsub = tableOf(font, 'GSUB')
  const featureListOffset = gsub.getUint16(6)
  const lookupIndices = recordsOf(gsub, featureListOffset, featureListOffset)
    .filter(({ tag }) => tag === feature)
    .flatMap(({ offset }) =>
      // A Feature table opens with its parameters' offset, then the count of its lookups and their indices
      Array.from({ length: gsub.getUint16(offset + 2) }, (_, position) =>
        gsub.getUint16(offset + 4 + 2 * position),
      ),
    )
  return new Map(
    lookupIndices.flatMap((lookupIndex) => [
      ...lookupSubstitutions(gsub, lookupIndex),
    ]),
  )
}

/**
 * Finds the glyph the font draws for a character, in its Unicode character map (platform 3, encoding 1, format 4).
 *
 * @param font - The font's tables, as {@link readWoff2} gives them.
 * @param character - One character of the Basic Multilingual Plane.
 * @returns The glyph ID; 0 (the missing glyph) when the font has none for it.
 * @throws When the font has no such character map.
 *
 * @example
 * ```ts
 * glyphOfCharacter(font, '1') // => 125
 * ```
 */
export function glyphOfCharacter(
  font: ReadonlyMap<string, DataView>,
  character: string,
): number {
  const cmap = tableOf(font, 'cmap')
  const codePoint = character.codePointAt(0) ?? 0
  const recordCount = cmap.getUint16(2)
  const subtableOffset = Array.from({ length: recordCount }, (_, index) => ({
    platform: cmap.getUint16(4 + 8 * index),
    encoding: cmap.getUint16(4 + 8 * index + 2),
    offset: cmap.getUint32(4 + 8 * index + 4),
  })).find(({ platform, encoding }) => platform === 3 && encoding === 1)?.offset
  // Without that character map the font cannot say which glyph a character has
  if (subtableOffset === undefined || cmap.getUint16(subtableOffset) !== 4) {
    throw new Error('the font has no Unicode character map of format 4')
  }
  const segmentCount = cmap.getUint16(subtableOffset + 6) / 2
  const endCodes = subtableOffset + 14
  const startCodes = endCodes + 2 * segmentCount + 2
  const deltas = startCodes + 2 * segmentCount
  const rangeOffsets = deltas + 2 * segmentCount
  // The first segment whose last character is not below the character is the only one that can hold it
  const segment = Array.from(
    { length: segmentCount },
    (_, index) => index,
  ).find((index) => cmap.getUint16(endCodes + 2 * index) >= codePoint)
  // A character past the last segment has no glyph
  if (
    segment === undefined ||
    cmap.getUint16(startCodes + 2 * segment) > codePoint
  ) {
    return 0
  }
  const rangeOffset = cmap.getUint16(rangeOffsets + 2 * segment)
  const delta = cmap.getUint16(deltas + 2 * segment)
  // A range offset of 0 means the glyph is the character plus the delta
  if (rangeOffset === 0) {
    return (codePoint + delta) & 0xffff
  }
  const glyph = cmap.getUint16(
    rangeOffsets +
      2 * segment +
      rangeOffset +
      2 * (codePoint - cmap.getUint16(startCodes + 2 * segment)),
  )
  // A glyph of 0 in the array stays the missing glyph, whatever the delta
  return glyph === 0 ? 0 : (glyph + delta) & 0xffff
}

/**
 * Gives the advance width of a glyph, in font units (the `hmtx` table).
 *
 * @param font - The font's tables, as {@link readWoff2} gives them.
 * @param glyph - The glyph ID.
 * @returns The advance width. A glyph past the last full metric record has the advance of that record, which is how
 * `hmtx` stores a run of glyphs of one width.
 * @throws When the font has no `hhea` or `hmtx` table.
 *
 * @example
 * ```ts
 * advanceWidthOfGlyph(font, glyphOfCharacter(font, '0')) // => 629
 * ```
 */
export function advanceWidthOfGlyph(
  font: ReadonlyMap<string, DataView>,
  glyph: number,
): number {
  const metricCount = tableOf(font, 'hhea').getUint16(34)
  // Glyphs past the last metric record share its advance
  return tableOf(font, 'hmtx').getUint16(4 * Math.min(glyph, metricCount - 1))
}
