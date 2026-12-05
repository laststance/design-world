/**
 * The rules of a made-up phone's Action button, with no DOM in them: the list of actions a reader can assign to the
 * hardware key, how a hold on the key moves through its phases, and what each action does to the phone when it runs.
 * The specimen's hook turns a hold into a timer and key handling, and its components only draw the result.
 */

/** How long the key must be held before the action runs, in ms. It is this specimen's own number, not a device's. */
export const HOLD_MS = 600

/** The id of an action the key can be assigned. */
export type PhoneActionId = 'silent' | 'light' | 'note' | 'timer'

/** One action of the list the reader picks from. */
export interface PhoneAction {
  /** The action's id. */
  readonly id: PhoneActionId
  /**
   * The label the settings list shows: a short phrase that begins with a verb, in the present tense, with no article
   * and at most three words.
   */
  readonly label: string
}

/** The actions of the made-up settings list, in the order it shows them. */
export const PHONE_ACTIONS: readonly PhoneAction[] = [
  { id: 'silent', label: 'Silence ringer' },
  { id: 'light', label: 'Turn light on' },
  { id: 'note', label: 'Start note' },
  { id: 'timer', label: 'Start timer' },
]

/** Where a hold on the key is. */
export type HoldPhase = 'idle' | 'holding' | 'ran' | 'too-short'

/** Everything the phone's rules know. */
export interface PhoneKeyState {
  /** The action the key runs. */
  readonly assigned: PhoneActionId
  /** Where the hold on the key is. */
  readonly hold: HoldPhase
  /** Whether the ringer is silenced. */
  readonly isSilent: boolean
  /** Whether the light is on. */
  readonly isLightOn: boolean
  /** How many notes were started. */
  readonly noteCount: number
  /** Whether the timer runs. */
  readonly isTimerRunning: boolean
  /** The sentence the screen shows about what just happened. */
  readonly message: string
}

/** What can happen to the phone. */
export type PhoneKeyAction =
  | { readonly type: 'assign'; readonly action: PhoneActionId }
  | { readonly type: 'holdStart' }
  | { readonly type: 'holdComplete' }
  | { readonly type: 'release' }
  | { readonly type: 'runWithoutHold' }

/**
 * Makes the state of a phone that has just been drawn.
 *
 * @returns The first state: the key set to the first action, nothing running and an invitation on the screen.
 *
 * @example
 * ```ts
 * initialPhoneKeyState().assigned // => 'silent'
 * ```
 */
export function initialPhoneKeyState(): PhoneKeyState {
  return {
    assigned: 'silent',
    hold: 'idle',
    isSilent: false,
    isLightOn: false,
    noteCount: 0,
    isTimerRunning: false,
    message: 'Hold the Action button to run the action you chose.',
  }
}

/**
 * Finds the label of an action.
 *
 * @param id - The action's id.
 * @returns The label of the settings list.
 *
 * @example
 * ```ts
 * labelOfPhoneAction('timer') // => 'Start timer'
 * ```
 */
export function labelOfPhoneAction(id: PhoneActionId): string {
  return PHONE_ACTIONS.find((action) => action.id === id)?.label ?? id
}

/**
 * Runs the assigned action on the phone: it switches the thing the action is about, and says so on the screen.
 *
 * @param state - The state before.
 * @returns The state after the action ran, with the hold in its `ran` phase.
 */
function runAssigned(state: PhoneKeyState): PhoneKeyState {
  // Each action changes one thing and names the result
  switch (state.assigned) {
    case 'silent':
      return {
        ...state,
        hold: 'ran',
        isSilent: !state.isSilent,
        message: state.isSilent ? 'Ringer is on.' : 'Ringer is silent.',
      }
    case 'light':
      return {
        ...state,
        hold: 'ran',
        isLightOn: !state.isLightOn,
        message: state.isLightOn ? 'Light is off.' : 'Light is on.',
      }
    case 'note':
      return {
        ...state,
        hold: 'ran',
        noteCount: state.noteCount + 1,
        message: `Note ${state.noteCount + 1} started.`,
      }
    case 'timer':
      return {
        ...state,
        hold: 'ran',
        isTimerRunning: !state.isTimerRunning,
        message: state.isTimerRunning
          ? 'Timer stopped.'
          : 'Timer started: 5 minutes.',
      }
  }
}

/**
 * Moves the phone on: a choice in the settings list, a hold on the key starting, lasting long enough or ending early,
 * or the same action asked for without a hold.
 *
 * The specimen's hook dispatches `holdStart` and `release` from the key's pointer and keyboard handlers,
 * `holdComplete` when the hold's time is up, `assign` from the settings list and `runWithoutHold` from the button
 * for readers who cannot hold a key.
 *
 * @param state - The state now.
 * @param action - What happened.
 * @returns
 * - `assign`: the key is set to the action, and the hold is back at `idle`
 * - `holdStart`: `holding`; nothing while a hold is already on
 * - `holdComplete`: the assigned action runs, if a hold is on
 * - `release`: `too-short` when the hold was still on, `idle` after a run
 * - `runWithoutHold`: the assigned action runs at once
 *
 * @example
 * ```ts
 * phoneKeyReducer(initialPhoneKeyState(), { type: 'holdStart' }).hold // => 'holding'
 * ```
 */
export function phoneKeyReducer(
  state: PhoneKeyState,
  action: PhoneKeyAction,
): PhoneKeyState {
  // Each kind of event has its own end state
  switch (action.type) {
    case 'assign':
      return {
        ...state,
        assigned: action.action,
        hold: 'idle',
        message: `Action button set to ${labelOfPhoneAction(action.action)}.`,
      }
    case 'holdStart':
      // A hold that is already on has nothing to start
      return state.hold === 'holding'
        ? state
        : { ...state, hold: 'holding', message: 'Keep holding the key.' }
    case 'holdComplete':
      // Only a hold that is still on runs the action
      return state.hold === 'holding' ? runAssigned(state) : state
    case 'release':
      // Letting go of a hold that is still on is too early
      if (state.hold === 'holding') {
        return {
          ...state,
          hold: 'too-short',
          message: 'Released too soon, so nothing ran. Hold a little longer.',
        }
      }
      return state.hold === 'ran' ? { ...state, hold: 'idle' } : state
    case 'runWithoutHold':
      return runAssigned(state)
  }
}
