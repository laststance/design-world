/**
 * The rules of the step-by-step welcome: which step the reader is on, what Next, Back, Skip, Close and Resume do, how far
 * the reader has got, which of the named states the welcome is in, and what the live region says after each press. Pure
 * TypeScript with no DOM, so that every rule is tested without a browser; the specimen's components only draw what
 * {@link tourReducer} has decided.
 */

/** One step of the welcome: a heading, a few words under it, and a small hint of what to try. */
interface TourStep {
  /** The step's id, unique in {@link TOUR_STEPS}. */
  readonly id: string
  /** The step's heading, which takes focus when the step comes up. */
  readonly title: string
  /** What the step says, in a sentence or two. */
  readonly body: string
  /** A hint of one thing the reader can try, said in a short line. */
  readonly hint: string
}

/** The steps of the welcome of a made-up notes application. Nothing in them is a real product or a real feature. */
export const TOUR_STEPS: readonly TourStep[] = [
  {
    id: 'welcome',
    title: 'Welcome to Madderwren',
    body: 'Madderwren keeps your notes in notebooks. This welcome takes under a minute, and you can leave it at any step.',
    hint: 'Nothing here changes your notes.',
  },
  {
    id: 'capture',
    title: 'Write a note in one move',
    // As long as the other steps' words at the stage's 342px: a fourth line here moved Next 23px down under the finger in
    // WebKit, which has no scroll anchoring to hold it (#850)
    body: 'Choose New note or press N, and the cursor is in the body. A note saves as you type, so there is nothing to confirm.',
    hint: 'Try it: press N in the notes list.',
  },
  {
    id: 'sort',
    title: 'Keep notes in notebooks',
    body: 'A notebook is a folder with a colour. Choose Move to on a note, or drag the note onto a notebook in the sidebar.',
    hint: 'Try it: open the menu of any note.',
  },
  {
    id: 'find',
    title: 'Find a note again',
    body: 'Search reads titles and bodies, and the newest match comes first. Press the slash key to jump to it from anywhere.',
    hint: 'Try it: press / and type a word.',
  },
]

/** Where the welcome stands: on a step, put away for later, skipped, or finished. */
type TourStatus = 'open' | 'paused' | 'skipped' | 'done'

/** Everything the welcome's rules know. */
export interface TourState {
  /** The index of the step in {@link TOUR_STEPS} that the reader is on, or was on when they left. */
  readonly stepIndex: number
  /** Where the welcome stands. */
  readonly status: TourStatus
  /** The highest index of a step the reader has reached, which the progress segments keep filled when they go Back. */
  readonly furthestIndex: number
  /** The sentence the live region says: what the last press did. */
  readonly message: string
  /** How many times focus has had to move to a new heading or control; 0 until the reader's first press. */
  readonly focusRequest: number
}

/** What the reader can do to the welcome. */
export type TourAction =
  | { readonly type: 'next' }
  | { readonly type: 'back' }
  | { readonly type: 'skip' }
  | { readonly type: 'pause' }
  | { readonly type: 'resume' }
  | { readonly type: 'finish' }
  | { readonly type: 'restart' }

/** The named states of the welcome, which the page and its key say in words. */
type TourPhase =
  'first-step' | 'middle-step' | 'last-step' | 'paused' | 'skipped' | 'all-set'

/** The name of each state, as the page shows it. */
export const PHASE_NAMES: Readonly<Record<TourPhase, string>> = {
  'first-step': 'First step',
  'middle-step': 'Middle step',
  'last-step': 'Last step',
  paused: 'Closed for later',
  skipped: 'Skipped',
  'all-set': 'All set',
}

/** The index of the last step. */
export const LAST_INDEX = TOUR_STEPS.length - 1

/** What the live region says before the reader has pressed anything. */
const READY_MESSAGE =
  'Welcome is open at step 1. Choose Next to go on, or Skip tour to leave it.'

/**
 * Makes the state the specimen starts in: the first step, open, with nothing pressed yet.
 *
 * The specimen calls it once, when it first draws.
 *
 * @returns The first step of the welcome, open.
 *
 * @example
 * ```ts
 * initialTourState().stepIndex // => 0
 * ```
 */
export function initialTourState(): TourState {
  return {
    stepIndex: 0,
    status: 'open',
    furthestIndex: 0,
    message: READY_MESSAGE,
    focusRequest: 0,
  }
}

/**
 * Writes "Step 2 of 4" for a step index, the words that stand above a step's heading.
 *
 * The panel draws it, and the live region's sentences quote it.
 *
 * @param index - The index of a step in {@link TOUR_STEPS}.
 * @returns The count in words.
 *
 * @example
 * ```ts
 * stepCountOf(1) // => 'Step 2 of 4'
 * ```
 */
export function stepCountOf(index: number): string {
  return `Step ${String(index + 1)} of ${String(TOUR_STEPS.length)}`
}

/**
 * Tells which named state the welcome is in.
 *
 * The page's status panel names it, and the specimen reads it to know which controls to draw.
 *
 * @param state - The welcome's state.
 * @returns The state's name key: a step by its place while open, else the way the welcome was left.
 *
 * @example
 * ```ts
 * phaseOf(initialTourState()) // => 'first-step'
 * ```
 */
