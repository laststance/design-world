/** The width of a lane's field, in pixels. */
export const FIELD_WIDTH_PX = 232

/** The height of a lane's field, in pixels. */
export const FIELD_HEIGHT_PX = 132

/** The side of the box that moves, in pixels. */
export const BOX_SIZE_PX = 32

/** How far one press moves the box, in pixels. */
const STEP_PX = 50

/** How long one move takes, in milliseconds. */
export const MOVE_DURATION_MS = 1000

/** How long the demo waits between its two presses, in milliseconds. */
export const DEMO_GAP_MS = 400

/** How far apart the points of a drawn path are in time, in milliseconds. */
const PATH_STEP_MS = 20

/** The farthest right the box's top-left corner can go. */
const MAX_X_PX = FIELD_WIDTH_PX - BOX_SIZE_PX

/** The farthest down the box's top-left corner can go. */
const MAX_Y_PX = FIELD_HEIGHT_PX - BOX_SIZE_PX

/** A jump shorter than this, in pixels, is not a jump: the eye cannot tell it from a smooth path. */
const JUMP_MIN_PX = 0.5

/** A place in a field, in pixels from its top-left corner. */
export interface Point {
  readonly x: number
  readonly y: number
}

/** The four directions a press moves the box. */
export type Direction = 'left' | 'right' | 'up' | 'down'

/** What one press adds to the box's place, by direction. */
const STEPS: Readonly<Record<Direction, Point>> = {
  left: { x: -STEP_PX, y: 0 },
  right: { x: STEP_PX, y: 0 },
  up: { x: 0, y: -STEP_PX },
  down: { x: 0, y: STEP_PX },
}

/** The name each direction goes by on its button. */
export const DIRECTION_NAMES: Readonly<Record<Direction, string>> = {
  left: 'Left',
  right: 'Right',
  up: 'Up',
  down: 'Down',
}

/**
 * How a lane puts a new move on the moves that are running. `replace` lets the newest move win, so the older ones stop
 * showing; `add` sums them; `cut` is no animation at all: the box goes to its end place at once, which is what reduced
 * motion and a browser without the needed API get.
 */
export type LaneMode = 'replace' | 'add' | 'cut'

/** The mode of each lane. */
export interface LaneModes {
  /** The mode of the lane that uses `composite: 'replace'`. */
  readonly replace: LaneMode
  /** The mode of the lane that uses `composite: 'add'`. */
  readonly add: LaneMode
}

/** One press: when it came, and the places the box was told to go from and to. */
export interface Press {
  /** The press's number in the specimen, unique. */
  readonly id: number
  /** The press's direction. */
  readonly direction: Direction
  /** When it came, in milliseconds after the first press of its series. */
  readonly atMs: number
  /** The place the previous move ended at: where this move starts from. */
  readonly from: Point
  /** The place this move ends at. */
  readonly to: Point
}

/** A jump of the box: it was on screen at `from` and the next picture put it at `to`. */
export interface Jump {
  /** When it happened, in milliseconds after the first press of the series. */
  readonly atMs: number
  /** Where the box was drawn just before. */
  readonly from: Point
  /** Where the box was drawn just after. */
  readonly to: Point
}

/**
 * Names the state of the specimen for the status panel. `cut` is the state of a lane that has no animation to show:
 * reduced motion, or a browser without the Web Animations API.
 */
type Phase = 'idle' | 'one-move' | 'stacked' | 'settled' | 'cut'

/** The facts the specimen knows. */
export interface AdditiveState {
  /** Where the boxes were at rest when the series began. */
  readonly origin: Point
  /** The presses of the series, in order. */
  readonly presses: readonly Press[]
  /** The time of the series' first press on the page's clock, in milliseconds. */
  readonly seriesStartMs: number
  /** Whether a move is still on its way. */
  readonly isRunning: boolean
  /** Whether the last press was made without animation. */
  readonly didCut: boolean
  /** The mode each lane had when the last press was made, so that the page knows how to draw its path and its boxes. */
  readonly modes: LaneModes
  /** How many presses have been made in all, so that each has its own id. */
  readonly pressCount: number
  /** How many times the specimen was reset, so that the page can clear its boxes. */
  readonly resetId: number
  /** The sentence that says what the last press did. */
  readonly message: string
}

