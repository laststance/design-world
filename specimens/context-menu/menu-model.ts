/**
 * The model of the context menu specimen: the files and the empty space a menu opens on, the sentence the status line says
 * after a choice, and the order of the rows when a file is pinned. It holds no React, so that the sentences and the order
 * are tested without a page.
 */

/** A file of the made-up folder. */
interface FileRow {
  /** The file's name, which is also what its row's button is called. */
  readonly name: string
  /** The file's size, as it is written beside the name. */
  readonly size: string
}

/** The file the key's samples are about: the first of the folder. */
export const SAMPLE_FILE: FileRow = { name: 'Invoice-1041.pdf', size: '84 KB' }

/** The three files of the made-up folder Invoices, in the order the folder lists them. */
const FILES: readonly FileRow[] = [
  SAMPLE_FILE,
  { name: 'Receipt-0312.png', size: '212 KB' },
  { name: 'Quote-0907.pdf', size: '61 KB' },
]

/** One entry that does something: its words and the keys that do the same without the menu. */
interface CommandSpec {
  /** The entry's words. */
  readonly label: string
  /** The keys written at its end. */
  readonly shortcut: string
}

/** The entries at the top of a file's menu, above the pin. */
export const FILE_COMMANDS: readonly CommandSpec[] = [
  { label: 'Open', shortcut: 'Enter' },
  { label: 'Rename', shortcut: 'F2' },
  { label: 'Duplicate', shortcut: 'Ctrl+D' },
]

/** The entry at the foot of a file's menu, the one that destroys. */
export const DELETE_COMMAND: CommandSpec = { label: 'Delete', shortcut: 'Del' }

/** The entries of the empty space's menu that can be chosen; Paste, which cannot, follows them. */
export const SPACE_COMMANDS: readonly CommandSpec[] = [
  { label: 'New folder', shortcut: 'Ctrl+N' },
  { label: 'Select all', shortcut: 'Ctrl+A' },
]

/** What the empty part of the folder is called: the target of the menu that is not about a file. */
export const SPACE_NAME = 'Empty space in Invoices'

/** The two places the submenu Move to offers, in order. */
export const MOVE_PLACES: readonly string[] = ['Today', 'This week']

/** What the menu of the whole menu specimen remembers: what the last choice said and which files are pinned. */
interface MenuState {
  /** The sentence the status line shows. */
  readonly message: string
  /** The names of the pinned files, in the order they were pinned. */
  readonly pinned: readonly string[]
}

/** What a reader does with a menu: chooses an entry, or flips the pin. */
export type MenuAction =
  | {
      readonly type: 'choose'
      readonly label: string
      readonly target: string
    }
  | {
      readonly type: 'pin'
      readonly target: string
      readonly isPinned: boolean
    }

/**
 * Gives the state the specimen starts in: nothing chosen and no file pinned.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialMenuState() // => { message: 'Nothing chosen yet.', pinned: [] }
 * ```
 */
export function initialMenuState(): MenuState {
  return { message: 'Nothing chosen yet.', pinned: [] }
}

/**
 * Works out the next state after a choice or a pin. Nothing is renamed, deleted or moved: the line only says what the
 * choice would have done to the file.
 *
 * @param state - The state before.
 * @param action - What the reader did.
 * @returns The state after.
 *
 * @example
 * ```ts
 * menuReducer(initialMenuState(), { type: 'choose', label: 'Rename', target: 'Invoice-1041.pdf' }).message
 * // => 'Chose Rename on Invoice-1041.pdf. Nothing is changed.'
 * ```
 */
export function menuReducer(state: MenuState, action: MenuAction): MenuState {
  // A choice only says what it would do
  if (action.type === 'choose') {
    return {
      ...state,
      message: `Chose ${action.label} on ${action.target}. Nothing is changed.`,
    }
  }
  // Unpinning takes the file out of the list of the pinned
  if (!action.isPinned) {
    return {
      message: `${action.target} is no longer pinned.`,
      pinned: state.pinned.filter((name) => name !== action.target),
    }
  }
  return {
    message: `${action.target} is pinned to the top.`,
    pinned: state.pinned.includes(action.target)
      ? state.pinned
      : [...state.pinned, action.target],
  }
}

/**
 * Orders the files for the list: the pinned ones first, in the order they were pinned, then the others in the order the
 * folder lists them. A pin that the menu flips is seen in the list under it at once.
 *
 * @param pinned - The names of the pinned files.
 * @returns Every file once, the pinned first.
 *
 * @example
 * ```ts
 * orderedFiles(['Quote-0907.pdf']).map((file) => file.name)
 * // => ['Quote-0907.pdf', 'Invoice-1041.pdf', 'Receipt-0312.png']
 * ```
 */
export function orderedFiles(pinned: readonly string[]): FileRow[] {
  const pinnedRows = pinned.flatMap((name) =>
    FILES.filter((file) => file.name === name),
  )
  return [...pinnedRows, ...FILES.filter((file) => !pinned.includes(file.name))]
}

/**
 * Lists every sentence the status line can ever say, so that the line keeps the room of the longest one from the start.
 *
 * @returns Each sentence once.
 *
 * @example
 * ```ts
 * possibleMessages().includes('Chose Rename on Invoice-1041.pdf. Nothing is changed.') // => true
 * ```
 */
export function possibleMessages(): string[] {
  const sentences = new Set<string>([initialMenuState().message])
  const fileLabels = [
    ...FILE_COMMANDS.map((command) => command.label),
    ...MOVE_PLACES.map((place) => `Move to ${place}`),
    DELETE_COMMAND.label,
  ]
  // Each file: every entry that can be chosen on it, and the two sentences of the pin
  for (const file of FILES) {
    // Each entry that can be chosen on the file
    for (const label of fileLabels) {
      sentences.add(`Chose ${label} on ${file.name}. Nothing is changed.`)
    }
    sentences.add(`${file.name} is pinned to the top.`)
    sentences.add(`${file.name} is no longer pinned.`)
  }
  // The empty space: its entries that can be chosen
  for (const command of SPACE_COMMANDS) {
    sentences.add(
      `Chose ${command.label} on ${SPACE_NAME}. Nothing is changed.`,
    )
  }
  return [...sentences]
}