export function phaseOf(state: TourState): TourPhase {
  // A welcome that was left by Skip, Close or Done has no step on screen
  if (state.status === 'skipped') {
    return 'skipped'
  }
  // A welcome that was closed for later is named so
  if (state.status === 'paused') {
    return 'paused'
  }
  // A welcome that was finished is all set
  if (state.status === 'done') {
    return 'all-set'
  }
  // An open welcome is named by where its step stands
  if (state.stepIndex === 0) {
    return 'first-step'
  }
  return state.stepIndex === LAST_INDEX ? 'last-step' : 'middle-step'
}

/**
 * Moves the welcome to a step and asks for focus to follow.
 *
 * @param state - The state before.
 * @param stepIndex - The index of the step to show.
 * @param lead - The words the live region opens with.
 * @returns The state on that step, open.
 */
function onStep(state: TourState, stepIndex: number, lead: string): TourState {
  const step = TOUR_STEPS[stepIndex]
  return {
    ...state,
    stepIndex,
    status: 'open',
    furthestIndex: Math.max(state.furthestIndex, stepIndex),
    message: `${lead} ${stepCountOf(stepIndex)}: ${step?.title ?? ''}.`,
    focusRequest: state.focusRequest + 1,
  }
}

/**
 * Moves an open welcome out of its panel: skipped, closed for later or finished. Focus is asked for, because the panel the
 * reader was in has gone and the notice that stands in its place must take focus.
 *
 * @param state - The state before.
 * @param status - Where the welcome stands now.
 * @param message - What the live region says.
 * @returns The state with the new status.
 */
function leavePanel(
  state: TourState,
  status: TourStatus,
  message: string,
): TourState {
  return { ...state, status, message, focusRequest: state.focusRequest + 1 }
}

/**
 * The rule of each kind of press: when it does something. Back on the first step, Next on the last, Done anywhere else,
 * Restart on an open welcome and every press on a welcome that has been left do nothing.
 */
const PRESS_RULES: Readonly<
  Record<TourAction['type'], (state: TourState) => boolean>
> = {
  next: (state) => state.status === 'open' && state.stepIndex < LAST_INDEX,
  back: (state) => state.status === 'open' && state.stepIndex > 0,
  skip: (state) => state.status === 'open',
  pause: (state) => state.status === 'open',
  finish: (state) => state.status === 'open' && state.stepIndex === LAST_INDEX,
  resume: (state) => state.status === 'paused',
  restart: (state) => state.status !== 'open',
}

/**
 * Tells whether a press does anything where the welcome stands, by the rule of its kind in {@link PRESS_RULES}.
 *
 * {@link tourReducer} asks it first, so that the transitions below hold no guard of their own.
 *
 * @param state - The welcome's state.
 * @param type - The kind of press.
 * @returns Whether the press changes the welcome.
 *
 * @example
 * ```ts
 * isPressLive(initialTourState(), 'back') // => false
 * ```
 */
function isPressLive(state: TourState, type: TourAction['type']): boolean {
  return PRESS_RULES[type](state)
}

/**
 * Applies one press to the welcome.
 *
 * The specimen passes it to `useReducer`; a press that does nothing where it is (see {@link isPressLive}) returns the same
 * state, so that React draws nothing again.
 *
 * @param state - The state before the press.
 * @param action - What the reader pressed.
 * @returns The state after it.
 *
 * @example
 * ```ts
 * tourReducer(initialTourState(), { type: 'next' }).stepIndex // => 1
 * ```
 */
export function tourReducer(state: TourState, action: TourAction): TourState {
  // A press that has nothing to do where the welcome stands leaves the state as it is
  if (!isPressLive(state, action.type)) {
    return state
  }
  const count = stepCountOf(state.stepIndex).toLowerCase()
  // Each kind of press moves the welcome its own way
  switch (action.type) {
    case 'next':
      return onStep(state, state.stepIndex + 1, 'Moved on to')
    case 'back':
      return onStep(state, state.stepIndex - 1, 'Went back to')
    case 'skip':
      // Skip always works while the welcome is open, from any step
      return leavePanel(
        state,
        'skipped',
        `Skipped at ${count}. You can take the welcome again from Help.`,
      )
    case 'pause':
      // Close puts the welcome away and keeps the step, so that Resume picks it up
      return leavePanel(
        state,
        'paused',
        `Closed at ${count}. Choose Resume welcome to pick it up here.`,
      )
    case 'resume':
      return onStep(state, state.stepIndex, 'Resumed at')
    case 'finish':
      return leavePanel(state, 'done', 'Welcome finished. You are all set.')
    case 'restart':
      return { ...onStep(state, 0, 'Started again at'), furthestIndex: 0 }
  }
}

/**
 * Tells whether Back has nothing to do: on the first step it stays on screen, dashed and dim, so that the buttons do not
 * move from step to step.
 *
 * @param state - The welcome's state.
 * @returns `true` on the first step.
 *
 * @example
 * ```ts
 * isBackDisabled(initialTourState()) // => true
 * ```
 */
export function isBackDisabled(state: TourState): boolean {
  return state.stepIndex === 0
}

/**
 * Tells whether a progress segment is filled: every step up to the furthest one the reader has reached, and all of them
 * once the welcome is done.
 *
 * @param state - The welcome's state.
 * @param segmentIndex - The index of the segment, which is the index of its step.
 * @returns Whether the segment is filled.
 *
 * @example
 * ```ts
 * isSegmentReached({ ...initialTourState(), furthestIndex: 2 }, 2) // => true
 * ```
 */
export function isSegmentReached(
  state: TourState,
  segmentIndex: number,
): boolean {
  // A finished welcome has reached every step
  if (state.status === 'done') {
    return true
  }
  return segmentIndex <= state.furthestIndex
}
