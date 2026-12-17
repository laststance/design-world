/** How long the clock waits between two small steps of the made-up job, in milliseconds. */
const TICK_MS = 100

/** The tick at which the job ends by itself, six seconds after it began. */
export const END_TICK = 60

/** The name the assistant types into the rename dialog. */
const NEW_NAME = 'Spring seed list'

/** The name the note has before the job renames it. */
const OLD_NAME = 'Seed list'

/** The tick at which the dialog opens, at which typing starts, at which the save starts and at which the dialog closes. */
const DIALOG_OPENS = 3
const TYPING_STARTS = 6
const SAVE_STARTS = 33
const DIALOG_CLOSES = 46

/** The steps of the job, each named in a verb phrase, the way the label in the tab strip names them. */
type StepId = 'open' | 'type' | 'save' | 'list'

/** The words that name each step. */
const STEP_LABELS: Readonly<Record<StepId, string>> = {
  open: 'Opening the rename dialog',
  type: 'Entering the new name',
  save: 'Saving the new name',
  list: 'Opening the notes list',
}

/** What the made-up page shows at one moment of the job. */
export interface PageFrame {
  /** The step the job is at. */
  readonly step: StepId
  /** Whether the rename dialog is open. */
  readonly isDialogOpen: boolean
  /** The part of the new name typed so far. */
  readonly typed: string
  /** Whether the Save button is dimmed and says it is saving. */
  readonly isSaving: boolean
  /** The note's name on the page behind the dialog. */
  readonly title: string
}

/**
 * Gives what the page shows at a tick of the job: the dialog opens, the new name is typed one letter at a time, Save
 * dims and says "Saving…", the dialog closes and the page behind it shows the new name.
 *
 * The take-over specimen draws its page from it, and the state key draws pinned moments.
 *
 * @param tick - How many small steps the job has taken.
 * @returns The page at that moment.
 *
 * @example
 * ```ts
 * frameOf(10) // => { step: 'type', isDialogOpen: true, typed: 'Spri', isSaving: false, title: 'Seed list' }
 * ```
 */
export function frameOf(tick: number): PageFrame {
  const typedCount = Math.min(
    Math.max(tick - TYPING_STARTS, 0),
    NEW_NAME.length,
  )
  const typed = NEW_NAME.slice(0, typedCount)
  // Each stretch of the job has its own step and its own page
  if (tick < TYPING_STARTS) {
    return {
      step: 'open',
      isDialogOpen: tick >= DIALOG_OPENS,
      typed: '',
      isSaving: false,
      title: OLD_NAME,
    }
  }
  // The name is typed until the save starts
  if (tick < SAVE_STARTS) {
    return {
      step: 'type',
      isDialogOpen: true,
      typed,
      isSaving: false,
      title: OLD_NAME,
    }
  }
  // The dialog stays open while the save runs
  if (tick < DIALOG_CLOSES) {
    return {
      step: 'save',
      isDialogOpen: true,
      typed,
      isSaving: true,
      title: OLD_NAME,
    }
  }
  return {
    step: 'list',
    isDialogOpen: false,
    typed,
    isSaving: false,
    title: NEW_NAME,
  }
}

/** Who is in charge: the assistant, the person who took over, nobody after a cancel, or the person after the end. */
type AgentMode = 'agent' | 'taken' | 'stopped' | 'finished'

/** Where the job is. */
export interface TakeoverState {
  /** How many small steps the job has taken. */
  readonly tick: number
  /** Who is in charge. */
  readonly mode: AgentMode
  /** Whether the clock runs; a paused job stands on the step it is on. */
  readonly isPlaying: boolean
  /** Whether the reader paused the job, which the cues say; a job that has not started under reduced motion is not held. */
  readonly isHeld: boolean
  /** Whether the reader's system asked for less motion, which starts the job standing still. */
  readonly isReducedMotion: boolean
}

/** What can happen to the job. */
type TakeoverAction =
  /** The next small step is due. */
  | { readonly type: 'tick' }
  /** The reader pressed Pause or Resume. */
  | { readonly type: 'toggle' }
  /** The reader took control: a click on the page, or the Take control button. */
  | { readonly type: 'take' }
  /** The reader pressed Cancel in the bar. */
  | { readonly type: 'cancel' }
  /** The reader pressed Start again. */
  | { readonly type: 'restart' }
  /** The system's motion setting is now `isOn`. */
  | { readonly type: 'reduced-motion'; readonly isOn: boolean }

/**
 * Gives the state the job starts in: at its first step, running, or, for a reader who asked for less motion, standing
 * there until they press Play. The page then shows what it held before the assistant began (no dialog, nothing typed),
 * which the bar's "ready to start" says: a job that stood at its half-typed name under those words drew work already
 * begun (#1019).
 *
 * The take-over specimen calls it once, when it first renders.
 *
 * @param isReducedMotion - Whether the reader's system asked for less motion.
 * @returns The state to start in.
 *
 * @example
 * ```ts
 * initialTakeoverState(true).tick // => 0
 * ```
 */
