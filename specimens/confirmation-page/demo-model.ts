/** The request the demo types, letter by letter, in its first scene. */
const ASK_TEXT = 'Add a retry to the upload step'

/** The lines the agent answers with in the demo's second scene, one after the other. */
const ANSWER_LINES: readonly string[] = [
  'Found the upload step in sync.ts',
  'Wrapping the call in a retry, three tries',
  'One file changed, ready to apply',
]

/** The ids of the demo's three scenes, in the order they run. */
type DemoSceneId = 'ask' | 'answer' | 'approve'

/** What a scene is: its name, how many steps it takes to play, and how long a step and the pause after the last last. */
interface DemoScene {
  /** The scene's id. */
  readonly id: DemoSceneId
  /** What the scene shows, in words, for the caption and the state key. */
  readonly name: string
  /** How many steps the scene takes: letters typed, lines shown, or the one press. */
  readonly steps: number
  /** How long each step lasts, in milliseconds. */
  readonly stepMs: number
  /** How long the scene rests once its last step is drawn, in milliseconds, so that a reader can take it in. */
  readonly holdMs: number
}

/** The three scenes of the loop as a table, so that the clock reads a row and never branches on a scene. */
const DEMO_SCENES: readonly DemoScene[] = [
  {
    id: 'ask',
    name: 'A request is typed',
    steps: ASK_TEXT.length,
    stepMs: 65,
    holdMs: 900,
  },
  {
    id: 'answer',
    name: 'The agent answers',
    steps: ANSWER_LINES.length,
    stepMs: 800,
    holdMs: 1400,
  },
  {
    id: 'approve',
    name: 'A change waits for approval',
    steps: 1,
    stepMs: 1500,
    holdMs: 1800,
  },
]

/** Where the demo is, and whether it is running. */
export interface DemoState {
  /** The place of the scene on show in {@link DEMO_SCENES}. */
  readonly sceneIndex: number
  /** How many steps of the scene are drawn. */
  readonly step: number
  /** Whether the loop is running; a paused demo stands on the frame it is on. */
  readonly isPlaying: boolean
  /** Whether the reader's system asked for less motion, which starts the demo stopped on its last frame. */
  readonly isReducedMotion: boolean
}

/** What can happen to the demo. */
type DemoAction =
  /** The next step is due. */
  | { readonly type: 'tick' }
  /** The reader pressed the control that pauses or plays the loop. */
  | { readonly type: 'toggle' }
  /** The system's motion setting is now `isOn`. */
  | { readonly type: 'reduced-motion'; readonly isOn: boolean }

/** The place of the last scene, the frame a reader who asked for less motion is given. */
const LAST_SCENE = DEMO_SCENES.length - 1

/**
 * Gives the state the demo starts in: running from the first letter, or, for a reader who asked for less motion,
 * stopped on the last frame, where the change waits for approval and nothing moves.
 *
 * The demo specimen calls it once, when it first renders.
 *
 * @param isReducedMotion - Whether the reader's system asked for less motion.
 * @returns The state to start in.
 *
 * @example
 * ```ts
 * initialDemoState(false) // => { sceneIndex: 0, step: 0, isPlaying: true, isReducedMotion: false }
 * ```
 */
export function initialDemoState(isReducedMotion: boolean): DemoState {
  // A reader who asked for less motion gets one still frame and chooses to play
  if (isReducedMotion) {
    return {
      sceneIndex: LAST_SCENE,
      step: DEMO_SCENES[LAST_SCENE]?.steps ?? 0,
      isPlaying: false,
      isReducedMotion: true,
    }
  }
  return { sceneIndex: 0, step: 0, isPlaying: true, isReducedMotion: false }
}

/**
 * Says how long until the next step, counted from the moment the state was drawn.
 *
 * The demo specimen hands it to the clock that ticks the loop.
 *
 * @param state - The demo's state.
 * @returns The delay in milliseconds, or `null` while the demo is paused and no step is due.
 *
 * @example
 * ```ts
 * delayOf({ sceneIndex: 0, step: 3, isPlaying: true, isReducedMotion: false }) // => 65
 * ```
 */
