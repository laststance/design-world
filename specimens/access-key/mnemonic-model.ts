/** The id of one of the four menus of the made-up text editor's menu bar, which {@link MENUS} lists in the order the bar shows them. */
type MenuId = 'file' | 'edit' | 'view' | 'help'

/** One item of a menu. */
interface MenuItem {
  /** The item's id, unique in the whole bar. */
  readonly id: string
  /** The item's words. */
  readonly label: string
  /** The letter of the label that reaches the item, which the label underlines. */
  readonly mnemonic: string
  /** Whether the item is unavailable: its letter still reaches it, and nothing runs. */
  readonly isDisabled?: boolean
}

/** One menu of the bar. */
export interface Menu {
  readonly id: MenuId
  /** The menu's name on the bar. */
  readonly label: string
  /** The letter of the label that opens the menu while Alt is held. */
  readonly mnemonic: string
  readonly items: readonly MenuItem[]
}

/**
 * The menus. Edit holds two items that share the letter C (Copy and Clear), so that pressing it shows what a
 * shared letter does, and a disabled Undo, so that a letter can reach an item that does nothing.
 */
export const MENUS: readonly Menu[] = [
  {
    id: 'file',
    label: 'File',
    mnemonic: 'f',
    items: [
      { id: 'new', label: 'New', mnemonic: 'n' },
      { id: 'open', label: 'Open', mnemonic: 'o' },
      { id: 'save', label: 'Save', mnemonic: 's' },
      { id: 'print', label: 'Print', mnemonic: 'p' },
    ],
  },
  {
    id: 'edit',
    label: 'Edit',
    mnemonic: 'e',
    items: [
      { id: 'undo', label: 'Undo', mnemonic: 'u', isDisabled: true },
      { id: 'cut', label: 'Cut', mnemonic: 't' },
      { id: 'copy', label: 'Copy', mnemonic: 'c' },
      { id: 'clear', label: 'Clear', mnemonic: 'c' },
      { id: 'paste', label: 'Paste', mnemonic: 'p' },
    ],
  },
  {
    id: 'view',
    label: 'View',
    mnemonic: 'v',
    items: [
      { id: 'zoom-in', label: 'Zoom in', mnemonic: 'z' },
      { id: 'zoom-out', label: 'Zoom out', mnemonic: 'u' },
      { id: 'full-screen', label: 'Full screen', mnemonic: 'f' },
    ],
  },
  {
    id: 'help',
    label: 'Help',
    mnemonic: 'h',
    items: [
      { id: 'shortcuts', label: 'Shortcuts', mnemonic: 's' },
      { id: 'about', label: 'About', mnemonic: 'a' },
    ],
  },
]

/** The six states the page names. */
export type Phase =
  'idle' | 'menu-open' | 'key-pressed' | 'conflict' | 'no-match' | 'disabled'

/** The name of each phase, as the page writes it. */
export const PHASE_NAMES: Readonly<Record<Phase, string>> = {
  idle: 'Idle',
  'menu-open': 'Menu open',
  'key-pressed': 'Key pressed',
  conflict: 'Conflict cycling',
  'no-match': 'No match',
  disabled: 'Disabled item',
}

/** A key the strip shows as seen: the letter and whether Alt was with it. */
export interface KeySeen {
  /** The letter, lower case. */
  readonly letter: string
  /** Whether Alt (Option on a Mac) was held with it, or latched on the screen. */
  readonly hasModifier: boolean
}

/** What the editor remembers. */
export interface MnemonicState {
  /** The menu that is open, if one is. */
  readonly openMenu: MenuId | null
  /** The item of the open menu that holds the highlight, which the specimen also gives the focus. */
  readonly highlightedId: string | null
  /** Whether the on-screen Alt is latched for the next letter, as a sticky key is. */
  readonly isAltLatched: boolean
  /** The latest key, or `null` before any. */
  readonly seen: KeySeen | null
  /** The control the latest key reached, written as a path (`Edit > Paste`), or `null` when it reached nothing. */
  readonly reached: string | null
  /** The command that last ran, or `null` before any. */
  readonly command: string | null
  /** The state the page names. */
  readonly phase: Phase
  /** The sentence the live region says: what the last key did. */
  readonly message: string
}

/** What happens in the editor. */
export type MnemonicAction =
  | {
      readonly type: 'key'
      readonly letter: string
      readonly hasModifier: boolean
    }
  | { readonly type: 'toggle-alt' }
  | { readonly type: 'toggle-menu'; readonly menu: MenuId }
  | {
      readonly type: 'activate'
      readonly itemId: string
      readonly via: 'key' | 'pointer'
    }
  | { readonly type: 'escape' }
  | { readonly type: 'arrow'; readonly step: 1 | -1 }
  | { readonly type: 'reset' }

