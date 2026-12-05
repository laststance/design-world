/** The kind of thing a New command makes: a file, a folder, or a window (which makes nothing the list shows). */
type NewCommandId = 'file' | 'folder' | 'window'

/** One command of the New menu. */
interface NewCommand {
  /** The command's id. */
  readonly id: NewCommandId
  /** The words of the menu item, which are also what the status line names. */
  readonly label: string
  /** The shortcut written at the end of the item. */
  readonly shortcut: string
}

/** The commands of the New menu, in the order the menu lists them. */
export const NEW_COMMANDS: readonly NewCommand[] = [
  { id: 'file', label: 'New File', shortcut: 'Ctrl+N' },
  { id: 'folder', label: 'New Folder', shortcut: 'Shift+Ctrl+N' },
  { id: 'window', label: 'New Window', shortcut: 'Ctrl+Alt+N' },
]

/** One thing in the sample folder that a New command made. */
interface MadeItem {
  /** A number that makes the item unique and gives it its name. */
  readonly number: number
  /** Whether it is a file or a folder. */
  readonly kind: 'file' | 'folder'
}

/** The most items the sample folder holds: a list that kept growing would push the page about. */
export const MOST_ITEMS = 5

/** What the sample window remembers. */
interface NewMenuState {
  /** What the New commands made so far, oldest first. */
  readonly items: readonly MadeItem[]
  /** Whether the folder is locked, which turns the pull-down button off. */
  readonly isLocked: boolean
  /** The sentence the status line shows: what the last command did, and that the button's label did not change. */
  readonly message: string
}

/** What a reader can do in the sample window. */
type NewMenuEvent =
  | { readonly type: 'run'; readonly id: NewCommandId }
  | { readonly type: 'lock' }

/** The sentence the status line starts with, before any command has run. */
export const FIRST_MESSAGE =
  'No command has run yet. After one does, the button still says New.'

/**
 * Gives the state the sample window starts in.
 *
 * @returns An empty folder, unlocked, and the first message.
 *
 * @example
 * ```ts
 * initialNewMenuState().items // => []
 * ```
 */
export function initialNewMenuState(): NewMenuState {
  return { items: [], isLocked: false, message: FIRST_MESSAGE }
}

/**
 * Writes the name of a made item the way the list shows it.
 *
 * @param item - The made item.
 * @returns "Untitled file 1", "Untitled folder 2" and so on.
 *
 * @example
 * ```ts
 * nameOfItem({ number: 2, kind: 'folder' }) // => 'Untitled folder 2'
 * ```
 */
export function nameOfItem(item: MadeItem): string {
  return `Untitled ${item.kind} ${String(item.number)}`
}

/**
 * Finds the words of a command.
 *
 * @param id - The command's id.
 * @returns The command's label.
 * @throws When no command has the id: the ids are a closed list, so a miss is a bug.
 *
 * @example
 * ```ts
 * labelOfCommand('folder') // => 'New Folder'
 * ```
 */
export function labelOfCommand(id: NewCommandId): string {
  const command = NEW_COMMANDS.find((candidate) => candidate.id === id)
  // A closed list of ids: a miss must not pass for a command
  if (command === undefined) {
    throw new Error(`The New menu has no command with the id ${id}.`)
  }
  return command.label
}

/**
 * The window's reducer: a command makes its item (or, for a window, only says it would), and the lock toggle turns
 * the button off and on. The label of the button is in no state at all: that is what makes it a pull-down button.
 *
 * `useReducer` in the specimen calls it for every event.
 *
 * @param state - The state before the event.
 * @param event - What the reader did.
 * @returns The state after it.
 *
 * @example
 * ```ts
 * newMenuReducer(initialNewMenuState(), { type: 'run', id: 'folder' }).items // => [{ number: 1, kind: 'folder' }]
 * ```
 */
export function newMenuReducer(
  state: NewMenuState,
  event: NewMenuEvent,
): NewMenuState {
  // The lock toggle flips the button's availability and says so
  if (event.type === 'lock') {
    const isLocked = !state.isLocked
    return {
      ...state,
      isLocked,
      message: isLocked
        ? 'The folder is locked, so the New button is off.'
        : 'The folder is unlocked, so the New button is ready.',
    }
  }
  const label = labelOfCommand(event.id)
  // A window opens apart from the list: it is said, and nothing is added
  if (event.id === 'window') {
    return {
      ...state,
      message: `${label} ran: a window would open. The button still says New.`,
    }
  }
  // The number goes on from the newest item, even after the oldest ones have dropped off the list
  const number = (state.items.at(-1)?.number ?? 0) + 1
  const item: MadeItem = { number, kind: event.id }
  const items = [...state.items, item].slice(-MOST_ITEMS)
  return {
    ...state,
    items,
    message: `${label} ran and made ${nameOfItem(item)}. The button still says New.`,
  }
}
