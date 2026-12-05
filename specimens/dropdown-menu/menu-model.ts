/** How the sample file list is ordered: by name or by the time of the last edit. */
type SortKey = 'name' | 'modified'

/** One way to sort, as the radio items of the menu list them. */
interface SortChoice {
  /** The value the radio group holds. */
  readonly value: SortKey
  /** The words of the radio item. */
  readonly label: string
}

/** The two ways to sort, in the order the menu lists them. */
export const SORT_CHOICES: readonly SortChoice[] = [
  { value: 'name', label: 'Name' },
  { value: 'modified', label: 'Date modified' },
]

/** One file of the sample folder. */
interface FileRow {
  /** The file's name; a name that starts with a dot is a hidden file. */
  readonly name: string
  /** How many days ago the file was edited. */
  readonly editedDaysAgo: number
  /** Whether the file is hidden until "Show hidden files" is ticked. */
  readonly isHidden: boolean
}

/** The files of the sample folder, in no order: the menu's sort choice puts them in one. */
const FILE_ROWS: readonly FileRow[] = [
  { name: 'Trip notes', editedDaysAgo: 2, isHidden: false },
  { name: 'Packing list', editedDaysAgo: 1, isHidden: false },
  { name: '.draft-ideas', editedDaysAgo: 5, isHidden: true },
  { name: 'Budget plan', editedDaysAgo: 9, isHidden: false },
]

/** What the sample menu remembers. */
interface MenuState {
  /** Whether the checkbox item "Show hidden files" is ticked. */
  readonly showHidden: boolean
  /** The radio item that is chosen. */
  readonly sortBy: SortKey
  /** The sentence the status line shows: what the last choice did. */
  readonly message: string
}

/** What a reader can do in the menu. */
type MenuEvent =
  | { readonly type: 'choose'; readonly label: string }
  | { readonly type: 'hidden'; readonly checked: boolean }
  | { readonly type: 'sort'; readonly sortBy: SortKey }

/** The sentence the status line starts with, before anything is chosen. */
export const FIRST_MESSAGE = 'Nothing chosen yet.'

/**
 * Gives the state the menu starts in.
 *
 * @returns Hidden files not shown, sorted by name, and the first message.
 *
 * @example
 * ```ts
 * initialMenuState() // => { showHidden: false, sortBy: 'name', message: 'Nothing chosen yet.' }
 * ```
 */
export function initialMenuState(): MenuState {
  return { showHidden: false, sortBy: 'name', message: FIRST_MESSAGE }
}

/**
 * Tells whether a value that Base UI hands over is one of the sort keys. The radio group reports its value as an
 * unknown type, so the specimen asks before it believes it.
 *
 * @param value - What the radio group reported.
 * @returns Whether it is `name` or `modified`.
 *
 * @example
 * ```ts
 * isSortKey('modified') // => true
 * isSortKey('size') // => false
 * ```
 */
export function isSortKey(value: unknown): value is SortKey {
  return SORT_CHOICES.some((choice) => choice.value === value)
}

/**
 * Finds the words of a sort key.
 *
 * @param sortBy - The sort key.
 * @returns The label of its radio item.
 *
 * @example
 * ```ts
 * sortLabelOf('modified') // => 'Date modified'
 * ```
 */
export function sortLabelOf(sortBy: SortKey): string {
  return SORT_CHOICES.find((choice) => choice.value === sortBy)?.label ?? sortBy
}

/**
 * Lists the files the folder shows under the menu's settings: hidden files only when ticked, in the chosen order.
 *
 * The specimen calls it on every render, so that the two settings of the menu change something a reader can see.
 *
 * @param state - What the menu remembers.
 * @returns The files, in order.
 *
 * @example
 * ```ts
 * visibleRowsOf(initialMenuState()).map((row) => row.name) // => ['Budget plan', 'Packing list', 'Trip notes']
 * ```
 */
export function visibleRowsOf(state: MenuState): readonly FileRow[] {
  const shown = FILE_ROWS.filter((row) => state.showHidden || !row.isHidden)
  // Newest first by date; a plain alphabetical order by name
  return state.sortBy === 'modified'
    ? shown.toSorted(
        (first, second) => first.editedDaysAgo - second.editedDaysAgo,
      )
    : shown.toSorted((first, second) => first.name.localeCompare(second.name))
}

/**
 * The menu's reducer: an item that acts closes the menu and is said in the status line; a checkbox or a radio item
 * keeps the menu open and changes its mark.
 *
 * `useReducer` in the specimen calls it for every choice.
 *
 * @param state - The state before the choice.
 * @param event - What the reader chose.
 * @returns The state after it.
 *
 * @example
 * ```ts
 * menuReducer(initialMenuState(), { type: 'choose', label: 'Duplicate' }).message // => 'Chose Duplicate. The menu closed.'
 * ```
 */
export function menuReducer(state: MenuState, event: MenuEvent): MenuState {
  // A checkbox item flips its mark and the menu stays open
  if (event.type === 'hidden') {
    return {
      ...state,
      showHidden: event.checked,
      message: `Hidden files are ${event.checked ? 'shown' : 'hidden'}. The menu stayed open.`,
    }
  }
  // A radio item moves the choice and the menu stays open
  if (event.type === 'sort') {
    return {
      ...state,
      sortBy: event.sortBy,
      message: `Sorted by ${sortLabelOf(event.sortBy).toLowerCase()}. The menu stayed open.`,
    }
  }
  return { ...state, message: `Chose ${event.label}. The menu closed.` }
}
