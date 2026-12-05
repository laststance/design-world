/** Where the connection to the data source stands. */
type ConnectionPhase = 'connected' | 'disconnected' | 'connecting'

/** How long the page stays disconnected before it tries again, in milliseconds. */
const DISCONNECTED_MS = 1500

/** How long a try takes, in milliseconds. */
const CONNECTING_MS = 1800

/** How long the page stays connected before the simulated drop, in milliseconds. */
const CONNECTED_MS = 4000

/** The try that succeeds: the first two fail, so that a reader sees the loop go round before the overlay leaves. */
const SUCCESSFUL_ATTEMPT = 3

/** Everything the simulation remembers. */
export interface ReconnectState {
  /** Where the connection stands. */
  readonly phase: ConnectionPhase
  /** How many tries were made since the drop. */
  readonly attempt: number
  /** Whether the loop is running; a paused simulation stands where it is. */
  readonly isPlaying: boolean
  /** Whether the reader's system asked for less motion, which the loop's start and its changes answer to. */
  readonly isReducedMotion: boolean
}

/** What can happen. */
type ReconnectAction =
  /** The next step is due. */
  | { readonly type: 'tick' }
  /** The reader pressed the control that pauses and plays the loop. */
  | { readonly type: 'toggle' }
  /** The system's motion setting is now `isOn`. */
  | { readonly type: 'reduced-motion'; readonly isOn: boolean }
  /** The reader pressed Try again now. */
  | { readonly type: 'try-now' }
  /** The reader dropped the connection by hand. */
  | { readonly type: 'drop' }

/** What {@link initialReconnectState} reads. */
interface ReconnectStart {
  /** The state the specimen starts in: `open` starts disconnected, `closed` starts connected. */
  readonly initialState: 'open' | 'closed'
  /** Whether the reader's system asked for less motion, which starts the loop stopped. */
  readonly isReducedMotion: boolean
}

/**
 * Gives the state the simulation starts in: disconnected with the overlay on, or connected with none, and running,
 * unless the reader's system asked for less motion, when it stands still until Play is pressed.
 *
 * The specimen calls it once, when it first renders.
 *
 * @param start - The state to start in and whether the reader asked for less motion.
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialReconnectState({ initialState: 'open', isReducedMotion: true }) // => { phase: 'disconnected', attempt: 0, isPlaying: false, isReducedMotion: true }
 * ```
 */
export function initialReconnectState({
  initialState,
  isReducedMotion,
}: ReconnectStart): ReconnectState {
  return {
    phase: initialState === 'open' ? 'disconnected' : 'connected',
    attempt: 0,
    isPlaying: !isReducedMotion,
    isReducedMotion,
  }
}

/**
 * Says how long until the next step, counted from the moment the state was drawn.
 *
 * The specimen hands it to the clock that ticks the loop.
 *
 * @param state - The simulation's state.
 * @returns The delay in milliseconds, or `null` while the loop is paused.
 *
 * @example
 * ```ts
 * delayOf({ phase: 'connecting', attempt: 1, isPlaying: true, isReducedMotion: false }) // => 1800
 * ```
 */
export function delayOf(state: ReconnectState): number | null {
  // A paused loop has no step coming
  if (!state.isPlaying) {
    return null
  }
  const delays: Readonly<Record<ConnectionPhase, number>> = {
    connected: CONNECTED_MS,
    disconnected: DISCONNECTED_MS,
    connecting: CONNECTING_MS,
  }
  return delays[state.phase]
}

/**
 * Takes the step that is due: a drop, a try, or the end of a try (the overlay leaves on the successful one, and the
 * loop goes back to waiting on the others).
 *
 * @param state - The state before the step.
 * @returns The state after it.
 */
function stepOn(state: ReconnectState): ReconnectState {
  // Each phase leads to the next
  switch (state.phase) {
    case 'connected':
      return { ...state, phase: 'disconnected', attempt: 0 }
    case 'disconnected':
      return { ...state, phase: 'connecting', attempt: state.attempt + 1 }
    case 'connecting':
      return state.attempt >= SUCCESSFUL_ATTEMPT
        ? { ...state, phase: 'connected', attempt: 0 }
        : { ...state, phase: 'disconnected' }
  }
}

/**
 * Moves the simulation on. A tick takes the step that is due; Try again now starts a try at once, but only from the
 * disconnected phase (a press during a try changes nothing); Drop the connection cuts a connected page; the control
 * pauses and plays the loop; and the system's setting stops it when it asks for less motion and lets it run again when
 * it does not.
 *
 * The specimen runs it in a reducer.
 *
 * @param state - The state before the action.
 * @param action - What happened.
 * @returns The state after it.
 *
 * @example
 * ```ts
 * reconnectReducer({ phase: 'disconnected', attempt: 0, isPlaying: true, isReducedMotion: false }, { type: 'try-now' }).phase // => 'connecting'
 * ```
 */
export function reconnectReducer(
  state: ReconnectState,
  action: ReconnectAction,
): ReconnectState {
  // Each action has its own next state
  switch (action.type) {
    case 'tick':
      return stepOn(state)
    case 'toggle':
      return { ...state, isPlaying: !state.isPlaying }
    case 'reduced-motion':
      // A setting that already is what the state holds changes nothing, so a reader who pressed Play is not stopped
      return state.isReducedMotion === action.isOn
        ? state
        : { ...state, isReducedMotion: action.isOn, isPlaying: !action.isOn }
    case 'try-now':
      return state.phase === 'disconnected'
        ? { ...state, phase: 'connecting', attempt: state.attempt + 1 }
        : state
    case 'drop':
      return state.phase === 'connected'
        ? { ...state, phase: 'disconnected', attempt: 0 }
        : state
  }
}

/** The word of each phase, shown large in the overlay. */
const PHASE_WORDS: Readonly<Record<ConnectionPhase, string>> = {
  connected: 'Connected',
  disconnected: 'Disconnected',
  connecting: 'Connecting…',
}

/**
 * Says the word of a phase.
 *
 * @param phase - The phase.
 * @returns The word, which the overlay draws and the live region says.
 *
 * @example
 * ```ts
 * phaseWord('connecting') // => 'Connecting…'
 * ```
 */
export function phaseWord(phase: ConnectionPhase): string {
  return PHASE_WORDS[phase]
}

/** The hint that never changes while the overlay is on: how to recover. */
export const RECONNECT_HINT =
  'Check your network. This page tries again by itself.'