/**
 * Finds a menu by its id.
 *
 * @param id - The menu's id.
 * @returns The menu.
 * @throws When no menu has the id, which a typed caller cannot cause.
 *
 * @example
 * ```ts
 * menuOf('edit').label // => 'Edit'
 * ```
 */
export function menuOf(id: MenuId): Menu {
  const menu = MENUS.find((candidate) => candidate.id === id)
  // An id that no menu has is a mistake of the caller
  if (menu === undefined) {
    throw new Error(`No menu has the id ${id}.`)
  }
  return menu
}

/** The three parts of a label around its mnemonic. */
interface LabelParts {
  readonly before: string
  /** The letter to underline, as the label writes it; empty when the label has no such letter. */
  readonly mark: string
  readonly after: string
}

/**
 * Cuts a label around its mnemonic, so that the letter can be underlined.
 *
 * The first letter of the label that matches, without regard to case, is the one underlined.
 *
 * @param label - The label's words.
 * @param mnemonic - The letter that reaches the item.
 * @returns The text before the letter, the letter, and the text after it.
 *
 * @example
 * ```ts
 * labelParts('Zoom out', 'o') // => { before: 'Z', mark: 'o', after: 'om out' }
 * ```
 */
export function labelParts(label: string, mnemonic: string): LabelParts {
  const index = label.toLowerCase().indexOf(mnemonic.toLowerCase())
  // A label with no such letter has nothing to underline
  if (index < 0) {
    return { before: label, mark: '', after: '' }
  }
  return {
    before: label.slice(0, index),
    mark: label.slice(index, index + 1),
    after: label.slice(index + 1),
  }
}

/** A letter that more than one item of a menu uses. */
interface SharedLetter {
  readonly letter: string
  /** The labels of the items that use it, in the order the menu lists them. */
  readonly labels: readonly string[]
}

/**
 * Lists the letters that more than one item of a menu uses.
 *
 * @param menu - The menu.
 * @returns One entry for each shared letter, in the order the letters first appear.
 *
 * @example
 * ```ts
 * sharedLettersOf(menuOf('edit')) // => [{ letter: 'c', labels: ['Copy', 'Clear'] }]
 * ```
 */
export function sharedLettersOf(menu: Menu): SharedLetter[] {
  const shared: SharedLetter[] = []
  const letters = [...new Set(menu.items.map((item) => item.mnemonic))]
  // Each distinct letter, in the order of first use
  for (const letter of letters) {
    const labels = menu.items
      .filter((item) => item.mnemonic === letter)
      .map((item) => item.label)
    // Two or more items on one letter is a conflict
    if (labels.length > 1) {
      shared.push({ letter, labels })
    }
  }
  return shared
}

/** A letter that no menu and no item uses, which the on-screen keys offer to show what a key with no match does. */
const STRAY_LETTER = 'q'

/**
 * Lists the letters the on-screen keys offer: the letters of the open menu's items, or of the menu bar when none is
 * open, then a letter that reaches nothing.
 *
 * @param openMenu - The open menu, or `null`.
 * @returns The letters, lower case, without repeats.
 *
 * @example
 * ```ts
 * keyPadLetters(null) // => ['f', 'e', 'v', 'h', 'q']
 * ```
 */
export function keyPadLetters(openMenu: MenuId | null): string[] {
  const letters =
    openMenu === null
      ? MENUS.map((menu) => menu.mnemonic)
      : menuOf(openMenu).items.map((item) => item.mnemonic)
  return [...new Set([...letters, STRAY_LETTER])]
}

/**
 * Makes the editor in the state a specimen starts in: idle for the closed state, and with the Edit menu open for the open
 * one, which is the menu that holds a shared letter.
 *
 * @param isOpen - Whether to start with a menu open.
 * @returns The editor's state.
 *
 * @example
 * ```ts
 * initialMnemonicState(false).phase // => 'idle'
 * ```
 */
export function initialMnemonicState(isOpen: boolean): MnemonicState {
  return {
    openMenu: isOpen ? 'edit' : null,
    highlightedId: null,
    isAltLatched: false,
    seen: null,
    reached: null,
    command: null,
    phase: isOpen ? 'menu-open' : 'idle',
    message: isOpen
      ? 'The Edit menu is open. Press C: two items share it.'
      : 'Hold Alt and press F, E, V or H to reach a menu.',
  }
}

/**
 * Runs an item: the menu closes and the command is remembered.
 *
 * @param state - The editor.
 * @param menu - The menu the item is in.
 * @param item - The item.
 * @param seen - The key that ran it, or `null` for a click.
 * @param via - Whether a key or a pointer ran it.
 * @returns The editor after the command.
 */
