/** What the strip's page says in its note line: the last thing the reader did that has words to go with it. */
type StripNote =
  | 'none'
  | 'link'
  | 'closed'
  | 'shown-again'
  | 'reloaded-closed'
  | 'reloaded-open'

/** Everything the legal strip's page remembers. */
interface StripState {
  /** Whether the reader closed the strip and the page keeps that choice, as a product keeps it in the browser's storage. */
  readonly isRemembered: boolean
  /** How many times the page was loaded: a reload starts the page again, and only the remembered choice survives it. */
  readonly loadCount: number
  /** The last thing worth a line of words. */
  readonly note: StripNote
}

/** What the reader can do on the strip's page. */
type StripAction =
  | { readonly type: 'close' }
  | { readonly type: 'show-again' }
  | { readonly type: 'reload' }
  | { readonly type: 'link' }

/** The words of each note, in the order the page can say them. */
const NOTE_WORDS: Readonly<Record<StripNote, string>> = {
  none: '',
  link: 'The page stays where it is. A real link opens that document.',
  closed:
    'The strip is closed, and the choice is remembered: a new visit does not bring it back.',
  'shown-again': 'The strip is back, and the choice is forgotten.',
  'reloaded-closed':
    'Loaded again. The strip stays closed, because the choice was remembered.',
  'reloaded-open':
    'Loaded again. The strip is there, because nobody closed it.',
}

/** Every sentence the note line can say, so that the line keeps the room of the longest at the width the page has. */
export const NOTE_SENTENCES: readonly string[] = Object.values(
  NOTE_WORDS,
).filter((words) => words !== '')

/**
 * Makes the state the legal strip's page starts in.
 *
 * The specimen calls it once, with the state the stage or the address asks for.
 *
 * @param initialState - `open` starts with the strip shown, `closed` with the strip closed and remembered.
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialStripState('closed') // => { isRemembered: true, loadCount: 1, note: 'none' }
 * ```
 */
export function initialStripState(initialState: 'open' | 'closed'): StripState {
  return { isRemembered: initialState === 'closed', loadCount: 1, note: 'none' }
}

/**
 * Moves the page from one state to the next when the reader acts.
 *
 * The specimen's reducer: closing remembers the choice, showing again forgets it, and a reload counts one more load
 * while the remembered choice stays as it was.
 *
 * @param state - The state before the action.
 * @param action - What the reader did.
 * @returns The state after it.
 *
 * @example
 * ```ts
 * stripReducer(initialStripState('open'), { type: 'close' }).isRemembered // => true
 * ```
 */
export function stripReducer(
  state: StripState,
  action: StripAction,
): StripState {
  // Each action has its own next state
  switch (action.type) {
    case 'close':
      return { ...state, isRemembered: true, note: 'closed' }
    case 'show-again':
      return { ...state, isRemembered: false, note: 'shown-again' }
    case 'reload':
      return {
        ...state,
        loadCount: state.loadCount + 1,
        note: state.isRemembered ? 'reloaded-closed' : 'reloaded-open',
      }
    case 'link':
      return { ...state, note: 'link' }
  }
}

/**
 * Says the note of a state in words.
 *
 * @param note - The note.
 * @returns A sentence, or an empty string for no note.
 *
 * @example
 * ```ts
 * noteWords('shown-again') // => 'The strip is back, and the choice is forgotten.'
 * ```
 */
export function noteWords(note: StripNote): string {
  return NOTE_WORDS[note]
}