export function delayOf(state: DemoState): number | null {
  const scene = DEMO_SCENES[state.sceneIndex]
  // A paused demo has no step coming
  if (!state.isPlaying || scene === undefined) {
    return null
  }
  // The scene rests once its last step is drawn
  return state.step < scene.steps ? scene.stepMs : scene.holdMs
}

/**
 * Moves the demo on. A tick draws the next step, or, after the rest, the first step of the next scene, and the loop
 * wraps from the last scene to the first. The system's setting only matters when it changes: asking for less motion
 * stops the loop on its last frame, and allowing motion again starts it from the beginning; a setting that is
 * already what the state holds changes nothing, so a reader who pressed Play under reduced motion is not stopped.
 *
 * The demo specimen runs it in a reducer.
 *
 * @param state - The state before the action.
 * @param action - What happened.
 * @returns The state after it.
 *
 * @example
 * ```ts
 * demoReducer({ sceneIndex: 0, step: 31, isPlaying: true, isReducedMotion: false }, { type: 'tick' })
 * // => { sceneIndex: 1, step: 0, isPlaying: true, isReducedMotion: false }
 * ```
 */
export function demoReducer(state: DemoState, action: DemoAction): DemoState {
  // Each action is one kind of change
  switch (action.type) {
    case 'tick': {
      const scene = DEMO_SCENES[state.sceneIndex]
      // A tick with no scene on show cannot happen; the state is left as it is
      if (scene === undefined) {
        return state
      }
      // The scene still has steps to draw
      if (state.step < scene.steps) {
        return { ...state, step: state.step + 1 }
      }
      return {
        ...state,
        sceneIndex: (state.sceneIndex + 1) % DEMO_SCENES.length,
        step: 0,
      }
    }
    case 'toggle':
      return { ...state, isPlaying: !state.isPlaying }
    case 'reduced-motion':
      // A setting that already holds changes nothing
      if (action.isOn === state.isReducedMotion) {
        return state
      }
      return initialDemoState(action.isOn)
  }
}

/**
 * Gives the letters of the request that are typed so far.
 *
 * @param state - The demo's state.
 * @returns Nothing before the first scene, the typed part during it and the whole request after it.
 *
 * @example
 * ```ts
 * typedTextOf({ sceneIndex: 0, step: 7, isPlaying: true, isReducedMotion: false }) // => 'Add a r'
 * ```
 */
export function typedTextOf(state: DemoState): string {
  return state.sceneIndex === 0 ? ASK_TEXT.slice(0, state.step) : ASK_TEXT
}

/**
 * Gives the lines of the answer that are shown so far.
 *
 * @param state - The demo's state.
 * @returns None in the first scene, the lines drawn so far in the second and all of them after it.
 *
 * @example
 * ```ts
 * answerLinesOf({ sceneIndex: 1, step: 2, isPlaying: true, isReducedMotion: false }).length // => 2
 * ```
 */
export function answerLinesOf(state: DemoState): readonly string[] {
  // The answer is drawn in the second scene and kept in the third
  if (state.sceneIndex === 0) {
    return []
  }
  return state.sceneIndex === 1
    ? ANSWER_LINES.slice(0, state.step)
    : ANSWER_LINES
}

/**
 * Says what the caption under the demo reads for the scene on show.
 *
 * @param state - The demo's state.
 * @returns The scene's place and name, such as "Scene 2 of 3: The agent answers".
 *
 * @example
 * ```ts
 * captionOf({ sceneIndex: 1, step: 0, isPlaying: true, isReducedMotion: false }) // => 'Scene 2 of 3: The agent answers'
 * ```
 */
export function captionOf(state: DemoState): string {
  const name = DEMO_SCENES[state.sceneIndex]?.name ?? ''
  return `Scene ${String(state.sceneIndex + 1)} of ${String(DEMO_SCENES.length)}: ${name}`
}
