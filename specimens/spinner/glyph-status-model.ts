/** The second at which the specimen arrives, so that the counters already show something to read. */
const ARRIVAL_SECONDS = 13

/** The longest the made-up job runs: it ends by itself at this second, so that the counters stay a fixed width. */
export const LAST_SECOND = 99

/** What the job can be doing. */
type StatusPhase = 'working' | 'done'

/** Where the job is, and whether its clock runs. */
export interface StatusState {
  /** How many seconds the job has run. */
  readonly seconds: number
  /** Whether the job is still working or has ended with its final figures. */
  readonly phase: StatusPhase
  /** Whether the clock runs; a paused job stands on the second it is on. */
  readonly isPlaying: boolean
  /** Whether the reader paused the job, which the label says; a job that has not started yet under reduced motion is not held. */
  readonly isHeld: boolean
  /** Whether the reader's system asked for less motion, which starts the job paused. */
  readonly isReducedMotion: boolean
}

/** What can happen to the job. */
type StatusAction =
  /** A second has passed. */
  | { readonly type: 'tick' }
  /** The reader pressed Pause or Resume. */
  | { readonly type: 'toggle' }
  /** The reader pressed Stop, or the job ran to its last second. */
  | { readonly type: 'stop' }
  /** The reader pressed Run again. */
  | { readonly type: 'restart' }
  /** The system's motion setting is now `isOn`. */
  | { readonly type: 'reduced-motion'; readonly isOn: boolean }

/**
 * Gives the state the job starts in: working from {@link ARRIVAL_SECONDS}, or, for a reader who asked for less motion,
 * paused there, so that the counters stand still until the reader presses Resume.
 *
 * The glyph status specimen calls it once, when it first renders.
 *
 * @param isReducedMotion - Whether the reader's system asked for less motion.
 * @returns The state to start in.
 *
 * @example
 * ```ts
 * initialStatusState(false)
 * // => { seconds: 13, phase: 'working', isPlaying: true, isHeld: false, isReducedMotion: false }
 * ```
 */
export function initialStatusState(isReducedMotion: boolean): StatusState {
  return {
    seconds: ARRIVAL_SECONDS,
    phase: 'working',
    isPlaying: !isReducedMotion,
    isHeld: false,
    isReducedMotion,
  }
}

/**
 * Says how long until the next second, counted from the moment the state was drawn.
 *
 * The glyph status specimen hands it to the clock that counts the seconds.
 *
 * @param state - The job's state.
 * @returns The delay in milliseconds, or `null` while the job is paused or done.
 *
 * @example
 * ```ts
 * delayOf(initialStatusState(false)) // => 1000
 * ```
 */
export function delayOf(state: StatusState): number | null {
  return state.phase === 'working' && state.isPlaying ? 1000 : null
}

/**
 * Moves the job on. A tick counts a second and the last second ends the job; Pause and Resume switch the clock, Stop
 * ends the job with the figures it has, and Run again starts from nothing; the system's setting only matters when it
 * changes.
 *
 * The glyph status specimen runs it in a reducer.
 *
 * @param state - The state before the action.
 * @param action - What happened.
 * @returns The state after it.
 *
 * @example
 * ```ts
 * statusReducer(initialStatusState(false), { type: 'tick' }).seconds // => 14
 * ```
 */
export function statusReducer(
  state: StatusState,
  action: StatusAction,
): StatusState {
  // Each action is one kind of change
  switch (action.type) {
    case 'tick': {
      const seconds = Math.min(state.seconds + 1, LAST_SECOND)
      // The last second ends the job with its final figures
      return seconds >= LAST_SECOND
        ? { ...state, seconds, phase: 'done', isPlaying: false, isHeld: false }
        : { ...state, seconds }
    }
    case 'toggle':
      // Only a job that is still working can be paused or resumed
      return state.phase === 'working'
        ? { ...state, isPlaying: !state.isPlaying, isHeld: state.isPlaying }
        : state
    case 'stop':
      return state.phase === 'working'
        ? { ...state, phase: 'done', isPlaying: false, isHeld: false }
        : state
    case 'restart':
      return {
        ...state,
        seconds: 0,
        phase: 'working',
        isPlaying: true,
        isHeld: false,
      }
    case 'reduced-motion':
      // A setting that already holds changes nothing
      if (action.isOn === state.isReducedMotion) {
        return state
      }
      return initialStatusState(action.isOn)
  }
}

