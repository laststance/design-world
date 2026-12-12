/**
 * The rules of the pager tour: which step is on screen, what Next and Previous do at the two ends (they wrap), which
 * way the picture slides, and what the page's status line says. Pure TypeScript with no DOM, so that every rule is
 * tested without a browser; the specimen's components only draw what {@link pagerReducer} has decided.
 */

/** The pictures the tour can show, each drawn in CSS by the specimen. */
export type SceneId = 'hours' | 'name' | 'share'

/** One step of the tour: its picture and the one line under it. */
interface PagerStep {
  /** The step's id, unique in {@link PAGER_STEPS}. */
  readonly id: SceneId
  /** The line under the picture. */
  readonly caption: string
}

/** The steps of the tour of a made-up scheduling tool. Nothing in them is a real product or a real feature. */
const PAGER_STEPS: readonly PagerStep[] = [
  { id: 'hours', caption: 'Drag across the hours you are free' },
  { id: 'name', caption: 'Name a slot and choose who comes' },
  { id: 'share', caption: 'Share the plan with one press' },
]

/**
 * Every caption the tour can show, in the order of its steps: the card keeps the room of the longest at the width it
 * has, so that Next and Previous stay under the finger when one caption takes a line more than the other (#908).
 */
export const PAGER_CAPTIONS: readonly string[] = PAGER_STEPS.map(
  (step) => step.caption,
)

/** Which way the reader moved last, which decides the way the picture slides in. */
type PagerDirection = 'forward' | 'back'

/** Everything the tour's rules know. */
interface PagerState {
  /** Whether the tour is open. */
  readonly isOpen: boolean
  /** The index of the step on screen. */
  readonly stepIndex: number
  /** The way the reader moved last. */
  readonly direction: PagerDirection
  /** The sentence of the page's status line: what the last press did. */
  readonly message: string
}

/** What the reader can do to the tour. */
type PagerAction =
  | { readonly type: 'open' }
  | { readonly type: 'next' }
  | { readonly type: 'previous' }
  | { readonly type: 'close' }

/**
 * Makes the state the tour starts in.
 *
 * @param isOpen - Whether the specimen starts with the tour open (the variant's `open` still state).
 * @returns The first state, on the first step.
 *
 * @example
 * ```ts
 * initialPagerState(true).isOpen // => true
 * ```
 */
export function initialPagerState(isOpen: boolean): PagerState {
  return {
    isOpen,
    stepIndex: 0,
    direction: 'forward',
    message: isOpen ? 'The tour is open at 1 of 3.' : 'Nothing yet.',
  }
}

/**
 * Says where the reader is in the tour, as the pager shows it.
 *
 * @param stepIndex - The step's place in {@link PAGER_STEPS}.
 * @returns For example `2 of 3`.
 *
 * @example
 * ```ts
 * pagerCount(1) // => '2 of 3'
 * ```
 */
export function pagerCount(stepIndex: number): string {
  return `${String(stepIndex + 1)} of ${String(PAGER_STEPS.length)}`
}

/**
 * Finds the step on screen.
 *
 * @param stepIndex - The step's place in {@link PAGER_STEPS}.
 * @returns The step; the first one for a place that holds none, so that no draw can fail on a stale index.
 * @throws When the list of steps is empty, which no build of this specimen holds.
 *
 * @example
 * ```ts
 * stepAt(1).id // => 'name'
 * ```
 */
export function stepAt(stepIndex: number): PagerStep {
  const step = PAGER_STEPS[stepIndex] ?? PAGER_STEPS[0]
  // The list is never empty, so a step always stands at the first place
  if (step === undefined) {
    throw new Error('The list of steps is empty.')
  }
  return step
}

/**
 * Moves one step and wraps at the ends: Next on the last step goes to the first, and Previous on the first goes to the
 * last.
 *
 * @param state - The state before the move.
 * @param delta - 1 for Next, -1 for Previous.
 * @returns The state on the new step.
 */
function turn(state: PagerState, delta: 1 | -1): PagerState {
  const total = PAGER_STEPS.length
  const stepIndex = (state.stepIndex + delta + total) % total
  return {
    ...state,
    stepIndex,
    direction: delta === 1 ? 'forward' : 'back',
    message: `Step ${pagerCount(stepIndex)}: ${stepAt(stepIndex).caption}.`,
  }
}

/**
 * Applies what the reader did to the tour.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * pagerReducer({ ...initialPagerState(true), stepIndex: 2 }, { type: 'next' }).stepIndex // => 0
 * ```
 */
export function pagerReducer(
  state: PagerState,
  action: PagerAction,
): PagerState {
  // Each kind of action has its own rule
  switch (action.type) {
    // Opening the tour always starts it on the first step
    case 'open':
      return {
        ...state,
        isOpen: true,
        stepIndex: 0,
        direction: 'forward',
        message: 'The tour is open at 1 of 3.',
      }
    case 'next':
      return turn(state, 1)
    case 'previous':
      return turn(state, -1)
    case 'close':
      return {
        ...state,
        isOpen: false,
        message: `The tour was closed at ${pagerCount(state.stepIndex)}.`,
      }
  }
}
