/**
 * The rules of a made-up watch's Action button, with no DOM in them: the workouts a reader can assign to the key, what a
 * first press, a later press and a press of both keys together do, and how a workout ends from the screen. The specimen's
 * components only draw the result.
 */

/** The id of a workout the key can be assigned. */
export type WatchActionId = 'run' | 'swim' | 'hike'

/** One workout of the list the reader picks from. */
export interface WatchAction {
  /** The workout's id. */
  readonly id: WatchActionId
  /** The label of the settings list: it begins with a verb and has at most three words. */
  readonly label: string
  /** What a press after the first one does: a secondary function that supports the workout. */
  readonly secondary: string
}

/** The workout the key starts out set to, which stands first in the list. */
const DEFAULT_WATCH_ACTION: WatchAction = {
  id: 'run',
  label: 'Start run',
  secondary: 'Mark segment',
}

/** The workouts of the made-up settings list, in the order it shows them. */
export const WATCH_ACTIONS: readonly WatchAction[] = [
  DEFAULT_WATCH_ACTION,
  { id: 'swim', label: 'Start swim', secondary: 'Mark lap' },
  { id: 'hike', label: 'Start hike', secondary: 'Mark stop' },
]

/** Where the workout is. */
export type WorkoutPhase = 'idle' | 'active' | 'paused'

/** Everything the watch's rules know. */
export interface WatchKeyState {
  /** The workout the key starts. */
  readonly assigned: WatchActionId
  /** Where the workout is. */
  readonly phase: WorkoutPhase
  /** How many times the secondary function ran in this workout. */
  readonly markCount: number
  /** The sentence the screen shows about what just happened. */
  readonly message: string
}

/** What can happen to the watch. */
export type WatchKeyAction =
  | { readonly type: 'assign'; readonly action: WatchActionId }
  | { readonly type: 'press' }
  | { readonly type: 'pressBoth' }
  | { readonly type: 'end' }

/**
 * Makes the state of a watch that has just been drawn.
 *
 * @returns The first state: the key set to the first workout, no workout running, an invitation on the screen.
 *
 * @example
 * ```ts
 * initialWatchKeyState().phase // => 'idle'
 * ```
 */
export function initialWatchKeyState(): WatchKeyState {
  return {
    assigned: 'run',
    phase: 'idle',
    markCount: 0,
    message: 'Press the Action button to start the workout you chose.',
  }
}

/**
 * Finds a workout of the list.
 *
 * @param id - The workout's id.
 * @returns The workout, or the first one for an id the list does not hold.
 *
 * @example
 * ```ts
 * watchActionOf('swim').secondary // => 'Mark lap'
 * ```
 */
export function watchActionOf(id: WatchActionId): WatchAction {
  return (
    WATCH_ACTIONS.find((action) => action.id === id) ?? DEFAULT_WATCH_ACTION
  )
}

/**
 * Moves the watch on: a choice in the settings list, a press of the Action button, a press of both keys together, or
 * the end of the workout from the screen.
 *
 * The specimen's Action button, its Both keys button, its End button and its settings list dispatch them.
 *
 * @param state - The state now.
 * @param action - What happened.
 * @returns
 * - `assign`: the key is set to the workout, and the watch is idle
 * - `press`: the workout starts when idle; its secondary function runs while it is active; nothing while paused
 * - `pressBoth`: pauses an active workout and resumes a paused one; nothing when idle
 * - `end`: the workout ends and the watch is idle again
 *
 * @example
 * ```ts
 * watchKeyReducer(initialWatchKeyState(), { type: 'press' }).phase // => 'active'
 * ```
 */
export function watchKeyReducer(
  state: WatchKeyState,
  action: WatchKeyAction,
): WatchKeyState {
  const workout = watchActionOf(state.assigned)
  // Each kind of event has its own end state
  switch (action.type) {
    case 'assign':
      return {
        ...initialWatchKeyState(),
        assigned: action.action,
        message: `Action button set to ${watchActionOf(action.action).label}.`,
      }
    case 'press':
      // A press with no workout running starts the chosen one
      if (state.phase === 'idle') {
        return {
          ...state,
          phase: 'active',
          markCount: 0,
          message: `${workout.label}: the workout began.`,
        }
      }
      // A press during a workout does the secondary function
      if (state.phase === 'active') {
        return {
          ...state,
          markCount: state.markCount + 1,
          message: `${workout.secondary} ${state.markCount + 1}.`,
        }
      }
      return {
        ...state,
        message: 'Paused. Press both keys together to carry on.',
      }
    case 'pressBoth':
      // Both keys together pause a running workout
      if (state.phase === 'active') {
        return { ...state, phase: 'paused', message: 'Paused.' }
      }
      // Both keys together carry a paused workout on
      if (state.phase === 'paused') {
        return { ...state, phase: 'active', message: 'Carrying on.' }
      }
      return state
    case 'end':
      return {
        ...state,
        phase: 'idle',
        markCount: 0,
        message: 'Workout ended from the screen.',
      }
  }
}