/** What happens to the specimen. */
export type AdditiveAction =
  | {
      readonly type: 'press'
      readonly direction: Direction
      readonly nowMs: number
      readonly modes: LaneModes
    }
  | { readonly type: 'settled'; readonly pressId: number }
  | { readonly type: 'reset' }

/** The name each state goes by on the page. */
export const PHASE_NAMES: Readonly<Record<Phase, string>> = {
  idle: 'Idle',
  'one-move': 'One move running',
  stacked: 'Moves stacked',
  settled: 'Settled',
  cut: 'Cut to the end',
}

/** The sentence a specimen that nobody has touched shows. */
const FIRST_MESSAGE =
  'Press a direction, then press another while the box is still moving. Both lanes end in the same place, by different roads.'

/** The origin of both lanes at the start. */
const ORIGIN: Point = { x: 0, y: 0 }

/**
 * Makes the specimen as it first appears: both boxes at the top-left corner, no press made.
 *
 * The specimen calls it once, as the reducer's starting state.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialAdditiveState().presses // => []
 * ```
 */
export function initialAdditiveState(): AdditiveState {
  return {
    origin: ORIGIN,
    presses: [],
    seriesStartMs: 0,
    isRunning: false,
    didCut: false,
    modes: { replace: 'replace', add: 'add' },
    pressCount: 0,
    resetId: 0,
    message: FIRST_MESSAGE,
  }
}

/** What decides how the lanes move. */
interface MotionFacts {
  /** Whether the browser can run Web Animations (`element.animate`). */
  readonly canAnimate: boolean
  /** Whether the browser accepts `composite: 'add'` on a keyframe effect. */
  readonly hasComposite: boolean
  /** Whether the reader's system asks for less motion. */
  readonly isMotionReduced: boolean
}

/**
 * Chooses the mode of each lane. Reduced motion cuts both. A browser without Web Animations cuts both, and a browser that
 * has them but not `composite: 'add'` cuts only the Add lane, which has nothing else it could do.
 *
 * The specimen asks it on every press.
 *
 * @param facts - What the browser can do and what the reader asked for.
 * @returns The mode of each lane.
 *
 * @example
 * ```ts
 * laneModesFor({ canAnimate: true, hasComposite: true, isMotionReduced: false }) // => { replace: 'replace', add: 'add' }
 * laneModesFor({ canAnimate: true, hasComposite: true, isMotionReduced: true }) // => { replace: 'cut', add: 'cut' }
 * ```
 */
export function laneModesFor({
  canAnimate,
  hasComposite,
  isMotionReduced,
}: MotionFacts): LaneModes {
  // Less motion asked for, or nothing to animate with: both boxes go straight to the end
  if (isMotionReduced || !canAnimate) {
    return { replace: 'cut', add: 'cut' }
  }
  return { replace: 'replace', add: hasComposite ? 'add' : 'cut' }
}

/**
 * Keeps a place inside the field: the box never leaves it.
 *
 * @param point - A place.
 * @returns The nearest place the box can stand on.
 *
 * @example
 * ```ts
 * clampPoint({ x: 250, y: -10 }) // => { x: 200, y: 0 }
 * ```
 */
export function clampPoint(point: Point): Point {
  return {
    x: Math.min(MAX_X_PX, Math.max(0, point.x)),
    y: Math.min(MAX_Y_PX, Math.max(0, point.y)),
  }
}

/**
 * Finds the place the boxes end at once every move of a series is over.
 *
 * @param origin - Where the series began.
 * @param presses - The presses of the series.
 * @returns The `to` of the last press, or the origin when there is none.
 *
 * @example
 * ```ts
 * destinationOf({ x: 0, y: 0 }, []) // => { x: 0, y: 0 }
 * ```
 */
export function destinationOf(origin: Point, presses: readonly Press[]): Point {
  return presses.at(-1)?.to ?? origin
}

