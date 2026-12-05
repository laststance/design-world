/** The sizes the note's text can take, as the radio items of the Text size submenu list them. */
type TextSize = 'small' | 'medium' | 'large'

/** One size, as the radio items list it. */
interface SizeChoice {
  /** The value the radio group holds. */
  readonly value: TextSize
  /** The words of the radio item. */
  readonly label: string
}

/** The three sizes, in the order the submenu lists them. */
export const SIZE_CHOICES: readonly SizeChoice[] = [
  { value: 'small', label: 'Small' },
  { value: 'medium', label: 'Medium' },
  { value: 'large', label: 'Large' },
]

/** The three lines of the made-up note the menu works on. The second is long, so that Word wrap has something to wrap. */
const NOTE_LINES: readonly string[] = [
  'Pack the lantern and the blue notebook.',
  'Call the harbour office about the 9:40 ferry, ask whether the dog may ride on the open deck, and book the return for Sunday evening.',
  'Water the ferns before leaving.',
]

/** The sentence the status line starts with, before anything is chosen. */
const FIRST_MESSAGE = 'Nothing chosen yet.'

/** What the menu's commands remember. */
export interface EditorState {
  /** The lines of the note now. */
  readonly lines: readonly string[]
  /** The line that Cut or Copy last took, or `null` while the clipboard is empty (which switches Paste off). */
  readonly clipboard: string | null
  /** The versions of the note that Undo goes back to, the latest last. */
  readonly past: readonly (readonly string[])[]
  /** The versions of the note that Redo goes forward to, the next last. */
  readonly future: readonly (readonly string[])[]
  /** Whether the Word wrap checkbox item is ticked. */
  readonly isWrapped: boolean
  /** The radio item of Text size that is chosen. */
  readonly size: TextSize
  /** The sentence the status line shows: what the last choice did. */
  readonly message: string
}

/** What a reader can choose in the menu. */
export type EditorEvent =
  | { readonly type: 'undo' }
  | { readonly type: 'redo' }
  | { readonly type: 'cut' }
  | { readonly type: 'copy' }
  | { readonly type: 'paste' }
  | { readonly type: 'clear' }
  | { readonly type: 'find'; readonly label: string }
  | { readonly type: 'wrap'; readonly checked: boolean }
  | { readonly type: 'size'; readonly size: TextSize }

/**
 * Gives the state the menu starts in: the note whole, nothing on the clipboard, nothing to undo or redo, Word wrap on and
 * the medium size.
 *
 * The specimen calls it once when it mounts.
 *
 * @returns The starting state.
 *
 * @example
 * ```ts
 * initialEditorState().lines.length // => 3
 * ```
 */
export function initialEditorState(): EditorState {
  return {
    lines: NOTE_LINES,
    clipboard: null,
    past: [],
    future: [],
    isWrapped: true,
    size: 'medium',
    message: FIRST_MESSAGE,
  }
}

/**
 * Tells whether the radio group's value, which Base UI reports untyped, is one of the sizes.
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
  return SIZE_CHOICES.some((choice) => choice.value === value)
}

/**
 * Tells which commands of the menu can run now. An item the note cannot take is shown off: it stays in the menu, dim, and
 * the arrow keys still stop on it.
 *
 * The specimen calls it on every render to set `disabled` on the items.
 *
 * @param state - What the menu's commands remember.
 * @returns For each command that depends on the note, whether it can run.
 *
 * @example
 * ```ts
 * availabilityOf(initialEditorState()) // => { undo: false, redo: false, cut: true, copy: true, paste: false, clear: true }
 * ```
 */
export function availabilityOf(
  state: EditorState,
): Readonly<
  Record<'undo' | 'redo' | 'cut' | 'copy' | 'paste' | 'clear', boolean>
> {
  const hasLines = state.lines.length > 0
  return {
    undo: state.past.length > 0,
    redo: state.future.length > 0,
    cut: hasLines,
    copy: hasLines,
    paste: state.clipboard !== null,
    clear: hasLines,
  }
}

/**
 * Makes the state that follows a change of the note: the old note goes onto the undo pile, and the redo pile is emptied,
 * as a text editor does.
 *
 * @param state - The state before.
 * @param lines - The note after the change.
 * @returns The state with the new note and the piles updated.
 */
