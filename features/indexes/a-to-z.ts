import { shownEntries } from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'
import { countWords } from '../../lib/count-words.ts'
import { AREA_LABELS } from '../../lib/schemas.ts'

/** The A to Z index's title: its headline, the tab's words and the name of its link. */
export const A_TO_Z_TITLE = 'A to Z'

/** The A to Z index's description for a search engine and the page's own meta description. */
export const A_TO_Z_DESCRIPTION =
  'Every entry of the Atlas by name, with its other names listed as pointers to the entry they name.'

/** The words of the link that leads to the A to Z index from the Atlas index. */
export const BROWSE_ALL_ENTRIES = 'Browse all entries'

/** The words that name the group of names that begin with no letter. */
const SYMBOLS_NAME = 'Numbers and symbols'

/**
 * The numbers of columns the names of a group stand in beside one another: two from 36rem of the list's width and three
 * from 55rem (`a-to-z.css`). Each has a custom property `--rows-<columns>` that holds the rows a group needs for it.
 */
const COLUMN_COUNTS = [2, 3] as const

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
  /** The `style` of the group's list: the rows the names fill down each column, for each number of columns. */
  readonly rowsStyle: string
}

/** What the A to Z index shows. */
interface AToZView {
  /** The letters that have a name, in order. */
  readonly groups: readonly LetterGroup[]
  /** The one sentence under the title. */
  readonly lead: string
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
 * Lists every name of the catalog as a row: the title of each entry, and each other name of an entry as a pointer to
 * it. An other name that is the entry's own title in other letters is no pointer, and the same name twice for one
 * entry is listed once.
 *
 * @param catalog - The catalog.
 * @returns The rows, unordered.
 */
function nameRows(catalog: Catalog): NameRow[] {
  return shownEntries(catalog).flatMap((entry) => {
    const own = entry.title.trim().toLowerCase()
    const pointers = new Map<string, string>()
    // A pointer is kept once, under the first spelling, and never for the entry's own name
    for (const otherName of entry.otherNames) {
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
 * Gives the rows a group fills down each column, for each number of columns the names can stand in, as the custom
 * properties the style sheet reads (`grid-template-rows: repeat(var(--rows-2), auto)`). The first column holds the
 * first names down to its last row, and the next column goes on from there, so that a column read downward is in
 * alphabetical order. The last column is the one that may stand short.
 *
 * {@link aToZView} calls it for each group.
 *
 * @param nameCount - The number of names in the group.
 * @returns A `style` value, `--rows-2: 4; --rows-3: 3` for seven names.
 *
 * @example
 * ```ts
 * rowsStyleOf(7) // => '--rows-2: 4; --rows-3: 3'
 * ```
 */
function rowsStyleOf(nameCount: number): string {
  return COLUMN_COUNTS.map(
    (columns) => `--rows-${columns}: ${Math.ceil(nameCount / columns)}`,
  ).join('; ')
}

/**
 * Works out the A to Z index from the catalog: every published entry by name, with its other names beside it as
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
      rowsStyle: rowsStyleOf(groupRows.length),
    }))
  const entryCount = rows.filter((row) => row.kind === 'entry').length
  const pointerCount = rows.length - entryCount
  return {
    groups,
    lead: `${countWords(entryCount, 'entry', 'entries')} by name, and ${countWords(pointerCount, 'other name', 'other names')} that point to them.`,
  }
}