/**
 * Tells whether a press in a direction would move the box at all. At a wall it would not, and the button says so.
 *
 * @param place - Where the box will be when the moves in hand are over.
 * @param direction - The direction.
 * @returns Whether the box would end somewhere else.
 *
 * @example
 * ```ts
 * canMove({ x: 200, y: 0 }, 'right') // => false
 * ```
 */
export function canMove(place: Point, direction: Direction): boolean {
  const step = STEPS[direction]
  const next = clampPoint({ x: place.x + step.x, y: place.y + step.y })
  return next.x !== place.x || next.y !== place.y
}

/**
 * Picks the two presses of the demo: one across, then one down, each turned round at a wall so that both always move the
 * box. The demo presses the first at once and the second {@link DEMO_GAP_MS} later, while the first is still running.
 *
 * The demo button calls it with the place the box will be at.
 *
 * @param place - Where the box will be when the moves in hand are over.
 * @returns The first direction and the second.
 *
 * @example
 * ```ts
 * demoDirectionsFor({ x: 0, y: 0 }) // => ['right', 'down']
 * demoDirectionsFor({ x: 200, y: 100 }) // => ['left', 'up']
 * ```
 */
export function demoDirectionsFor(
  place: Point,
): readonly [Direction, Direction] {
  const first: Direction = canMove(place, 'right') ? 'right' : 'left'
  const step = STEPS[first]
  const afterFirst = clampPoint({ x: place.x + step.x, y: place.y + step.y })
  const second: Direction = canMove(afterFirst, 'down') ? 'down' : 'up'
  return [first, second]
}

/**
 * Finds how far through a move the clock is.
 *
 * @param press - The move.
 * @param nowMs - The time, in milliseconds after the first press of the series.
 * @returns A number from 0 to 1.
 */
function progressOf(press: Press, nowMs: number): number {
  return Math.min(1, Math.max(0, (nowMs - press.atMs) / MOVE_DURATION_MS))
}

/**
 * Finds a point a fraction of the way between two points.
 *
 * @param from - The start.
 * @param to - The end.
 * @param fraction - How far, from 0 to 1.
 * @returns The point.
 */
function lerp(from: Point, to: Point, fraction: number): Point {
  return {
    x: from.x + (to.x - from.x) * fraction,
    y: from.y + (to.y - from.y) * fraction,
  }
}

/**
 * Finds where a lane draws the box at a moment. This is what the lane's animations compute in the browser, written out so
 * that a path can be drawn and the animations can be checked against it.
 *
 * - `replace`: the newest move that has started draws the box, from the place the previous move *ended at* to its own.
 *   The older moves are hidden, so the box jumps when a move starts before the last one ended.
 * - `add`: every move that has started adds the part of its distance it has done, so the box never jumps.
 * - `cut`: the box is at the end of the newest move that has started.
 *
 * @param mode - The lane's mode.
 * @param origin - Where the series began.
 * @param presses - The presses of the series.
 * @param nowMs - The time, in milliseconds after the first press of the series.
 * @returns The place the box is drawn at.
 *
 * @example
 * ```ts
 * const press = { id: 1, direction: 'right', atMs: 0, from: { x: 0, y: 0 }, to: { x: 50, y: 0 } } as const
 * positionAt('add', { x: 0, y: 0 }, [press], 500) // => { x: 25, y: 0 }
 * ```
 */
export function positionAt(
  mode: LaneMode,
  origin: Point,
  presses: readonly Press[],
  nowMs: number,
): Point {
  const started = presses.filter((press) => press.atMs <= nowMs)
  const newest = started.at(-1)
  // Before the first press the box is where the series began
  if (newest === undefined) {
    return origin
  }
  // Each mode finds the box's place its own way
  switch (mode) {
    case 'cut':
      return newest.to
    case 'replace':
      return lerp(newest.from, newest.to, progressOf(newest, nowMs))
    case 'add':
      // Each started move adds its own distance, as far as it has gone
      return started.reduce<Point>((sum, press) => {
        const part = lerp(
          { x: 0, y: 0 },
          { x: press.to.x - press.from.x, y: press.to.y - press.from.y },
          progressOf(press, nowMs),
        )
        return { x: sum.x + part.x, y: sum.y + part.y }
      }, origin)
  }
}

