/**
 * The sample records of the data grid: a made-up stockroom of plain parts, with no real product, brand or person. They
 * are written by a formula, not drawn at random, so that every load, every still and every test sees the same rows.
 */

/** The categories a record can have: the choice the Category editor offers. */
export const CATEGORIES = [
  'Hardware',
  'Fasteners',
  'Tools',
  'Paint',
  'Lighting',
  'Garden',
] as const

/** One category, by name. */
export type Category = (typeof CATEGORIES)[number]

/** One record of the stockroom. */
export interface GridRecord {
  /** The record's id, which is also its code. */
  readonly id: string
  readonly item: string
  /** The record's code: read-only, since a code never changes once it is given. */
  readonly sku: string
  readonly category: Category
  /** How many are on the shelf, a whole number from 0 to 999. */
  readonly quantity: number
  /** The price of one, from 0.01 to 999.99, in the sample's own currency. */
  readonly price: number
  readonly inStock: boolean
  /** Where it lies: a letter from A to F, a dash and two digits. */
  readonly shelf: string
  /** A short remark, or an empty string. */
  readonly note: string
}

/** How many records the sample holds: far more than a screen shows, so that the grid has to scroll and to window. */
const RECORD_COUNT = 240

/** The parts the sample names, four to a category in the order of {@link CATEGORIES}. */
const PARTS: readonly (readonly [Category, string])[] = [
  ['Hardware', 'hinge'],
  ['Hardware', 'latch'],
  ['Hardware', 'drawer pull'],
  ['Hardware', 'shelf bracket'],
  ['Fasteners', 'wood screw'],
  ['Fasteners', 'hex bolt'],
  ['Fasteners', 'washer'],
  ['Fasteners', 'rivet'],
  ['Tools', 'hand saw'],
  ['Tools', 'tape measure'],
  ['Tools', 'clamp'],
  ['Tools', 'mallet'],
  ['Paint', 'wall paint'],
  ['Paint', 'primer'],
  ['Paint', 'varnish'],
  ['Paint', 'paint brush'],
  ['Lighting', 'desk lamp'],
  ['Lighting', 'bulb socket'],
  ['Lighting', 'light shade'],
  ['Lighting', 'cable clip'],
  ['Garden', 'plant pot'],
  ['Garden', 'hose nozzle'],
  ['Garden', 'trowel'],
  ['Garden', 'watering can'],
]

/** The part `noUncheckedIndexedAccess` makes a lookup fall back to, which the arithmetic of {@link recordAt} never reaches. */
const FALLBACK_PART: readonly [Category, string] = ['Hardware', 'hinge']

/** The words in front of a part, so that the 24 parts become 240 different items. */
const KINDS: readonly string[] = [
  'Brass',
  'Steel',
  'Oak',
  'Matte',
  'Compact',
  'Heavy',
  'Slim',
  'Round',
  'Folding',
  'Small',
]

/** The remarks some records carry. */
const NOTES: readonly string[] = [
  'Reorder before spring',
  'Box is dented',
  'Counted twice',
  'Kept near the door',
  'Sample for the shop window',
]

/** The letters a shelf may start with. */
const SHELF_LETTERS = 'ABCDEF'

/**
 * Writes a whole number with at least two digits.
 *
 * @param value - A whole number.
 * @returns The number with a leading zero when it has one digit.
 *
 * @example
 * ```ts
 * twoDigits(7) // => '07'
 * ```
 */
function twoDigits(value: number): string {
  return String(value).padStart(2, '0')
}

/**
 * Makes one record from its position in the sample, by formulas that spread the values over their ranges.
 *
 * @param index - The record's 0-based position.
 * @returns The record.
 */
function recordAt(index: number): GridRecord {
  const [category, part] = PARTS[index % PARTS.length] ?? FALLBACK_PART
  const kind = KINDS[Math.floor(index / PARTS.length) % KINDS.length] ?? ''
  const sku = `PT-${String(index + 1).padStart(4, '0')}`
  const shelfLetter = SHELF_LETTERS[index % SHELF_LETTERS.length] ?? 'A'
  return {
    id: sku,
    item: `${kind} ${part}`,
    sku,
    category,
    // Every eleventh part is sold out, so that the column holds zeros
    quantity: index % 11 === 6 ? 0 : (index * 53 + 17) % 480,
    price: (150 + ((index * 977) % 9000)) / 100,
    inStock: index % 9 !== 4,
    shelf: `${shelfLetter}-${twoDigits(((index * 7) % 40) + 1)}`,
    note:
      index % 5 === 2
        ? (NOTES[Math.floor(index / 5) % NOTES.length] ?? '')
        : '',
  }
}

/**
 * Makes the sample records.
 *
 * The specimen calls it once, when its state is made, and the tests call it for rows they can count.
 *
 * @param count - How many records to make.
 * @returns The records, each with an id of its own.
 *
 * @example
 * ```ts
 * makeRecords(2).map((record) => record.item) // => ['Brass hinge', 'Brass latch']
 * ```
 */
export function makeRecords(count: number = RECORD_COUNT): GridRecord[] {
  return Array.from({ length: count }, (_unused, index) => recordAt(index))
}
