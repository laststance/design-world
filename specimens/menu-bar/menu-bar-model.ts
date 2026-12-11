/**
 * The data and the rules of the menu bar specimen: a made-up notes window with a File, an Edit and a View menu, what the
 * two settings in the View menu do to the note, and the sentence the status line says after each choice. It holds no
 * React, so that a test reads it without a screen.
 */

/** How large the note's text is: the three radio items of the View menu. */
type TextSize = 'small' | 'medium' | 'large'

/** One text size, as the radio items of the View menu list it. */
interface TextSizeChoice {
  /** The value the radio group holds. */
  readonly value: TextSize
  /** The words of the radio item. */
  readonly label: string
  /** The Tailwind class that sets the note's text to this size. */
  readonly textClass: string
}

/** The three text sizes, in the order the menu lists them. */
export const TEXT_SIZES: readonly TextSizeChoice[] = [
  { value: 'small', label: 'Small', textClass: 'text-sm' },
  { value: 'medium', label: 'Medium', textClass: 'text-base' },
  { value: 'large', label: 'Large', textClass: 'text-xl' },
]

/** One row of a menu whose items act: an item with its shortcut, or a separator between two groups. */
export type ActionRow =
  | {
      readonly type: 'item'
      /** The item's words, which the status line repeats when the item is chosen. */
      readonly label: string
      /** The shortcut shown at the end of the item. */
      readonly shortcut: string
      /** Whether the item is switched off, so that it is dimmed and cannot be chosen. */
      readonly isDisabled: boolean
    }
  | { readonly type: 'separator'; readonly key: string }

/** The rows of the File menu. */
export const FILE_ROWS: readonly ActionRow[] = [
  { type: 'item', label: 'New note', shortcut: 'Ctrl+N', isDisabled: false },
  { type: 'item', label: 'Save', shortcut: 'Ctrl+S', isDisabled: false },
  { type: 'separator', key: 'file-end' },
  { type: 'item', label: 'Close note', shortcut: 'Ctrl+W', isDisabled: false },
]

/** The rows of the Edit menu: Undo and Redo are switched off, because nothing has been changed yet. */
export const EDIT_ROWS: readonly ActionRow[] = [
  { type: 'item', label: 'Undo', shortcut: 'Ctrl+Z', isDisabled: true },
  { type: 'item', label: 'Redo', shortcut: 'Ctrl+Y', isDisabled: true },
  { type: 'separator', key: 'edit-clipboard' },
  { type: 'item', label: 'Cut', shortcut: 'Ctrl+X', isDisabled: false },
  { type: 'item', label: 'Copy', shortcut: 'Ctrl+C', isDisabled: false },
  { type: 'item', label: 'Paste', shortcut: 'Ctrl+V', isDisabled: false },
]

/** What the menu bar's window remembers. */
export interface MenuBarState {
  /** Whether the checkbox item "Show ruler" is ticked. */
  readonly showRuler: boolean
  /** The radio item of the text size that is chosen. */
  readonly textSize: TextSize
  /** The sentence the status line shows: what the last choice did. */
  readonly message: string
}

/** What a reader can do in the menus. */
export type MenuBarEvent =
  | { readonly type: 'choose'; readonly label: string }
  | { readonly type: 'ruler'; readonly checked: boolean }
  | { readonly type: 'size'; readonly textSize: TextSize }

/** The sentence the status line starts with, before anything is chosen. */
const FIRST_MESSAGE = 'Nothing chosen yet.'

/**
 * Gives the state the window starts in.
 *
 * @returns The ruler hidden, the text medium, and the first message.
 *
 * @example
 * ```ts
 * initialMenuBarState() // => { showRuler: false, textSize: 'medium', message: 'Nothing chosen yet.' }
 * ```
 */
export function initialMenuBarState(): MenuBarState {
  return { showRuler: false, textSize: 'medium', message: FIRST_MESSAGE }
}

