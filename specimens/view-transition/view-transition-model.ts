import { postcardById } from './postcards.ts'

/**
 * The way a change of view is made: with the browser's view transition, or as a plain swap because the browser has none
 * or because the reader asked for less motion.
 */
export type SwapPath = 'view-transition' | 'plain-unsupported' | 'plain-reduced'

/** What the reader can pretend, to see a path that their own browser would not take. */
export type Simulation = 'none' | 'no-api' | 'reduced'

/** The two views of the gallery. */
export type ViewName = 'list' | 'detail'

/** The state the status panel names: a view at rest, or a transition on its way. */
type Phase = ViewName | 'running'

/** The facts the specimen knows about the gallery. */
interface ViewTransitionState {
  /** The view on screen. */
  readonly view: ViewName
  /** The postcard that is open, `null` in the list. */
  readonly openId: string | null
  /** The postcard whose tile carries the shared name: the one opened last, so that closing finds its way back to it. */
  readonly sharedId: string | null
  /** Whether a view transition is on its way, so that a press waits. */
  readonly isRunning: boolean
  /** The path the last change took, `null` before the first change. */
  readonly lastPath: SwapPath | null
  /** What the reader pretends about the browser. */
  readonly simulation: Simulation
  /** How many changes have been made: 0 until the first, so that the focus is not moved on arrival. */
  readonly changeId: number
  /** The sentence that says what the last press did. */
  readonly message: string
}

/** What happens to the gallery. */
type ViewTransitionAction =
  | { readonly type: 'share'; readonly id: string }
  | {
      readonly type: 'go'
      readonly to: ViewName
      readonly id: string
      readonly path: SwapPath
    }
  | { readonly type: 'finished'; readonly changeId: number }
  | { readonly type: 'simulate'; readonly simulation: Simulation }

/** The name each state goes by on the page. */
export const PHASE_NAMES: Readonly<Record<Phase, string>> = {
  list: 'List',
  detail: 'Detail',
  running: 'Transition running',
}

/** The words that say which path a change took. */
const PATH_NAMES: Readonly<Record<SwapPath, string>> = {
  'view-transition': 'animated by startViewTransition',
  'plain-unsupported': 'plain swap, the browser has no startViewTransition',
  'plain-reduced': 'plain swap, reduced motion',
}

/** The sentence that says what each path did when a card opened. */
const OPENED_SENTENCES: Readonly<Record<SwapPath, string>> = {
  'view-transition':
    'The browser animated it: the tile moved and grew into the picture at the top of the detail view.',
  'plain-unsupported':
    'The browser has no startViewTransition, so the detail view came at once.',
  'plain-reduced':
    'Reduced motion is asked for, so the detail view came at once.',
}

/** The sentence that says what each path did when the reader went back. */
const CLOSED_SENTENCES: Readonly<Record<SwapPath, string>> = {
  'view-transition':
    'The browser animated it: the picture shrank back into its tile.',
  'plain-unsupported':
    'The browser has no startViewTransition, so the list came back at once.',
  'plain-reduced':
    'Reduced motion is asked for, so the list came back at once.',
}

/** The sentence a gallery that nobody has touched shows. */
const FIRST_MESSAGE =
  'Press a postcard to open it, and Back to return. The page says which path each change took.'

/**
 * Makes the gallery as it first appears: the list on screen, nothing open, nothing pretended.
 *
 * The specimen calls it once, as the reducer's starting state.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialViewTransitionState().view // => 'list'
 * ```
 */
export function initialViewTransitionState(): ViewTransitionState {
  return {
    view: 'list',
    openId: null,
    sharedId: null,
    isRunning: false,
    lastPath: null,
    simulation: 'none',
    changeId: 0,
    message: FIRST_MESSAGE,
  }
}

/** What {@link choosePath} needs to know. */
interface PathFacts {
  /** Whether the browser has `document.startViewTransition`. */
  readonly hasApi: boolean
  /** Whether the reader's system asks for less motion. */
  readonly isMotionReduced: boolean
  /** What the reader pretends. */
  readonly simulation: Simulation
}