/**
 * Finds when the last move of a series is over.
 *
 * @param presses - The presses of the series.
 * @returns The time, in milliseconds after the first press, or 0 when there is none.
 *
 * @example
 * ```ts
 * endOf([]) // => 0
 * ```
 */
export function endOf(presses: readonly Press[]): number {
  const last = presses.at(-1)
  return last === undefined ? 0 : last.atMs + MOVE_DURATION_MS
}

/**
 * Draws the path a lane's box takes: its place every {@link PATH_STEP_MS} from the first press to the end of the last move.
 * A `cut` lane has no road to draw, so its path joins the places the box was put at, in order.
 *
 * @param mode - The lane's mode.
 * @param origin - Where the series began.
 * @param presses - The presses of the series.
 * @returns The points of the path, starting at the origin.
 *
 * @example
 * ```ts
 * pathOf('cut', { x: 0, y: 0 }, []) // => [{ x: 0, y: 0 }]
 * ```
 */
export function pathOf(
  mode: LaneMode,
  origin: Point,
  presses: readonly Press[],
): readonly Point[] {
  // A lane that cuts has only the places it was put at
  if (mode === 'cut') {
    return [origin, ...presses.map((press) => press.to)]
  }
  const points: Point[] = [origin]
  const lastMs = endOf(presses)
  // One point for each step of the clock
  for (let nowMs = PATH_STEP_MS; nowMs < lastMs; nowMs += PATH_STEP_MS) {
    points.push(positionAt(mode, origin, presses, nowMs))
  }
  points.push(positionAt(mode, origin, presses, lastMs))
  return points
}

/**
 * Finds the jumps of a lane: the moments a new move started and the box was drawn somewhere else than the moment before.
 * Only `replace` jumps. A move that starts after the last one ended makes none, because the box is already at the place
 * the new move starts from.
 *
 * @param mode - The lane's mode.
 * @param origin - Where the series began.
 * @param presses - The presses of the series.
 * @returns The jumps, in order.
 *
 * @example
 * ```ts
 * jumpsOf('add', { x: 0, y: 0 }, []) // => []
 * ```
 */
export function jumpsOf(
  mode: LaneMode,
  origin: Point,
  presses: readonly Press[],
): readonly Jump[] {
  // Only a lane where the newest move replaces the older ones can jump
  if (mode !== 'replace') {
    return []
  }
  const jumps: Jump[] = []
  presses.forEach((press, index) => {
    // The first press has nothing before it to jump from
    if (index === 0) {
      return
    }
    const before = positionAt(mode, origin, presses, press.atMs - 1e-6)
    const after = press.from
    // A shift the eye cannot see is no jump
    if (Math.hypot(after.x - before.x, after.y - before.y) >= JUMP_MIN_PX) {
      jumps.push({ atMs: press.atMs, from: before, to: after })
    }
  })
  return jumps
}

/**
 * Names the state of the specimen for the status panel.
 *
 * @param state - The specimen's state.
 * @returns `cut` when the last press made no animation, else how many moves are in hand.
 *
 * @example
 * ```ts
 * phaseOf(initialAdditiveState()) // => 'idle'
 * ```
 */
export function phaseOf(state: AdditiveState): Phase {
  // Nothing has been pressed
  if (state.presses.length === 0) {
    return 'idle'
  }
  // A lane that cut has no move to run
  if (state.didCut) {
    return 'cut'
  }
  // Moves still running: one, or several on top of each other
  if (state.isRunning) {
    return state.presses.length > 1 ? 'stacked' : 'one-move'
  }
  return 'settled'
}

/**
 * Says where a place is, for a readout.
 *
 * @param point - The place.
 * @returns The place as `(x, y)` in whole pixels.
 *
 * @example
 * ```ts
 * describePoint({ x: 50, y: 0 }) // => '(50, 0)'
 * ```
 */
export function describePoint(point: Point): string {
  return `(${String(Math.round(point.x))}, ${String(Math.round(point.y))})`
}

