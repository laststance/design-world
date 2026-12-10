import { balancedColumnCount } from '../../lib/balanced-rows.ts'
import { alsoCalled, shownEntries } from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'
import { countWords } from '../../lib/count-words.ts'
import { AREA_LABELS } from '../../lib/schemas.ts'

/** The A to Z index's title: its headline, the tab's words and the name of its link. */
export const A_TO_Z_TITLE = 'A to Z'

/** The A to Z index's description for a search engine and the page's own meta description. */
export const A_TO_Z_DESCRIPTION =
  'Every entry of the Atlas by name, with its other names and kinds listed as pointers to the entry they name.'

/** The words of the link that leads to the A to Z index from the Atlas index. */
export const BROWSE_ALL_ENTRIES = 'Browse all entries'

/** The words that name the group of names that begin with no letter. */
const SYMBOLS_NAME = 'Numbers and symbols'

/**
 * The number of columns the names of a group stand in beside one another from 55rem of the list's width (`a-to-z.css`);
 * below it they stand in one column, the lists one after another. A group is split into this many lists, one for each
 * column, so that a name that wraps makes its own row taller and no neighbour's.
 */
const COLUMN_COUNT = 3

/** One name of the A to Z index: an entry's own, or another name that points to the entry. */
interface NameRow {
  /** The name as the entry or its sources write it. */
  readonly name: string
  /** The address of the entry's page, which the row leads to. */
  readonly address: string
  /** Whether the name is the entry's own title, or another name that points to the entry. */
  readonly kind: 'entry' | 'pointer'
  /** For an entry, the name of its area; for a pointer, the title of the entry it points to. */
  readonly note: string
}

/** The names that begin with one letter, or with none. */
interface LetterGroup {
  /** The id of the group's heading, which the letters at the top link to. */
  readonly id: string
  /** The letter, or `#` for the names that begin with none. */
  readonly letter: string
  /** What the letter is called for assistive technology. */
  readonly name: string
  /** The group's names, in alphabetical order. */
  readonly rows: readonly NameRow[]
  /**
   * The group's names split in their order into the lists of its columns, at most {@link COLUMN_COUNT} and none empty,
   * so that read down the lists, one after another, the names are in order.
   */
  readonly columns: readonly (readonly NameRow[])[]
}

/** The most 44px letter pills that fit in a row at each breakpoint of `a-to-z.css`: base (320px), 24rem, 40rem, 48rem and 64rem. */
const LETTER_COLUMNS_AT = [5, 6, 11, 13, 18] as const

/** What the A to Z index shows. */
interface AToZView {
  /** The letters that have a name, in order. */
  readonly groups: readonly LetterGroup[]
  /** The one sentence under the title. */
  readonly lead: string
  /** Balanced column counts for the letter pills at each breakpoint (`--letters-N`), so no letter stands alone. */
  readonly letterColumnsStyle: string
}

/**
 * Gives the letter a name is filed under: its first letter without accents, in capitals, or `#` for a name that begins
 * with a digit or a sign (`12 columns`, `@media`).
 *
 * @param name - The name.
 * @returns A capital A to Z, or `#`.
 *
 * @example
 * ```ts
 * letterOf('side panel') // => 'S'
 * letterOf('@keyframes') // => '#'
 * ```
 */
export function letterOf(name: string): string {
  const first = name.normalize('NFD').charAt(0).toUpperCase()
  return /^[A-Z]$/u.test(first) ? first : '#'
}

/**
 * Compares two names for alphabetical order: letters before case, digits as numbers, and a name that is an entry's
 * own before another name that is spelled the same.
 *
 * @param first - The first row.
 * @param second - The second row.
 * @returns A negative number when `first` comes first, a positive one when `second` does, and 0 for the same.
 */
function compareRows(first: NameRow, second: NameRow): number {
  return (
    first.name.localeCompare(second.name, 'en', {
      sensitivity: 'base',
      numeric: true,
    }) ||
    first.kind.localeCompare(second.kind) ||
    first.note.localeCompare(second.note, 'en')
  )
}

/**
 * Lists every name of the catalog as a row: the title of each entry, and each other name and each kind of an entry as a
 * pointer to it ("Multiply", pointing to Blend mode). An other name that is only the entry's own title written another
 * way ({@link alsoCalled}) is no pointer, and the same name twice for one entry is listed once.
 *
 * @param catalog - The catalog.
 * @returns The rows, unordered.
 */