function runItem(
  state: MnemonicState,
  menu: Menu,
  item: MenuItem,
  seen: KeySeen | null,
  via: 'key' | 'pointer',
): MnemonicState {
  // The sentence names what ran it: a letter, the Enter key, or a click
  const keyless = via === 'key' ? 'Enter' : 'A click'
  const cause = seen === null ? keyless : seen.letter.toUpperCase()
  return {
    ...state,
    openMenu: null,
    highlightedId: null,
    isAltLatched: false,
    seen: seen ?? state.seen,
    reached: `${menu.label} > ${item.label}`,
    command: item.label,
    phase: via === 'key' ? 'key-pressed' : 'idle',
    message: `${cause} ran ${item.label}. The ${menu.label} menu closed.`,
  }
}

/**
 * Says an item is disabled: nothing runs and the menu stays open, with the highlight on the item.
 *
 * @param state - The editor.
 * @param menu - The menu the item is in.
 * @param item - The disabled item.
 * @param seen - The key that reached it, or `null` for a click.
 * @returns The editor after the attempt.
 */
function reachDisabled(
  state: MnemonicState,
  menu: Menu,
  item: MenuItem,
  seen: KeySeen | null,
): MnemonicState {
  return {
    ...state,
    highlightedId: item.id,
    isAltLatched: false,
    seen: seen ?? state.seen,
    reached: `${menu.label} > ${item.label}`,
    phase: 'disabled',
    message: `${item.label} is disabled. It was reached, and nothing ran.`,
  }
}

/**
 * Handles a letter while a menu is open: it reaches the item that has the letter, runs it, or, when several items share
 * the letter, moves the highlight to the next one.
 *
 * @param state - The editor, with a menu open.
 * @param menu - The open menu.
 * @param seen - The key.
 * @returns The editor after the letter.
 */
function letterInMenu(
  state: MnemonicState,
  menu: Menu,
  seen: KeySeen,
): MnemonicState {
  const matches = menu.items.filter((item) => item.mnemonic === seen.letter)
  const [first] = matches
  const letter = seen.letter.toUpperCase()
  // No item has the letter: nothing moves
  if (first === undefined) {
    return {
      ...state,
      isAltLatched: false,
      seen,
      reached: null,
      phase: 'no-match',
      message: `${letter} reaches no item of ${menu.label}.`,
    }
  }
  // One item has the letter: it is reached at once
  if (matches.length === 1) {
    return first.isDisabled === true
      ? reachDisabled(state, menu, first, seen)
      : runItem(state, menu, first, seen, 'key')
  }
  // Several items share it: the highlight moves to the one after the highlighted one, and wraps
  const at = matches.findIndex((item) => item.id === state.highlightedId)
  const next = matches[(at + 1) % matches.length] ?? first
  return {
    ...state,
    highlightedId: next.id,
    isAltLatched: false,
    seen,
    reached: `${menu.label} > ${next.label}`,
    phase: 'conflict',
    message: `${letter} is shared by ${matches.map((item) => item.label).join(' and ')}. The highlight is on ${next.label}, ${String(((at + 1) % matches.length) + 1)} of ${String(matches.length)}. Press ${letter} for the next, or Enter to run it.`,
  }
}

/**
 * Handles a letter: with Alt it reaches a menu of the bar, and without Alt it reaches an item of the open menu.
 *
 * @param state - The editor.
 * @param action - The key and whether Alt was with it.
 * @returns The editor after the key.
 */
function handleKey(
  state: MnemonicState,
  action: Extract<MnemonicAction, { type: 'key' }>,
): MnemonicState {
  const hasModifier = action.hasModifier || state.isAltLatched
  const seen: KeySeen = { letter: action.letter.toLowerCase(), hasModifier }
  const letter = seen.letter.toUpperCase()
  // Alt and a letter reach the menu bar, wherever the highlight is
  if (hasModifier) {
    const menu = MENUS.find((candidate) => candidate.mnemonic === seen.letter)
    return menu === undefined
      ? {
          ...state,
          isAltLatched: false,
          seen,
          reached: null,
          phase: 'no-match',
          message: `Alt + ${letter} reaches no menu of the bar.`,
        }
      : {
          ...state,
          openMenu: menu.id,
          highlightedId: null,
          isAltLatched: false,
          seen,
          reached: `${menu.label} menu`,
          phase: 'menu-open',
          message: `Alt + ${letter} opened the ${menu.label} menu.`,
        }
  }
  // A letter on its own, with no menu open, is a letter typed: it reaches nothing
  if (state.openMenu === null) {
    return {
      ...state,
      seen,
      reached: null,
      phase: 'no-match',
      message: `${letter} on its own reaches nothing: with no menu open, a letter needs Alt.`,
    }
  }
  return letterInMenu(state, menuOf(state.openMenu), seen)
}