/**
 * Writes the sentence that says what a press did.
 *
 * @param state - The state before the press.
 * @param press - The press.
 * @param modes - The mode of each lane.
 * @param presses - The presses of the series with this one added.
 * @returns The sentence.
 */
function messageOf(
  state: AdditiveState,
  press: Press,
  modes: LaneModes,
  presses: readonly Press[],
): string {
  const name = DIRECTION_NAMES[press.direction]
  // Without animation the boxes go straight to the end
  if (modes.replace === 'cut' && modes.add === 'cut') {
    return `Pressed ${name}. Both boxes went straight to ${describePoint(press.to)}: nothing moves.`
  }
  // A browser without composite add leaves the Add lane nothing to add with
  if (modes.add === 'cut') {
    return `Pressed ${name}. This browser has no composite add, so the Add lane cut to ${describePoint(press.to)} while the Replace lane ran.`
  }
  // The first press of a series has nothing to stack on
  if (!state.isRunning || state.presses.length === 0) {
    return `Pressed ${name}. One move is running in each lane, ending at ${describePoint(press.to)}.`
  }
  const jump = jumpsOf(modes.replace, state.origin, presses).at(-1)
  const jumpWords =
    jump === undefined
      ? 'The Replace lane did not jump.'
      : `The Replace lane jumped ${String(Math.round(Math.hypot(jump.to.x - jump.from.x, jump.to.y - jump.from.y)))} px.`
  return `Pressed ${name} ${String(Math.round(press.atMs))} ms in, while the last move was still running. ${jumpWords} The Add lane carried on.`
}

/**
 * The rules of the specimen: a press adds a move (a series begins when the boxes are at rest, and goes on while a move is
 * still running), a move ends, and Reset puts the boxes back in the corner. A press at a wall changes nothing but the sentence.
 *
 * The specimen runs it with `useReducer`.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * additiveReducer(initialAdditiveState(), {
 *   type: 'press', direction: 'right', nowMs: 1000, modes: { replace: 'replace', add: 'add' },
 * }).presses.length // => 1
 * ```
 */
export function additiveReducer(
  state: AdditiveState,
  action: AdditiveAction,
): AdditiveState {
  // Each action moves the state its own way
  switch (action.type) {
    case 'press': {
      const didCut =
        action.modes.replace === 'cut' && action.modes.add === 'cut'
      // Cut presses have no move to wait for, so they all join one series: its road shows every place the boxes were put at
      const continuesCuts = didCut && state.didCut
      // A new series begins from the place the last one ended at
      const isNewSeries = !state.isRunning && !continuesCuts
      const origin = isNewSeries
        ? destinationOf(state.origin, state.presses)
        : state.origin
      const kept = isNewSeries ? [] : state.presses
      const from = destinationOf(origin, kept)
      const step = STEPS[action.direction]
      const to = clampPoint({ x: from.x + step.x, y: from.y + step.y })
      // A press at a wall has no move to make
      if (to.x === from.x && to.y === from.y) {
        return {
          ...state,
          message: `${DIRECTION_NAMES[action.direction]} has nothing to move: the box is at the edge of the field.`,
        }
      }
      const seriesStartMs = isNewSeries ? action.nowMs : state.seriesStartMs
      const press: Press = {
        id: state.pressCount + 1,
        direction: action.direction,
        atMs: action.nowMs - seriesStartMs,
        from,
        to,
      }
      const presses = [...kept, press]
      return {
        ...state,
        origin,
        presses,
        seriesStartMs,
        // A cut has no move to wait for
        isRunning: !didCut,
        didCut,
        modes: action.modes,
        pressCount: state.pressCount + 1,
        message: messageOf(
          { ...state, origin, presses: kept },
          press,
          action.modes,
          presses,
        ),
      }
    }
    case 'settled':
      // The end of an older move says nothing about the newest
      return action.pressId === state.pressCount
        ? { ...state, isRunning: false }
        : state
    case 'reset':
      return {
        ...initialAdditiveState(),
        pressCount: state.pressCount,
        resetId: state.resetId + 1,
        message: 'Both boxes are back in the corner.',
      }
  }
}
