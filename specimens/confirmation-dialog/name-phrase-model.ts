/**
 * The rules of the delete confirmation that waits for a typed name and a typed phrase: when the Delete button is on,
 * what a press on it does, what happens when the pretend server answers or fails, and what the page's status line says.
 * Pure TypeScript with no DOM, so that every rule is tested without a browser; the specimen's components only draw
 * what {@link namePhraseReducer} has decided.
 *
 * The design it follows keeps what the reader typed through the whole work and says what is happening. A confirmation
 * that empties its fields and dims its button with no word, and does so for a minute, is the fault this specimen
 * names and avoids.
 */

/** The made-up project the dialog is about. */
export const PROJECT_NAME = 'ledger-notes'

/** The phrase the reader types to verify, which every project's confirmation shares. */
export const CONFIRM_PHRASE = 'delete my project'

/** Where the confirmation stands: waiting for the reader, working, failed, or done. */
type Phase = 'idle' | 'working' | 'failed' | 'deleted'

/** Everything the confirmation's rules know. */
export interface NamePhraseState {
  /** Whether the dialog is open. */
  readonly isOpen: boolean
  /** What the reader typed in the name field. */
  readonly typedName: string
  /** What the reader typed in the phrase field. */
  readonly typedPhrase: string
  /** Where the confirmation stands. */
  readonly phase: Phase
  /** Whether the pretend server will fail the next delete: the page's switch, so that the failed state can be reached. */
  readonly shouldFail: boolean
  /** The sentence of the page's status line: what the last press did. */
  readonly message: string
}

/** What the reader and the pretend server can do to the confirmation. */
type NamePhraseAction =
  | { readonly type: 'open' }
  | { readonly type: 'cancel' }
  | { readonly type: 'name'; readonly text: string }
  | { readonly type: 'phrase'; readonly text: string }
  | { readonly type: 'confirm' }
  | { readonly type: 'answer' }
  | { readonly type: 'fail-next'; readonly shouldFail: boolean }
  | { readonly type: 'restore' }

/**
 * Makes the state the specimen starts in.
 *
 * @param isOpen - Whether the specimen starts with the dialog open (the variant's `open` still state).
 * @returns The first state: the project exists and nothing is typed.
 *
 * @example
 * ```ts
 * initialNamePhraseState(true).isOpen // => true
 * ```
 */
export function initialNamePhraseState(isOpen: boolean): NamePhraseState {
  return {
    isOpen,
    typedName: '',
    typedPhrase: '',
    phase: 'idle',
    shouldFail: false,
    message: isOpen ? 'The confirmation is open.' : 'Nothing yet.',
  }
}

/**
 * Tells whether both fields hold exactly what they ask for. The match is exact: a capital letter or a space off is no
 * match, so that a name typed from memory cannot delete a project by a near miss.
 *
 * @param state - The confirmation's state.
 * @returns `true` when the name and the phrase are both right.
 *
 * @example
 * ```ts
 * isGateMet({ ...initialNamePhraseState(true), typedName: 'ledger-notes', typedPhrase: 'delete my project' }) // => true
 * ```
 */
export function isGateMet(state: NamePhraseState): boolean {
  return (
    state.typedName === PROJECT_NAME && state.typedPhrase === CONFIRM_PHRASE
  )
}

/**
 * Says in words what turns the Delete button on, or that it is on, for the line under the fields.
 *
 * @param state - The confirmation's state.
 * @returns A sentence that names what is still wrong, or says that Delete is ready.
 *
 * @example
 * ```ts
 * gateLineOf(initialNamePhraseState(true)) // => 'Delete stays off until the name and the phrase are both typed exactly.'
 * ```
 */
export function gateLineOf(state: NamePhraseState): string {
  const isNameRight = state.typedName === PROJECT_NAME
  const isPhraseRight = state.typedPhrase === CONFIRM_PHRASE
  // Both right: the button is on
  if (isNameRight && isPhraseRight) {
    return 'Both match. Delete is on.'
  }
  // One right: say which one is still wrong
  if (isNameRight || isPhraseRight) {
    return `The ${isNameRight ? 'phrase' : 'name'} does not match yet. Delete stays off.`
  }
  return 'Delete stays off until the name and the phrase are both typed exactly.'
}

/**
 * Applies what the reader or the pretend server did to the confirmation.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after. A press that cannot apply (typing while the work runs, a confirm before the gate is met) leaves the state as it was.
 *
 * @example
 * ```ts
 * namePhraseReducer(initialNamePhraseState(true), { type: 'confirm' }).phase // => 'idle'
 * ```
 */
export function namePhraseReducer(
  state: NamePhraseState,
  action: NamePhraseAction,
): NamePhraseState {
  // While the work runs, the only thing that can happen is its answer
  if (state.phase === 'working' && action.type !== 'answer') {
    return state
  }
  // Each kind of action has its own rule
  switch (action.type) {
    // Every opening starts clean: nothing typed earlier stays to be deleted by a stray Enter
    case 'open':
      return {
        ...state,
        isOpen: true,
        typedName: '',
        typedPhrase: '',
        phase: 'idle',
        message: 'The confirmation is open.',
      }
    case 'cancel':
      return {
        ...state,
        isOpen: false,
        typedName: '',
        typedPhrase: '',
        phase: 'idle',
        message: `Cancelled. ${PROJECT_NAME} is untouched.`,
      }
    case 'name':
      return { ...state, typedName: action.text, phase: 'idle' }
    case 'phrase':
      return { ...state, typedPhrase: action.text, phase: 'idle' }
    // Only a met gate starts the work, and the typed words stay in their fields while it runs
    case 'confirm':
      return isGateMet(state) ? { ...state, phase: 'working' } : state
    // The pretend server answers: a failure keeps the dialog open with everything typed, a success closes it
    case 'answer':
      return state.shouldFail
        ? {
            ...state,
            phase: 'failed',
            message: `Could not delete ${PROJECT_NAME}.`,
          }
        : {
            ...state,
            isOpen: false,
            phase: 'deleted',
            typedName: '',
            typedPhrase: '',
            message: `${PROJECT_NAME} was deleted.`,
          }
    case 'fail-next':
      return { ...state, shouldFail: action.shouldFail }
    case 'restore':
      return {
        ...state,
        phase: 'idle',
        message: `${PROJECT_NAME} is back, as it was.`,
      }
  }
}