/**
 * Tells whether a value that Base UI hands over is one of the text sizes. The radio group reports its value as an unknown
 * type, so the specimen asks before it believes it.
 *
 * @param value - What the radio group reported.
 * @returns Whether it is `small`, `medium` or `large`.
 *
 * @example
 * ```ts
 * isTextSize('large') // => true
 * isTextSize('huge') // => false
 * ```
 */
export function isTextSize(value: unknown): value is TextSize {
  return TEXT_SIZES.some((choice) => choice.value === value)
}

/**
 * Finds the words of a text size.
 *
 * @param textSize - The size.
 * @returns The size's label, such as `Large`.
 *
 * @example
 * ```ts
 * labelOfTextSize('large') // => 'Large'
 * ```
 */
export function labelOfTextSize(textSize: TextSize): string {
  return TEXT_SIZES.find((choice) => choice.value === textSize)?.label ?? ''
}

/**
 * Finds the class that sets the note's text to a size.
 *
 * @param textSize - The size.
 * @returns A Tailwind text-size class.
 *
 * @example
 * ```ts
 * textClassOf('large') // => 'text-xl'
 * ```
 */
export function textClassOf(textSize: TextSize): string {
  return TEXT_SIZES.find((choice) => choice.value === textSize)?.textClass ?? ''
}

/**
 * Applies what a reader did in the menus to the window.
 *
 * The specimen's `useReducer` calls it for each choice: an item that acts closes its menu and says so, a checkbox or a
 * radio item changes a setting and leaves its menu open.
 *
 * @param state - The window now.
 * @param event - What the reader did.
 * @returns The window after it.
 *
 * @example
 * ```ts
 * menuBarReducer(initialMenuBarState(), { type: 'ruler', checked: true }).showRuler // => true
 * ```
 */
export function menuBarReducer(
  state: MenuBarState,
  event: MenuBarEvent,
): MenuBarState {
  // An item that acts closes its menu
  if (event.type === 'choose') {
    return { ...state, message: `Chose ${event.label}. The menu closed.` }
  }
  // The ruler checkbox shows or hides the ruler above the note
  if (event.type === 'ruler') {
    return {
      ...state,
      showRuler: event.checked,
      message: `The ruler is ${event.checked ? 'shown' : 'hidden'}. The menu stayed open.`,
    }
  }
  return {
    ...state,
    textSize: event.textSize,
    message: `The text is ${labelOfTextSize(event.textSize).toLowerCase()}. The menu stayed open.`,
  }
}

/**
 * Writes every sentence the status line can say: the first one, and what each choice of the three menus writes, through
 * {@link menuBarReducer} itself, so that no sentence is typed twice. The status line keeps the room of the longest of
 * them from the start, so that a choice that writes a longer one moves nothing below the line on a phone (#657).
 *
 * @returns The sentences, the first one first.
 *
 * @example
 * ```ts
 * everyMessage()[1] // => 'Chose New note. The menu closed.'
 * ```
 */
export function everyMessage(): readonly string[] {
  const start = initialMenuBarState()
  // Every item that acts, from both menus of items; a separator writes nothing
  const chosen = [...FILE_ROWS, ...EDIT_ROWS].flatMap((row) =>
    row.type === 'item'
      ? [menuBarReducer(start, { type: 'choose', label: row.label }).message]
      : [],
  )
  const ruler = [true, false].map(
    (checked) => menuBarReducer(start, { type: 'ruler', checked }).message,
  )
  const sizes = TEXT_SIZES.map(
    (size) =>
      menuBarReducer(start, { type: 'size', textSize: size.value }).message,
  )
  return [start.message, ...chosen, ...ruler, ...sizes]
}

/**
 * Who lit the item that stands highlighted: the keys (an arrow, a typed letter, the opening of a menu by the keyboard) or
 * the pointer (a mouse, a pen or a finger). The fill of the highlight is both's; the outline inside it is the keys' alone.
 */
export type LitBy = 'keys' | 'pointer'
