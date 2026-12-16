import { countWords } from '../../lib/count-words.ts'

/** How long the made-up server takes to save a value, so that the saving state can be seen. */
export const SAVE_DELAY_MS = 900

/** How long the Saved mark stays after a save, before the row is plain again. */
export const SAVED_FLASH_MS = 2500

/** Where one value stands: shown as text, being typed, being saved, or just saved. */
type EditPhase = 'reading' | 'editing' | 'saving' | 'saved'

/** The rules of one value. */
export interface EditRules {
  /** Whether the value may not be empty. */
  readonly isRequired: boolean
  /** The most characters the value holds. */
  readonly maxLength: number
  /** What the label calls the value in a sentence: `project name`. */
  readonly noun: string
}

/** What the specimen remembers about one value. */
export interface EditState {
  /** Whether the row shows the text, the input, the saving input or the saved text. */
  readonly phase: EditPhase
  /** The value that was last saved: what the read view shows. */
  readonly saved: string
  /** What the input holds while the reader types. */
  readonly draft: string
  /** What is wrong with the draft, shown in the place of the hint under the input; `null` when nothing is. */
  readonly error: string | null
  /** The sentence the polite status line says: one of {@link statusSentencesOf}. */
  readonly message: string
}

/** What a reader or the server can do. */
export type EditEvent =
  | { readonly type: 'begin' }
  | { readonly type: 'change'; readonly draft: string }
  | { readonly type: 'commit' }
  | { readonly type: 'cancel' }
  | { readonly type: 'save-finished' }
  | { readonly type: 'flash-ended' }

/**
 * Gives every sentence the status line of a value says, by the step it reports. The reducer writes one of them at each
 * step, and the row keeps the room of the longest from the start, so that no step moves what lies under the row.
 *
 * {@link editReducer} and {@link initialEditState} take their sentences from it; {@link InlineEditRow} hands all of them
 * to the line's reserve.
 *
 * @param noun - What the label calls the value in a sentence: `project name`.
 * @returns The sentence of each step.
 *
 * @example
 * ```ts
 * statusSentencesOf('note').saved // => 'The note is saved.'
 * ```
 */
export function statusSentencesOf(
  noun: string,
): Readonly<
  Record<
    'showing' | 'editing' | 'unchanged' | 'saving' | 'cancelled' | 'saved',
    string
  >
> {
  return {
    showing: `Showing the ${noun}.`,
    editing: `Editing the ${noun}.`,
    unchanged: `No change to the ${noun}.`,
    saving: 'Saving…',
    cancelled: 'Edit cancelled. Nothing changed.',
    saved: `The ${noun} is saved.`,
  }
}

/**
 * Gives the state of a row that shows a saved value.
 *
 * @param saved - The value the row starts with.
 * @param noun - What the label calls the value, for the status line.
 * @returns A row at rest.
 *
 * @example
 * ```ts
 * initialEditState('Harbour Cup', 'project name').phase // => 'reading'
 * ```
 */
export function initialEditState(saved: string, noun: string): EditState {
  return {
    phase: 'reading',
    saved,
    draft: saved,
    error: null,
    message: statusSentencesOf(noun).showing,
  }
}

/**
 * Gives every sentence {@link judgeDraft} can say about a value, so that the place under the input keeps the room of the
 * longest error before one comes. It asks the judge itself, about an empty draft and a draft one character too long, so
 * the list never parts from what the judge says.
 *
 * {@link InlineEditRow} hands them to the reserve of the line under the input.
 *
 * @param rules - The rules of the value.
 * @returns The sentences, without the word "Error:" that the line puts in front.
 *
 * @example
 * ```ts
 * errorSentencesOf({ isRequired: false, maxLength: 80, noun: 'note' }) // => ['Keep the note to 80 characters or fewer.']
 * ```
 */
export function errorSentencesOf(rules: EditRules): string[] {
  return [
    judgeDraft('', rules),
    judgeDraft('x'.repeat(rules.maxLength + 1), rules),
  ].filter((sentence) => sentence !== null)
}