/**
 * Chooses the path for a change of view. Reduced motion comes first: a reader who asked for less motion gets a plain swap
 * even where the browser could animate. After that a browser without the API, or one the reader pretends is without it,
 * gets a plain swap too, and every other case runs the view transition.
 *
 * The specimen asks it each time the reader presses a card or Back.
 *
 * @param facts - Whether the API exists, whether motion is reduced and what the reader pretends.
 * @returns The path the change takes.
 *
 * @example
 * ```ts
 * choosePath({ hasApi: true, isMotionReduced: false, simulation: 'none' }) // => 'view-transition'
 * choosePath({ hasApi: true, isMotionReduced: true, simulation: 'none' }) // => 'plain-reduced'
 * choosePath({ hasApi: false, isMotionReduced: false, simulation: 'none' }) // => 'plain-unsupported'
 * ```
 */
export function choosePath({
  hasApi,
  isMotionReduced,
  simulation,
}: PathFacts): SwapPath {
  // Less motion asked for, for real or by pretence, wins over everything else
  if (isMotionReduced || simulation === 'reduced') {
    return 'plain-reduced'
  }
  // No API in the browser, for real or by pretence, leaves only the plain swap
  if (!hasApi || simulation === 'no-api') {
    return 'plain-unsupported'
  }
  return 'view-transition'
}

/**
 * Names the state of the gallery for the status panel.
 *
 * @param state - The gallery's state.
 * @returns `running` while a transition is on its way, else the view on screen.
 *
 * @example
 * ```ts
 * phaseOf(initialViewTransitionState()) // => 'list'
 * ```
 */
export function phaseOf(state: ViewTransitionState): Phase {
  // A transition on its way outranks the view it is moving to
  return state.isRunning ? 'running' : state.view
}

/**
 * Says in words which path the last change took, for the status panel.
 *
 * @param path - The path of the last change, `null` before the first.
 * @returns A short phrase, such as `animated by startViewTransition`.
 *
 * @example
 * ```ts
 * describePath(null) // => 'no change yet'
 * ```
 */
export function describePath(path: SwapPath | null): string {
  // Before the first press there is no path to name
  if (path === null) {
    return 'no change yet'
  }
  return PATH_NAMES[path]
}

/**
 * The rules of the gallery: a card or Back changes the view (and a change that arrives while a transition runs is
 * ignored, as the buttons ignore a press then), a transition ends, and the reader picks what to pretend.
 *
 * The specimen runs it with `useReducer`.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * viewTransitionReducer(initialViewTransitionState(), {
 *   type: 'go', to: 'detail', id: 'birch-row', path: 'plain-reduced',
 * }).view // => 'detail'
 * ```
 */
export function viewTransitionReducer(
  state: ViewTransitionState,
  action: ViewTransitionAction,
): ViewTransitionState {
  // Each action moves the view its own way
  switch (action.type) {
    case 'share':
      // The tile that is about to open takes the shared name, so that the old picture holds it
      return { ...state, sharedId: action.id }
    case 'go': {
      // A press while a transition runs has nothing to start
      if (state.isRunning) {
        return state
      }
      const name = postcardById(action.id).name
      const sentences =
        action.to === 'detail' ? OPENED_SENTENCES : CLOSED_SENTENCES
      return {
        ...state,
        view: action.to,
        openId: action.to === 'detail' ? action.id : null,
        sharedId: action.id,
        isRunning: action.path === 'view-transition',
        lastPath: action.path,
        changeId: state.changeId + 1,
        message: `${action.to === 'detail' ? 'Opened' : 'Closed'} ${name}. ${sentences[action.path]}`,
      }
    }
    case 'finished':
      // The end of an older transition says nothing about the one on its way
      return action.changeId === state.changeId
        ? { ...state, isRunning: false }
        : state
    case 'simulate':
      return { ...state, simulation: action.simulation }
  }
}
