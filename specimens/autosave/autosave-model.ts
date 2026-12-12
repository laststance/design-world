/**
 * The rules of an autosaving note, with no DOM and no clock in them: which of the four states the note is in, what the
 * status line says about each, what a press or a tick of the timer does, and what a failed save keeps. The specimen's
 * component draws what these functions return and owns the timers.
 */

/** One of the four states of the note, which the status line says in words. */
export type SavePhase = 'saved' | 'unsaved' | 'saving' | 'failed'

/**
 * The four states in the order the page names them. The status dot stacks one shape for each, in this order, and the key
 * lists them in it.
 */
export const SAVE_PHASES: readonly SavePhase[] = [
  'saved',
  'unsaved',
  'saving',
  'failed',
]

/** The name of each state, as the page shows it. */
export const PHASE_NAMES: Readonly<Record<SavePhase, string>> = {
  saved: 'Saved',
  unsaved: 'Unsaved',
  saving: 'Saving',
  failed: 'Not saved',
}

/** How long the note waits after the last key before it saves, in ms: a short debounce. */
export const AUTOSAVE_DELAY_MS = 1200

/** How long a made-up save takes, in ms. */
export const SAVE_DURATION_MS = 900

/** The words the note starts with. */
const STARTING_TEXT =
  'Pack the tent, two stoves and the long rope. Leave at six.'

/** Everything the note's rules know. */
export interface NoteState {
  /** The words in the box. */
  readonly text: string
  /** The words the last save kept. */
  readonly savedText: string
  /** The words a save in flight was sent with; empty when no save is in flight. */
  readonly sentText: string
  /** The state the note is in. */
  readonly phase: SavePhase
  /** How many saves have succeeded, which is the number the status line quotes. */
  readonly version: number
  /** Whether the connection is up: a save made while it is down fails. */
  readonly isOnline: boolean
}

/** What can happen to the note. */
export type NoteAction =
  | { readonly type: 'edit'; readonly text: string }
  | { readonly type: 'saveStarted' }
  | { readonly type: 'saveFinished' }
  | { readonly type: 'connection'; readonly isOnline: boolean }
  | { readonly type: 'retry' }

/**
 * Builds the state the note starts in: saved, online, version 1, with the starting words.
 *
 * The specimen's reducer starts from it.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialNoteState().phase // => 'saved'
 * ```
 */
export function initialNoteState(): NoteState {
  return {
    text: STARTING_TEXT,
    savedText: STARTING_TEXT,
    sentText: '',
    phase: 'saved',
    version: 1,
    isOnline: true,
  }
}

/**
 * Says what the status line reads: the one honest sentence on where the note stands, as far as the app knows right now.
 *
 * The component draws it in a polite live region, beside the state's name.
 *
 * @param state - The state.
 * @returns The sentence, which names the version after a save and says the work is kept after a failure.
 *
 * @example
 * ```ts
 * statusLine(initialNoteState()) // => 'All changes saved. Version 1.'
 * ```
 */
export function statusLine(state: NoteState): string {
  // Each state has a sentence of its own
  switch (state.phase) {
    // Typing has begun and the save has not started yet
    case 'unsaved':
      return 'Unsaved changes. Saving after you stop typing.'
    // A save is on its way
    case 'saving':
      return 'Saving.'
    // The save failed, and the failure is the thing the reader must not miss
    case 'failed':
      return 'Not saved. You are offline. Your changes are kept here.'
    // The note is as the last save left it
    case 'saved':
      return `All changes saved. Version ${state.version}.`
  }
}

/**
 * The reducer of the note: typing, the two ticks of the save, a change of connection and the Retry button.
 *
 * The specimen's component hands it to `useReducer` and dispatches `saveStarted` and `saveFinished` from its timers.
 *
 * @param state - The state before the event.
 * @param action - What happened.
 * @returns The state after it.
 *
 * @example
 * ```ts
 * noteReducer(initialNoteState(), { type: 'edit', text: 'Pack the tent.' }).phase // => 'unsaved'
 * ```
 */
export function noteReducer(state: NoteState, action: NoteAction): NoteState {
  // Each event moves the note one step
  switch (action.type) {
    // Typing makes the note unsaved unless the words are the saved ones again
    case 'edit': {
      const isSameAsSaved = action.text === state.savedText
      return {
        ...state,
        text: action.text,
        phase: isSameAsSaved && state.phase !== 'saving' ? 'saved' : 'unsaved',
      }
    }
    // The debounce ran out: the words in the box are sent
    case 'saveStarted':
      return { ...state, phase: 'saving', sentText: state.text }
    // The made-up save came back: it kept the words it was sent, or it failed
    case 'saveFinished': {
      // A save made while the connection is down fails, and keeps nothing
      if (!state.isOnline) {
        return { ...state, phase: 'failed', sentText: '' }
      }
      return {
        ...state,
        savedText: state.sentText,
        sentText: '',
        version: state.version + 1,
        phase: state.text === state.sentText ? 'saved' : 'unsaved',
      }
    }
    // The connection changed; a note that failed tries again once it is back, and keeps its words either way
    case 'connection':
      return {
        ...state,
        isOnline: action.isOnline,
        phase:
          action.isOnline && state.phase === 'failed' ? 'unsaved' : state.phase,
      }
    // Retry sends the words at once, without waiting for the debounce
    case 'retry':
      return { ...state, phase: 'saving', sentText: state.text }
  }
}
