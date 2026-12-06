/**
 * The rules of the sort menu: the made-up files, the three keys and two directions the menu offers, how the list is
 * ordered by a key and a direction, what the button's label says, and what the page's status line says after a choice.
 * Pure TypeScript with no DOM, so that every rule is tested without a browser; the specimen's components only draw what
 * {@link sortReducer} and {@link sortedRows} have decided.
 */

/** The ids of the three keys a list can be sorted by. */
export type SortKeyId = 'name' | 'size' | 'edited'

/** The two directions. */
export type SortDirection = 'ascending' | 'descending'

/** One file of the made-up list. */
interface SampleRow {
  /** The row's id, unique in {@link ROWS}. */
  readonly id: string
  /** The file's name. */
  readonly name: string
  /** The file's size in kilobytes. */
  readonly sizeKb: number
  /** How many days ago the file was edited. */
  readonly editedDaysAgo: number
}

/** The ten files of the list. Nothing in them is a real file or a real person's. */
const ROWS: readonly SampleRow[] = [
  { id: 'garden-plan', name: 'Garden plan', sizeKb: 420, editedDaysAgo: 3 },
  { id: 'kiln-rota', name: 'Kiln rota', sizeKb: 18, editedDaysAgo: 9 },
  { id: 'seed-orders', name: 'Seed orders', sizeKb: 96, editedDaysAgo: 1 },
  { id: 'harvest-log', name: 'Harvest log', sizeKb: 2300, editedDaysAgo: 14 },
  { id: 'pond-sketch', name: 'Pond sketch', sizeKb: 5200, editedDaysAgo: 6 },
  { id: 'bee-notes', name: 'Bee notes', sizeKb: 44, editedDaysAgo: 21 },
  { id: 'tool-list', name: 'Tool list', sizeKb: 7, editedDaysAgo: 2 },
  { id: 'rain-chart', name: 'Rain chart', sizeKb: 880, editedDaysAgo: 30 },
  { id: 'shed-photos', name: 'Shed photos', sizeKb: 12400, editedDaysAgo: 11 },
  { id: 'market-prices', name: 'Market prices', sizeKb: 150, editedDaysAgo: 5 },
]

/** One key of the menu: its id and the words the menu and the button show. */
interface SortKeyChoice {
  /** The key's id. */
  readonly id: SortKeyId
  /** The key's words. */
  readonly label: string
}

/** The keys of the menu's first group, in order. */
export const SORT_KEYS: readonly SortKeyChoice[] = [
  { id: 'name', label: 'Name' },
  { id: 'size', label: 'Size' },
  { id: 'edited', label: 'Date edited' },
]

/** One direction of the menu: its id and its words. */
interface DirectionChoice {
  /** The direction's id. */
  readonly id: SortDirection
  /** The direction's words. */
  readonly label: string
}

/** The directions of the menu's second group, in order. */
export const DIRECTIONS: readonly DirectionChoice[] = [
  { id: 'ascending', label: 'Ascending' },
  { id: 'descending', label: 'Descending' },
]

/** Everything the sort menu's rules know. */
interface SortState {
  /** The key the list is sorted by. */
  readonly key: SortKeyId
  /** The direction of the sort. */
  readonly direction: SortDirection
  /** The sentence of the page's status line: what the last choice did. */
  readonly message: string
}

/** What the reader can choose. */
type SortAction =
  | { readonly type: 'key'; readonly key: SortKeyId }
  | { readonly type: 'direction'; readonly direction: SortDirection }

/**
 * Makes the state the specimen starts in: sorted by size, ascending.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialSortState().key // => 'size'
 * ```
 */
export function initialSortState(): SortState {
  return {
    key: 'size',
    direction: 'ascending',
    message: 'The list is sorted by size, ascending.',
  }
}

/**
 * Finds the words of a key.
 *
 * @param key - The key's id.
 * @returns The words, such as `Date edited`; the id itself for one that names no key.
 *
 * @example
 * ```ts
 * keyLabelOf('edited') // => 'Date edited'
 * ```
 */
export function keyLabelOf(key: SortKeyId): string {
  return SORT_KEYS.find((choice) => choice.id === key)?.label ?? key
}

/**
 * Tells whether a value is the id of a key, for the menu's group, which reports its value as a plain string.
 *
 * @param value - What the group reported.
 * @returns `true` for the id of a key.
 *
 * @example
 * ```ts
 * isSortKeyId('size') // => true
 * isSortKeyId('colour') // => false
 * ```
 */