export function initialTakeoverState(isReducedMotion: boolean): TakeoverState {
  return {
    tick: 0,
    mode: 'agent',
    isPlaying: !isReducedMotion,
    isHeld: false,
    isReducedMotion,
  }
}

/**
 * Says how long until the next small step, counted from the moment the state was drawn.
 *
 * The take-over specimen hands it to the clock that ticks the job.
 *
 * @param state - The job's state.
 * @returns The delay in milliseconds, or `null` while the assistant is not working.
 *
 * @example
 * ```ts
 * delayOf(initialTakeoverState(false)) // => 100
 * ```
 */
export function delayOf(state: TakeoverState): number | null {
  return state.mode === 'agent' && state.isPlaying ? TICK_MS : null
}

/**
 * Moves the job on. A tick takes one small step and the step at {@link END_TICK} ends the job; Pause, Take control and
 * Cancel hand it over; Start again begins from nothing; the system's setting only matters when it changes.
 *
 * The take-over specimen runs it in a reducer.
 *
 * @param state - The state before the action.
 * @param action - What happened.
 * @returns The state after it.
 *
 * @example
 * ```ts
 * takeoverReducer(initialTakeoverState(false), { type: 'take' }).mode // => 'taken'
 * ```
 */
export function takeoverReducer(
  state: TakeoverState,
  action: TakeoverAction,
): TakeoverState {
  // Each action is one kind of change
  switch (action.type) {
    case 'tick': {
      const tick = state.tick + 1
      // The last step ends the job and hands the page back
      return tick >= END_TICK
        ? { ...state, tick, mode: 'finished', isPlaying: false }
        : { ...state, tick }
    }
    case 'toggle':
      // Only an assistant that is working can be paused or resumed
      return state.mode === 'agent'
        ? { ...state, isPlaying: !state.isPlaying, isHeld: state.isPlaying }
        : state
    case 'take':
      return state.mode === 'agent'
        ? { ...state, mode: 'taken', isPlaying: false, isHeld: false }
        : state
    case 'cancel':
      return state.mode === 'agent'
        ? { ...state, mode: 'stopped', isPlaying: false, isHeld: false }
        : state
    case 'restart':
      return {
        ...state,
        tick: 0,
        mode: 'agent',
        isPlaying: true,
        isHeld: false,
      }
    case 'reduced-motion':
      // A setting that already holds changes nothing
      if (action.isOn === state.isReducedMotion) {
        return state
      }
      return initialTakeoverState(action.isOn)
  }
}

/** The look of the frame round the page and of the bar, by who is in charge. */
type CueTone = 'agent' | 'held' | 'taken' | 'stopped' | 'finished'

/** What the four cues say. */
export interface CueWords {
  /** The sentence in the bar at the top. */
  readonly banner: string
  /** The label in the tab strip: the current step, or who is in charge. */
  readonly chip: string
  /** The look of the frame and of the bar. */
  readonly tone: CueTone
  /** Whether the bar offers Cancel, and the hint offers a click that takes control: only while the assistant works. */
  readonly isAgentWorking: boolean
}

/**
 * Gives what the cues say for the job's state: the bar's sentence, the tab strip's label and the look of the frame.
 *
 * The take-over specimen draws its cues from it and the state key draws a pinned set for each mode.
 *
 * @param state - The job's state.
 * @returns The words and the tone.
 *
 * @example
 * ```ts
 * cueWordsOf(initialTakeoverState(false)).chip // => 'Opening the rename dialog'
 * ```
 */
export function cueWordsOf(state: TakeoverState): CueWords {
  const step = STEP_LABELS[frameOf(state.tick).step]
  // Each mode has its own words
  switch (state.mode) {
    case 'taken':
      return {
        banner: 'You are in control. Tarnquoll waits for you.',
        chip: 'You are in control',
        tone: 'taken',
        isAgentWorking: false,
      }
    case 'stopped':
      return {
        banner: 'Tarnquoll was stopped. Nothing else will run.',
        chip: 'Stopped',
        tone: 'stopped',
        isAgentWorking: false,
      }
    case 'finished':
      return {
        banner: 'Tarnquoll finished. You are in control.',
        chip: 'Finished',
        tone: 'finished',
        isAgentWorking: false,
      }
    case 'agent':
      // A held job says so in the bar and the strip, and still offers the take-over
      if (state.isHeld) {
        return {
          banner: 'Tarnquoll is paused. Resume it or take control.',
          chip: `Paused: ${step}`,
          tone: 'held',
          isAgentWorking: true,
        }
      }
      // A job that waits for Play, as it arrives under reduced motion, has not begun: it is ready to start, in the held
      // frame, and never says it is working while it stands still (#985, v1-wd-405)
      if (!state.isPlaying) {
        return {
          banner: 'Tarnquoll is ready to start. Press Play, or take control.',
          chip: 'Ready to start',
          tone: 'held',
          isAgentWorking: true,
        }
      }
      return {
        banner: 'Tarnquoll is working in this window.',
        chip: step,
        tone: 'agent',
        isAgentWorking: true,
      }
  }
}