/**
 * Judges a draft against the rules of its value.
 *
 * {@link editReducer} calls it when the reader commits; the page calls nothing else to judge.
 *
 * @param draft - What the input holds.
 * @param rules - The rules of the value.
 * @returns The sentence that says what to do, or `null` when the draft may be saved.
 *
 * @example
 * ```ts
 * judgeDraft('  ', { isRequired: true, maxLength: 40, noun: 'project name' }) // => 'Enter a project name. It cannot be empty.'
 * ```
 */
export function judgeDraft(draft: string, rules: EditRules): string | null {
  const trimmed = draft.trim()
  // A required value may not be left empty
  if (rules.isRequired && trimmed === '') {
    return `Enter a ${rules.noun}. It cannot be empty.`
  }
  // A value past its length is refused, not cut
  if (trimmed.length > rules.maxLength) {
    return `Keep the ${rules.noun} to ${countWords(rules.maxLength, 'character', 'characters')} or fewer.`
  }
  return null
}

/**
 * Moves one value on by one thing that happened.
 *
 * Commit judges the draft: a wrong one stays in the input with its error (the status line goes on saying that the value
 * is being edited, since the error line says what is wrong), one equal to the saved value changes nothing and saves
 * nothing, and any other goes to the server. Cancel throws the draft away. The page's `useReducer` runs it for each row,
 * and its timers send `save-finished` and `flash-ended`.
 *
 * @param state - The state before.
 * @param event - What happened.
 * @param rules - The rules of the value.
 * @returns The state after.
 *
 * @example
 * ```ts
 * editReducer(initialEditState('Harbour Cup', 'project name'), { type: 'begin' }, rules).phase // => 'editing'
 * ```
 */
export function editReducer(
  state: EditState,
  event: EditEvent,
  rules: EditRules,
): EditState {
  const sentences = statusSentencesOf(rules.noun)
  // Each thing that can happen moves the value its own way
  switch (event.type) {
    case 'begin':
      return {
        ...state,
        phase: 'editing',
        draft: state.saved,
        error: null,
        message: sentences.editing,
      }
    case 'change':
      // Typing again takes the old complaint away: it was about the old draft
      return { ...state, draft: event.draft, error: null }
    case 'commit': {
      // Only an input that is open can be committed
      if (state.phase !== 'editing') {
        return state
      }
      const error = judgeDraft(state.draft, rules)
      // A wrong draft stays open with its error, which the line under the input says
      if (error !== null) {
        return { ...state, error }
      }
      const trimmed = state.draft.trim()
      // A draft equal to the saved value is not worth a trip to the server
      if (trimmed === state.saved) {
        return {
          ...state,
          phase: 'reading',
          draft: state.saved,
          message: sentences.unchanged,
        }
      }
      return {
        ...state,
        phase: 'saving',
        draft: trimmed,
        message: sentences.saving,
      }
    }
    case 'cancel':
      // Only an input that is open can be cancelled
      if (state.phase !== 'editing') {
        return state
      }
      return {
        ...state,
        phase: 'reading',
        draft: state.saved,
        error: null,
        message: sentences.cancelled,
      }
    case 'save-finished':
      return {
        ...state,
        phase: 'saved',
        saved: state.draft,
        message: sentences.saved,
      }
    case 'flash-ended':
      return state.phase === 'saved' ? { ...state, phase: 'reading' } : state
  }
}

/**
 * Binds {@link editReducer} to the rules of one value, so that it fits the two-argument shape `useReducer` takes.
 *
 * The page calls it once for each row, at the top of its file, so that each row's reducer keeps one identity.
 *
 * @param rules - The rules of the value.
 * @returns A reducer of {@link EditState} and {@link EditEvent}.
 *
 * @example
 * ```ts
 * const reducer = createEditReducer({ isRequired: true, maxLength: 40, noun: 'project name' })
 * reducer(initialEditState('Harbour Cup', 'project name'), { type: 'begin' }).phase // => 'editing'
 * ```
 */
export function createEditReducer(
  rules: EditRules,
): (state: EditState, event: EditEvent) => EditState {
  return (state, event) => editReducer(state, event, rules)
}