export function isSortKeyId(value: unknown): value is SortKeyId {
  return SORT_KEYS.some((choice) => choice.id === value)
}

/**
 * Tells whether a value is the id of a direction, for the menu's group, which reports its value as a plain string.
 *
 * @param value - What the group reported.
 * @returns `true` for the id of a direction.
 *
 * @example
 * ```ts
 * isSortDirection('descending') // => true
 * isSortDirection('sideways') // => false
 * ```
 */
export function isSortDirection(value: unknown): value is SortDirection {
  return DIRECTIONS.some((choice) => choice.id === value)
}

/** A fact of a row split where a column needs it: the figure that the digits of every row stand under, and its unit. */
export interface FactParts {
  /** The figure alone: `420`, `5.2`, `3`. */
  readonly figure: string
  /** The unit and what follows it: `KB`, `MB`, `days ago`. */
  readonly unit: string
}

/**
 * Splits a file's size for its row: kilobytes under a thousand, megabytes with one decimal above.
 *
 * The row draws the figure in a box of its own, right aligned, so that the last digits of every size stand in one
 * column, and joins the two again with a no-break space ({@link FileFact}).
 *
 * @param sizeKb - The size in kilobytes.
 * @returns The figure and its unit.
 *
 * @example
 * ```ts
 * sizePartsOf(5200) // => { figure: '5.2', unit: 'MB' }
 * ```
 */
export function sizePartsOf(sizeKb: number): FactParts {
  return sizeKb >= 1000
    ? { figure: (sizeKb / 1000).toFixed(1), unit: 'MB' }
    : { figure: String(sizeKb), unit: 'KB' }
}

/**
 * Splits the time since a file was last edited for its row, so that the row can set the figure in a box of its own
 * (`1 day ago` and `3 days ago` then keep their figures in one column although the unit is a letter shorter).
 *
 * @param days - How many days ago.
 * @returns The figure and its unit: `day ago` for one, `days ago` for the rest.
 *
 * @example
 * ```ts
 * editedPartsOf(3) // => { figure: '3', unit: 'days ago' }
 * ```
 */
export function editedPartsOf(days: number): FactParts {
  return { figure: String(days), unit: days === 1 ? 'day ago' : 'days ago' }
}

/**
 * Compares two rows by a key: names alphabetically, sizes and edit ages as numbers.
 *
 * @param first - The first row.
 * @param second - The second row.
 * @param key - The key to compare by.
 * @returns Negative when the first comes first, positive when the second does, zero when they tie.
 */
function compareBy(
  first: SampleRow,
  second: SampleRow,
  key: SortKeyId,
): number {
  // Each key compares its own field
  switch (key) {
    case 'name':
      return first.name.localeCompare(second.name, 'en')
    case 'size':
      return first.sizeKb - second.sizeKb
    case 'edited':
      return first.editedDaysAgo - second.editedDaysAgo
  }
}

/**
 * Orders the list by a key and a direction. A tie keeps the names in alphabetical order, so that the same choice
 * always gives the same list. For the date, ascending means the most recent first (the fewest days ago), as a date
 * edited reads.
 *
 * @param key - The key to sort by.
 * @param direction - The direction.
 * @returns A new list; the made-up list is not changed.
 *
 * @example
 * ```ts
 * sortedRows('size', 'ascending')[0]?.name // => 'Tool list'
 * ```
 */
export function sortedRows(
  key: SortKeyId,
  direction: SortDirection,
): readonly SampleRow[] {
  const sign = direction === 'ascending' ? 1 : -1
  return [...ROWS].sort(
    (first, second) =>
      sign * compareBy(first, second, key) ||
      first.name.localeCompare(second.name, 'en'),
  )
}

/**
 * Applies a choice of the menu.
 *
 * @param state - The state before.
 * @param action - What was chosen.
 * @returns The state after, with the sentence that the status line says.
 *
 * @example
 * ```ts
 * sortReducer(initialSortState(), { type: 'key', key: 'name' }).message // => 'The list is sorted by name, ascending.'
 * ```
 */
export function sortReducer(state: SortState, action: SortAction): SortState {
  const next: Pick<SortState, 'key' | 'direction'> =
    action.type === 'key'
      ? { key: action.key, direction: state.direction }
      : { key: state.key, direction: action.direction }
  return {
    ...next,
    message: `The list is sorted by ${keyLabelOf(next.key).toLowerCase()}, ${next.direction}.`,
  }
}