/**
 * Gives how many tokens the job has used after some seconds: a made-up figure that climbs a little faster as time goes
 * on, as a real count does while a long answer streams.
 *
 * @param seconds - How long the job has run.
 * @returns The count, a whole number.
 *
 * @example
 * ```ts
 * tokensAt(13) // => 736
 * ```
 */
export function tokensAt(seconds: number): number {
  return Math.round(seconds * 56 + (seconds * seconds) / 20)
}

/**
 * Writes a token count as a terminal does: the whole number below a thousand, and thousands to one decimal above.
 *
 * @param count - The token count.
 * @returns The count in words, such as `736` or `2.8k`.
 *
 * @example
 * ```ts
 * formatTokens(2803) // => '2.8k'
 * ```
 */
export function formatTokens(count: number): string {
  // Below a thousand the number is written whole
  if (count < 1000) {
    return String(count)
  }
  return `${(count / 1000).toFixed(1)}k`
}

/** What the label says in each condition of the job, so that the component reads a row and never branches on one. */
const STATUS_LABELS = {
  working: 'Indexing notes…',
  paused: 'Indexing notes, paused',
  done: 'Indexed notes',
} as const

/**
 * Picks the label for the job's condition.
 *
 * @param state - The job's state.
 * @returns The label, which the polite live region holds, so that it is said once for each change of condition.
 *
 * @example
 * ```ts
 * labelOf({ ...initialStatusState(false), isPlaying: false, isHeld: true }) // => 'Indexing notes, paused'
 * ```
 */
export function labelOf(state: StatusState): string {
  // A finished job and a paused one each have words of their own
  if (state.phase === 'done') {
    return STATUS_LABELS.done
  }
  return state.isHeld ? STATUS_LABELS.paused : STATUS_LABELS.working
}

/** The words of the one control that plays, pauses, resumes and runs the job again. */
type ToggleWords = 'Play' | 'Pause' | 'Resume' | 'Run again'

/**
 * Names the control that plays, pauses, resumes and runs the job again, for the job's state: the button says it, and so
 * does every sentence of the key that names it, so that the two can never differ (#1096: the key said "presses Resume"
 * to a reader who asked for less motion and was shown Play).
 *
 * The glyph status specimen's button and its key call it.
 *
 * @param state - The job's state.
 * @returns
 * - `Run again` for a finished job
 * - `Pause` for a running one
 * - `Resume` for one the reader paused
 * - `Play` for one that has not started, as a reader who asked for less motion finds it
 *
 * @example
 * ```ts
 * toggleWordsOf(initialStatusState(false)) // => 'Pause'
 * toggleWordsOf(initialStatusState(true)) // => 'Play'
 * ```
 */
export function toggleWordsOf(state: StatusState): ToggleWords {
  // A finished job runs again
  if (state.phase === 'done') {
    return 'Run again'
  }
  // A running job pauses
  if (state.isPlaying) {
    return 'Pause'
  }
  return state.isHeld ? 'Resume' : 'Play'
}

/** How many characters the longest label has. */
const LONGEST_LABEL_LENGTH = Math.max(
  ...Object.values(STATUS_LABELS).map((label) => label.length),
)

/**
 * Counts the characters that the longest label has beyond this one: the room the status row keeps after its counters,
 * so that the row wraps alike whatever the label says. In the block's monospace face a character is one `ch` wide, so
 * a press of Pause or Stop moves nothing below the row on a phone (#657).
 *
 * @param label - The label the row says now, from {@link labelOf}.
 * @returns The characters of room left, 0 for the longest label.
 *
 * @example
 * ```ts
 * labelRoomLeftOf('Indexing notes…') // => 7
 * labelRoomLeftOf('Indexing notes, paused') // => 0
 * ```
 */
export function labelRoomLeftOf(label: string): number {
  return LONGEST_LABEL_LENGTH - label.length
}