function withNewNote(
  state: EditorState,
  lines: readonly string[],
): EditorState {
  return { ...state, lines, past: [...state.past, state.lines], future: [] }
}

/** The events that take the note back or forward in its history. */
type HistoryEvent = Extract<EditorEvent, { readonly type: 'undo' | 'redo' }>

/** The events that move a line of the note to or from the clipboard, or wipe the note. */
type NoteEvent = Extract<
  EditorEvent,
  { readonly type: 'cut' | 'copy' | 'paste' | 'clear' }
>

/**
 * Takes the note back to the version before the last change (Undo) or forward again (Redo). With nothing to go back to
 * or forward to the item is off and a press changes nothing.
 *
 * @param state - The state before.
 * @param event - Undo or Redo.
 * @returns The state after.
 */
function stepHistory(state: EditorState, event: HistoryEvent): EditorState {
  const isUndo = event.type === 'undo'
  const target = isUndo ? state.past.at(-1) : state.future.at(-1)
  // With nothing to go back to or forward to, the item is off
  if (target === undefined) {
    return state
  }
  return {
    ...state,
    lines: target,
    past: isUndo ? state.past.slice(0, -1) : [...state.past, state.lines],
    future: isUndo ? [...state.future, state.lines] : state.future.slice(0, -1),
    message: isUndo
      ? 'Undid the last change. The menu closed.'
      : 'Redid the change. The menu closed.',
  }
}

/**
 * Cuts or copies the last line, pastes the clipboard line at the end, or clears the note. A command the note cannot take
 * (Cut with no line left, Paste with an empty clipboard) is off and changes nothing.
 *
 * @param state - The state before.
 * @param event - Cut, Copy, Paste or Clear.
 * @returns The state after.
 */
function changeNote(state: EditorState, event: NoteEvent): EditorState {
  const last = state.lines.at(-1)
  // One case for each command that changes the note
  switch (event.type) {
    case 'cut':
      return last === undefined
        ? state
        : {
            ...withNewNote(state, state.lines.slice(0, -1)),
            clipboard: last,
            message: 'Cut the last line to the clipboard. The menu closed.',
          }
    case 'copy':
      return last === undefined
        ? state
        : {
            ...state,
            clipboard: last,
            message: 'Copied the last line. The menu closed.',
          }
    case 'paste':
      return state.clipboard === null
        ? state
        : {
            ...withNewNote(state, [...state.lines, state.clipboard]),
            message: 'Pasted the line at the end. The menu closed.',
          }
    case 'clear':
      return last === undefined
        ? state
        : {
            ...withNewNote(state, []),
            message: 'Cleared the note. Undo brings it back. The menu closed.',
          }
  }
}

/**
 * The menu's reducer: Undo, Redo, Cut, Copy, Paste and Clear note change the note, the clipboard or the piles and close
 * the menu; the Find items only say what they would do; the Word wrap checkbox and the Text size radio items change a
 * setting and keep the menu open. A command the note cannot take (an Undo with nothing to undo) changes nothing.
 *
 * `useReducer` in the specimen calls it for every choice.
 *
 * @param state - The state before the choice.
 * @param event - What the reader chose.
 * @returns The state after it.
 *
 * @example
 * ```ts
 * editorReducer(initialEditorState(), { type: 'cut' }).clipboard // => 'Water the ferns before leaving.'
 * ```
 */
export function editorReducer(
  state: EditorState,
  event: EditorEvent,
): EditorState {
  // One case for each kind of choice
  switch (event.type) {
    case 'undo':
    case 'redo':
      return stepHistory(state, event)
    case 'cut':
    case 'copy':
    case 'paste':
    case 'clear':
      return changeNote(state, event)
    case 'find':
      return {
        ...state,
        message: `${event.label}: the find box would open here. The menu closed.`,
      }
    case 'wrap':
      return {
        ...state,
        isWrapped: event.checked,
        message: `Word wrap is ${event.checked ? 'on' : 'off'}. The menu stayed open.`,
      }
    case 'size':
      return {
        ...state,
        size: event.size,
        message: `Text size is ${event.size}. The menu stayed open.`,
      }
  }
}