function nameRows(catalog: Catalog): NameRow[] {
  return shownEntries(catalog).flatMap((entry) => {
    const own = entry.title.trim().toLowerCase()
    const pointers = new Map<string, string>()
    // A pointer is kept once, under the first spelling, and never for the entry's own name
    for (const otherName of [...alsoCalled(entry), ...(entry.kinds ?? [])]) {
      const key = otherName.trim().toLowerCase()
      // The entry's own name in other letters points nowhere new, and a name seen already is kept as it was first written
      if (key !== own && !pointers.has(key)) {
        pointers.set(key, otherName)
      }
    }
    return [
      {
        name: entry.title,
        address: entry.address,
        kind: 'entry' as const,
        note: AREA_LABELS[entry.area],
      },
      ...[...pointers.values()].map((name) => ({
        name,
        address: entry.address,
        kind: 'pointer' as const,
        note: entry.title,
      })),
    ]
  })
}

/**
 * Splits a group's names in their order into the lists of its columns: as many as {@link COLUMN_COUNT}, as even as they
 * can be, the longer lists first (7 names stand 3, 2 and 2), and never an empty one (a group of 2 names has 2 lists). A
 * column read downward is in alphabetical order, and the next column goes on with the name after its last.
 *
 * {@link aToZView} calls it for each group.
 *
 * @param rows - The group's names, in order.
 * @returns The lists, the first column's first.
 *
 * @example
 * ```ts
 * columnsOf(sevenRows).map((column) => column.length) // => [3, 2, 2]
 * columnsOf(twoRows).map((column) => column.length) // => [1, 1]
 * ```
 */
function columnsOf(rows: readonly NameRow[]): NameRow[][] {
  const shortLength = Math.floor(rows.length / COLUMN_COUNT)
  // The names beyond an even split, one more for each of the first columns
  const longerCount = rows.length % COLUMN_COUNT
  const columns: NameRow[][] = []
  let start = 0
  // Each column takes its length from where the one before ended
  for (let column = 0; column < COLUMN_COUNT; column += 1) {
    const length = shortLength + (column < longerCount ? 1 : 0)
    // A group with fewer names than columns has no list for the columns it leaves empty
    if (length > 0) {
      columns.push(rows.slice(start, start + length))
    }
    start += length
  }
  return columns
}

/**
 * Works out the A to Z index from the catalog: every published entry by name, with its other names and kinds beside it as
 * pointers to the entry ("slide-over", pointing to Drawer), filed under their own letters, so that a reader who knows
 * a thing by another name finds the entry. Only the letters that have a name are listed.
 *
 * `AToZ.astro` calls it while the page builds.
 *
 * @param catalog - The catalog.
 * @returns The groups, in order of the letters with `#` first, and the sentence under the title.
 *
 * @example
 * ```ts
 * aToZView(catalog).groups[0]?.rows.map((row) => row.name) // => ['Accent color', 'Accessible name']
 * ```
 */
export function aToZView(catalog: Catalog): AToZView {
  const rows = nameRows(catalog).toSorted(compareRows)
  const byLetter = Map.groupBy(rows, (row) => letterOf(row.name))
  const groups = [...byLetter.entries()]
    .toSorted(([first], [second]) => first.localeCompare(second, 'en'))
    .map(([letter, groupRows]) => ({
      id: letter === '#' ? 'letter-symbols' : `letter-${letter.toLowerCase()}`,
      letter,
      name: letter === '#' ? SYMBOLS_NAME : letter,
      rows: groupRows,
      columns: columnsOf(groupRows),
    }))
  const entryCount = rows.filter((row) => row.kind === 'entry').length
  const pointerCount = rows.length - entryCount
  const letterColumnsStyle = LETTER_COLUMNS_AT.map(
    (most) =>
      `--letters-${String(most)}: ${String(balancedColumnCount(groups.length, most))}`,
  ).join('; ')
  return {
    groups,
    lead: `${countWords(entryCount, 'entry', 'entries')} by name, and ${countWords(pointerCount, 'other name', 'other names')} that point to them.`,
    letterColumnsStyle,
  }
}
