/** The three outcomes a toast reports, each with its own colour, its own corner mark and its own words. */
export type ToastKind = 'success' | 'error' | 'warning'

/** How long an outlined toast stays on screen while nothing holds it, in milliseconds. */
export const OUTLINED_DURATION_MS = 6000

/** The toast on screen: its kind and a serial that tells it from the one before, so that a new one starts its time again. */
interface ShownToast {
  /** The outcome the toast reports. */
  readonly kind: ToastKind
  /** Which showing this is. */
  readonly serial: number
}

/** Everything the outlined toast's page remembers. */
interface OutlinedState {
  /** The outcome the next save will report (the reader chooses it, so that every look can be reached). */
  readonly choice: ToastKind
  /** The toast on screen, or `null` when none is. */
  readonly shown: ShownToast | null
  /** Whether the reader asked for messages to stay until they close them. */
  readonly isHeld: boolean
  /** How many toasts were shown so far. */
  readonly count: number
}

/** What the reader and the clock can do. */
type OutlinedAction =
  | { readonly type: 'choose'; readonly kind: ToastKind }
  | { readonly type: 'save' }
  | { readonly type: 'close' }
  | { readonly type: 'hold'; readonly isHeld: boolean }

/**
 * Makes the state the page starts in.
 *
 * @param initialState - `open` starts with a success toast on screen and messages held, so that the still has something
 * to show; `closed` starts with none.
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialOutlinedState('closed').shown // => null
 * ```
 */
export function initialOutlinedState(
  initialState: 'open' | 'closed',
): OutlinedState {
  const isOpen = initialState === 'open'
  return {
    choice: 'success',
    shown: isOpen ? { kind: 'success', serial: 1 } : null,
    isHeld: isOpen,
    count: isOpen ? 1 : 0,
  }
}

/**
 * Moves the page from one state to the next. A save shows the toast of the chosen outcome (and replaces the one on
 * screen), a close or the end of the time takes it away, and the hold box turns the timer off and on.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * outlinedReducer(initialOutlinedState('closed'), { type: 'save' }).shown // => { kind: 'success', serial: 1 }
 * ```
 */
export function outlinedReducer(
  state: OutlinedState,
  action: OutlinedAction,
): OutlinedState {
  // Each action has its own next state
  switch (action.type) {
    case 'choose':
      return { ...state, choice: action.kind }
    case 'save':
      return {
        ...state,
        shown: { kind: state.choice, serial: state.count + 1 },
        count: state.count + 1,
      }
    case 'close':
      return { ...state, shown: null }
    case 'hold':
      return { ...state, isHeld: action.isHeld }
  }
}

/** The words of each outcome: short, in the past tense, saying what happened. */
const WORDS: Readonly<Record<ToastKind, string>> = {
  success: 'Name was updated',
  error: 'Name could not be saved. Try again.',
  warning: 'Name saved, but it is very long.',
}

/**
 * Says what a toast of an outcome says.
 *
 * @param kind - The outcome.
 * @returns The sentence.
 *
 * @example
 * ```ts
 * toastWords('success') // => 'Name was updated'
 * ```
 */
export function toastWords(kind: ToastKind): string {
  return WORDS[kind]
}
