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
  /** What is wrong with the draft, shown beside the input; `null` when nothing is. */
  readonly error: string | null
  /** The sentence the polite status line says. */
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
    message: `Showing the ${noun}.`,
  }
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
    return `Keep the ${rules.noun} to ${String(rules.maxLength)} characters or fewer.`
  }
  return null
}

/**
 * Moves one value on by one thing that happened.
 *
 * Commit judges the draft: a wrong one stays in the input with its error, one equal to the saved value changes nothing
 * and saves nothing, and any other goes to the server. Cancel throws the draft away. The page's `useReducer` runs it for
 * each row, and its timers send `save-finished` and `flash-ended`.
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
  // Each thing that can happen moves the value its own way
  switch (event.type) {
    case 'begin':
      return {
        ...state,
        phase: 'editing',
        draft: state.saved,
        error: null,
        message: `Editing the ${rules.noun}. Enter saves, Escape cancels.`,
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
      // A wrong draft stays open with its error
      if (error !== null) {
        return { ...state, error, message: error }
      }
      const trimmed = state.draft.trim()
      // A draft equal to the saved value is not worth a trip to the server
      if (trimmed === state.saved) {
        return {
          ...state,
          phase: 'reading',
          draft: state.saved,
          message: `No change to the ${rules.noun}.`,
        }
      }
      return {
        ...state,
        phase: 'saving',
        draft: trimmed,
        message: 'Saving…',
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
        message: `Edit cancelled. The ${rules.noun} is unchanged.`,
      }
    case 'save-finished':
      return {
        ...state,
        phase: 'saved',
        saved: state.draft,
        message: `The ${rules.noun} is saved.`,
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
