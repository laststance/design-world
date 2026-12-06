/**
 * The rules of the stepped welcome dialog: which step is on screen, what Next, Back, Skip, Escape and Get started do,
 * what the trigger says afterwards, and what the page's status line reports. Pure TypeScript with no DOM, so that every
 * rule is tested without a browser; the specimen's components only draw what {@link welcomeReducer} has decided.
 */

/** One step of the welcome: a heading and the few words under it. */
interface WelcomeStep {
  /** The step's id, unique in {@link WELCOME_STEPS}. */
  readonly id: string
  /** The step's heading, which takes focus when the step comes up. */
  readonly title: string
  /** What the step says, in a sentence or two. */
  readonly body: string
}

/** The steps of the welcome of a made-up household list. Nothing in them is a real product or a real feature. */
export const WELCOME_STEPS: readonly WelcomeStep[] = [
  {
    id: 'hello',
    title: 'Welcome to Pinewick',
    body: 'Pinewick keeps one shared shopping list for a household. This welcome has three short steps, and you can leave it at any one of them.',
  },
  {
    id: 'add',
    title: 'Add what has run out',
    body: 'Choose Add item, or press A, and type what is missing. Everyone in the household sees it as soon as you press Enter.',
  },
  {
    id: 'tick',
    title: 'Tick things off in the shop',
    body: 'A ticked item moves to Done and can be put back with one press. Nothing is deleted until the list is cleared.',
  },
]

/** How the welcome last ended: never opened, put away part-way, or finished. */
type WelcomeResult = 'new' | 'left' | 'finished'

/** Everything the welcome's rules know. */
interface WelcomeState {
  /** Whether the dialog is open. */
  readonly isOpen: boolean
  /** The index of the step on screen, or the one the reader left at. */
  readonly stepIndex: number
  /** How the welcome last ended, which the trigger's words and the status line tell. */
  readonly result: WelcomeResult
  /** How many times focus has had to move to the new step's heading; 0 until the reader's first press. */
  readonly focusRequest: number
  /** The sentence of the page's status line: what the last press did. */
  readonly message: string
}

/** What the reader can do to the welcome. */
type WelcomeAction =
  | { readonly type: 'open' }
  | { readonly type: 'next' }
  | { readonly type: 'back' }
  | { readonly type: 'close' }
  | { readonly type: 'finish' }

/** The index of the last step. */
const LAST_STEP = WELCOME_STEPS.length - 1

/**
 * Makes the state the welcome starts in.
 *
 * @param isOpen - Whether the specimen starts with the dialog open (the variant's `open` still state).
 * @returns The first state, on the first step.
 *
 * @example
 * ```ts
 * initialWelcomeState(true).isOpen // => true
 * ```
 */
export function initialWelcomeState(isOpen: boolean): WelcomeState {
  return {
    isOpen,
    stepIndex: 0,
    result: 'new',
    focusRequest: 0,
    message: isOpen ? 'The welcome is open at step 1 of 3.' : 'Nothing yet.',
  }
}

/**
 * Says which step the reader is on, in words, for the live line inside the dialog.
 *
 * @param stepIndex - The step's place in {@link WELCOME_STEPS}.
 * @returns For example `Step 2 of 3`.
 *
 * @example
 * ```ts
 * stepLabel(1) // => 'Step 2 of 3'
 * ```
 */
export function stepLabel(stepIndex: number): string {
  return `Step ${String(stepIndex + 1)} of ${String(WELCOME_STEPS.length)}`
}

/**
 * Says what the dialog's trigger reads: a welcome left part-way is resumed, any other is opened.
 *
 * @param state - The welcome's state.
 * @returns `Resume welcome` after the reader left part-way, `Open welcome` otherwise.
 *
 * @example
 * ```ts
 * triggerLabelOf({ ...initialWelcomeState(false), result: 'left', stepIndex: 1 }) // => 'Resume welcome'
 * ```
 */
export function triggerLabelOf(state: WelcomeState): string {
  return state.result === 'left' ? 'Resume welcome' : 'Open welcome'
}

/**
 * Moves to another step: the new step's heading takes focus and the status line names the step.
 *
 * @param state - The state before the move.
 * @param stepIndex - The step to go to.
 * @returns The state on the new step.
 */
function moveTo(state: WelcomeState, stepIndex: number): WelcomeState {
  return {
    ...state,
    stepIndex,
    focusRequest: state.focusRequest + 1,
    message: `${stepLabel(stepIndex)}: ${WELCOME_STEPS[stepIndex]?.title ?? ''}.`,
  }
}

/**
 * Applies what the reader did to the welcome.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after. Back on the first step and Next on the last leave the state as it was.
 *
 * @example
 * ```ts
 * welcomeReducer(initialWelcomeState(true), { type: 'next' }).stepIndex // => 1
 * ```
 */
export function welcomeReducer(
  state: WelcomeState,
  action: WelcomeAction,
): WelcomeState {
  // Each kind of action has its own rule
  switch (action.type) {
    // A finished welcome starts again from its first step; one left part-way is picked up where it stopped
    case 'open': {
      const stepIndex = state.result === 'finished' ? 0 : state.stepIndex
      return {
        ...state,
        isOpen: true,
        stepIndex,
        result: state.result === 'finished' ? 'new' : state.result,
        message: `The welcome is open at ${stepLabel(stepIndex).toLowerCase()}.`,
      }
    }
    case 'next':
      return state.stepIndex >= LAST_STEP
        ? state
        : moveTo(state, state.stepIndex + 1)
    case 'back':
      return state.stepIndex <= 0 ? state : moveTo(state, state.stepIndex - 1)
    // Skip, Escape and a press outside all put the welcome away and keep the step; a welcome never moved on is not "left"
    case 'close':
      return {
        ...state,
        isOpen: false,
        result: state.stepIndex > 0 ? 'left' : 'new',
        message:
          state.stepIndex > 0
            ? `The welcome was closed at ${stepLabel(state.stepIndex).toLowerCase()}. Resume welcome picks it up there.`
            : 'The welcome was closed before the first step ended. Open welcome shows it again.',
      }
    case 'finish':
      return {
        ...state,
        isOpen: false,
        stepIndex: 0,
        result: 'finished',
        message: 'The welcome is finished. Open welcome shows it again.',
      }
  }
}