/**
 * Handles a click on a menu name: the open menu closes, and any other opens.
 *
 * @param state - The editor.
 * @param menuId - The menu clicked.
 * @returns The editor after the click.
 */
function toggleMenu(state: MnemonicState, menuId: MenuId): MnemonicState {
  const menu = menuOf(menuId)
  // A click on the open menu closes it
  if (state.openMenu === menuId) {
    return {
      ...state,
      openMenu: null,
      highlightedId: null,
      phase: 'idle',
      message: `The ${menu.label} menu closed.`,
    }
  }
  return {
    ...state,
    openMenu: menuId,
    highlightedId: null,
    seen: null,
    reached: `${menu.label} menu`,
    phase: 'menu-open',
    message: `The ${menu.label} menu opened.`,
  }
}

/**
 * Handles a click or an Enter on an item of the open menu.
 *
 * @param state - The editor.
 * @param action - The item and whether a key or a pointer did it.
 * @returns The editor after the activation. An item outside the open menu changes nothing.
 */
function activateItem(
  state: MnemonicState,
  action: Extract<MnemonicAction, { type: 'activate' }>,
): MnemonicState {
  // An item can only be activated inside the menu that is open
  if (state.openMenu === null) {
    return state
  }
  const menu = menuOf(state.openMenu)
  const item = menu.items.find((candidate) => candidate.id === action.itemId)
  // An id that no item of the open menu has changes nothing
  if (item === undefined) {
    return state
  }
  return item.isDisabled === true
    ? reachDisabled(state, menu, item, null)
    : runItem(state, menu, item, null, action.via)
}

/**
 * Handles Escape: it closes an open menu and does nothing else.
 *
 * @param state - The editor.
 * @returns The editor after Escape.
 */
function closeMenu(state: MnemonicState): MnemonicState {
  return state.openMenu === null
    ? state
    : {
        ...state,
        openMenu: null,
        highlightedId: null,
        isAltLatched: false,
        phase: 'idle',
        message: 'Escape closed the menu.',
      }
}

/**
 * Handles ArrowDown and ArrowUp: the highlight moves to the next or the previous item of the open menu and wraps at its
 * ends; from the menu's name, with no item highlighted, ArrowDown reaches the first item and ArrowUp the last. With no
 * menu open nothing changes.
 *
 * @param state - The editor.
 * @param step - 1 for ArrowDown, -1 for ArrowUp.
 * @returns The editor after the arrow.
 */
function moveHighlight(state: MnemonicState, step: 1 | -1): MnemonicState {
  // An arrow moves within the open menu only
  if (state.openMenu === null) {
    return state
  }
  const menu = menuOf(state.openMenu)
  const at = menu.items.findIndex((item) => item.id === state.highlightedId)
  // No item holds the highlight yet: the arrow enters the menu at its first or its last item
  const start = step === 1 ? -1 : 0
  const count = menu.items.length
  const next = menu.items[((at === -1 ? start : at) + step + count) % count]
  // A menu always has items; the guard only answers the type of an index
  if (next === undefined) {
    return state
  }
  return {
    ...state,
    highlightedId: next.id,
    reached: `${menu.label} > ${next.label}`,
    phase: 'menu-open',
    message: `The highlight is on ${next.label}. Press Enter to run it.`,
  }
}

/**
 * Handles the on-screen Alt: it is held for the next letter, or let go.
 *
 * @param state - The editor.
 * @returns The editor after the press.
 */
function toggleAlt(state: MnemonicState): MnemonicState {
  return {
    ...state,
    isAltLatched: !state.isAltLatched,
    message: state.isAltLatched
      ? 'Alt is released on the screen.'
      : 'Alt is held on the screen: the next letter counts as Alt + that letter.',
  }
}

/**
 * The reducer of the editor: a letter (with or without Alt), a click on a menu or an item, Escape, an arrow, the
 * on-screen Alt and a reset.
 *
 * `useReducer` in the specimen calls it for every key and click.
 *
 * @param state - The editor.
 * @param action - What happened.
 * @returns The editor afterwards.
 *
 * @example
 * ```ts
 * mnemonicReducer(initialMnemonicState(false), { type: 'key', letter: 'f', hasModifier: true }).openMenu // => 'file'
 * ```
 */
export function mnemonicReducer(
  state: MnemonicState,
  action: MnemonicAction,
): MnemonicState {
  // One branch for each kind of action
  switch (action.type) {
    case 'key':
      return handleKey(state, action)
    case 'toggle-alt':
      return toggleAlt(state)
    case 'toggle-menu':
      return toggleMenu(state, action.menu)
    case 'activate':
      return activateItem(state, action)
    case 'escape':
      return closeMenu(state)
    case 'arrow':
      return moveHighlight(state, action.step)
    case 'reset':
      return initialMnemonicState(false)
  }
}
