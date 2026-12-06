/** One action of the made-up notes app and the keys that run it. */
interface Shortcut {
  /** The action's id, unique in the list. */
  readonly id: string
  /** What the action does, in words. */
  readonly action: string
  /** The keys of the chord, one cap each, in the order they are pressed; `Backspace` is drawn as a picture. */
  readonly keys: readonly string[]
}

/** The shortcuts of the made-up notes app, in the order the dialog lists them (down the first column, then the second). */
export const SHORTCUTS: readonly Shortcut[] = [
  { id: 'new-note', action: 'Start a new note', keys: ['Ctrl', 'Shift', 'N'] },
  { id: 'find', action: 'Focus the search field', keys: ['/'] },
  {
    id: 'copy-link',
    action: 'Copy the note link',
    keys: ['Ctrl', 'Shift', 'L'],
  },
  { id: 'duplicate', action: 'Duplicate the note', keys: ['Ctrl', 'D'] },
  {
    id: 'sidebar',
    action: 'Show or hide the sidebar',
    keys: ['Ctrl', 'Shift', 'S'],
  },
  { id: 'pin', action: 'Pin the note', keys: ['Ctrl', 'Shift', 'P'] },
  {
    id: 'delete',
    action: 'Delete the note',
    keys: ['Ctrl', 'Shift', 'Backspace'],
  },
  { id: 'show-shortcuts', action: 'Show the shortcuts', keys: ['?'] },
]

/**
 * Splits a list into columns that are read down: the first column takes the first rows, the next the rows after them.
 *
 * The dialog calls it so that every shortcut shows without scrolling in a wide window; a narrow window stacks the
 * columns in one, which keeps the same reading order.
 *
 * @param rows - The rows, in reading order.
 * @param columnCount - How many columns to make.
 * @returns The columns, each a list of rows; the earlier columns take the extra row when the rows do not divide.
 *
 * @example
 * ```ts
 * columnsOf(['a', 'b', 'c', 'd', 'e'], 2) // => [['a', 'b', 'c'], ['d', 'e']]
 * ```
 */
export function columnsOf<Row>(
  rows: readonly Row[],
  columnCount: number,
): Row[][] {
  const perColumn = Math.ceil(rows.length / columnCount)
  return Array.from({ length: columnCount }, (_, column) =>
    rows.slice(column * perColumn, (column + 1) * perColumn),
  )
}

/** The tags of the elements a reader types into: a question mark pressed there is a letter, not a shortcut. */
const TYPING_TAGS: ReadonlySet<string> = new Set([
  'INPUT',
  'TEXTAREA',
  'SELECT',
])

/**
 * Tells whether a key press went to something the reader types into.
 *
 * A shortcut made of a single printable character must wait outside such elements (WCAG 2.1.4), or the reader cannot
 * type that character.
 *
 * @param target - Where the press went.
 * @returns Whether it is a field, a text area, a select or an element that can be edited.
 *
 * @example
 * ```ts
 * isTypingTarget(document.createElement('input')) // => true
 * isTypingTarget(document.body) // => false
 * ```
 */
export function isTypingTarget(target: EventTarget | null): boolean {
  // Only an element can be typed into
  if (!(target instanceof HTMLElement)) {
    return false
  }
  return TYPING_TAGS.has(target.tagName) || target.isContentEditable
}

/** What {@link isOpenerKey} reads of a key press. */
interface OpenerPress {
  /** The key's value (`?`). */
  readonly key: string
  /** Whether Control was held. */
  readonly ctrlKey: boolean
  /** Whether Command was held. */
  readonly metaKey: boolean
  /** Whether Alt was held. */
  readonly altKey: boolean
  /** Where the press went. */
  readonly target: EventTarget | null
}

/**
 * Tells whether a key press is the one that opens (and closes) the list of shortcuts: a question mark, with no Control,
 * Command or Alt, that did not go to a field.
 *
 * The specimen's page asks it on every key press of the document.
 *
 * @param press - The key press.
 * @returns Whether the page acts on it.
 *
 * @example
 * ```ts
 * isOpenerKey({ key: '?', ctrlKey: false, metaKey: false, altKey: false, target: document.body }) // => true
 * ```
 */
export function isOpenerKey(press: OpenerPress): boolean {
  return (
    press.key === '?' &&
    !press.ctrlKey &&
    !press.metaKey &&
    !press.altKey &&
    !isTypingTarget(press.target)
  )
}
