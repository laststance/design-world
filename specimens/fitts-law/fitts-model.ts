/**
 * The data and the rules of the Fitts's law specimen: the nine targets (three sizes at three distances), where each one
 * stands on the board, the index of difficulty the sources define, the reducer that times one press after another, and
 * the numbers the results are made of. Pure TypeScript with no DOM and no clock: a time comes in as an argument, so that
 * every rule is tested with no timer at all.
 *
 * The board is 100 units wide and 100 units tall, and the sizes and the distances are written in those units. A target
 * is a fraction of the board, so the index of difficulty (a ratio of two lengths) means the same on a phone and on a
 * desktop.
 */

/** How wide a target is: three steps, the smallest still a 44 px touch target on a phone. */
type SizeKey = 'small' | 'medium' | 'large'

/** How far the target stands from the Start button, centre to centre. */
type DistanceKey = 'near' | 'middle' | 'far'

/** How a press was made: a mouse or a pen, a finger, or the keyboard (or anything that clicks without a pointer). */
export type InputKind = 'pointer' | 'touch' | 'keyboard'

/** Where the specimen is: waiting for Start, a target on show, a miss, a hit, the end of a round, or just cleared. */
type Phase = 'waiting' | 'target-shown' | 'miss' | 'hit' | 'finished' | 'reset'

/** The name the page gives each {@link Phase}. */
export const PHASE_NAMES: Readonly<Record<Phase, string>> = {
  waiting: 'Waiting',
  'target-shown': 'Target shown',
  miss: 'Miss',
  hit: 'Hit',
  finished: 'Finished',
  reset: 'Reset',
}

/** One kind of target: a size at a distance. */
export interface Condition {
  /** How wide the target is. */
  readonly size: SizeKey
  /** How far from Start it stands. */
  readonly distance: DistanceKey
}

/** The sizes, smallest first: the order the results table lists its rows in. */
export const SIZE_KEYS: readonly SizeKey[] = ['small', 'medium', 'large']

/** The distances, nearest first: the order the results table lists its columns in. */
export const DISTANCE_KEYS: readonly DistanceKey[] = ['near', 'middle', 'far']

/** The words the page uses for each size. */
export const SIZE_LABELS: Readonly<Record<SizeKey, string>> = {
  small: 'Small',
  medium: 'Medium',
  large: 'Large',
}

/** The words the page uses for each distance. */
export const DISTANCE_LABELS: Readonly<Record<DistanceKey, string>> = {
  near: 'Near',
  middle: 'Middle',
  far: 'Far',
}

/** The words the page uses for each way of pressing. */
export const INPUT_LABELS: Readonly<Record<InputKind, string>> = {
  pointer: 'Mouse or pen',
  touch: 'Touch',
  keyboard: 'Keyboard',
}

/** The ways of pressing, in the order the results list them: the keyboard last, in tables of its own. */
export const INPUT_KINDS: readonly InputKind[] = [
  'pointer',
  'touch',
  'keyboard',
]

/** A target's width in board units. The smallest is 13% of the board: 46 px on a phone, which a finger can still press. */
const SIZE_UNITS: Readonly<Record<SizeKey, number>> = {
  small: 13,
  medium: 20,
  large: 30,
}

/** A target's distance from the centre of Start, in board units. */
const DISTANCE_UNITS: Readonly<Record<DistanceKey, number>> = {
  near: 26,
  middle: 48,
  far: 72,
}

/** Where the centre of the Start button stands on the board, in board units. */
export const START_CENTRE = { x: 50, y: 90 } as const

/** The Start button's width in board units. */
export const START_UNITS = 16

/**
 * The directions the targets come from, as degrees above the board's horizontal line. They lean away from the straight
 * line so that the reader cannot aim before the target shows, and every one of them keeps the largest, farthest target
 * on the board (`fitts-model.test.ts` proves it for all nine).
 */
const ANGLES_DEGREES: readonly number[] = [90, 68, 112, 78, 102]

/** How many targets make one round: every size at every distance, once. */
export const ROUND_SIZE = 9

/**
 * The order of one round. The sizes and the distances are mixed so that no two targets in a row share either, and the
 * order never changes, so that two rounds of the same reader compare like with like.
 */
const ROUND_ORDER: readonly Condition[] = [
  { size: 'medium', distance: 'middle' },
  { size: 'small', distance: 'far' },
  { size: 'large', distance: 'near' },
  { size: 'small', distance: 'near' },
  { size: 'large', distance: 'far' },
  { size: 'medium', distance: 'near' },
  { size: 'small', distance: 'middle' },
  { size: 'large', distance: 'middle' },
  { size: 'medium', distance: 'far' },
]

/** The condition a round starts with, which stands in for an index that has no condition (it never happens). */
const FIRST_CONDITION: Condition = { size: 'medium', distance: 'middle' }

/**
 * The index of difficulty of a target, in bits, as NN/g and vocab.design write it: the base-2 logarithm of 2D/W, where
 * D is the distance to the target and W its width. A wider target and a nearer one make it smaller.
 *
 * {@link difficultyOf} calls it for the nine conditions, and the model's tests call it with the sources' own numbers.
 *
 * @param distance - The distance from the starting point to the centre of the target.
 * @param width - The width of the target along the direction of the move.
 * @returns The index of difficulty, in bits.
 *
 * @example
 * ```ts
 * indexOfDifficulty(48, 24) // => 2
 * ```
 */
export function indexOfDifficulty(distance: number, width: number): number {
  return Math.log2((2 * distance) / width)
}

/**
 * The index of difficulty of one of the nine conditions.
 *
 * The results table and the status line call it to show the bits beside each target.
 *
 * @param condition - A size at a distance.
 * @returns The index of difficulty, in bits.
 *
 * @example
 * ```ts
 * difficultyOf({ size: 'large', distance: 'near' }).toFixed(1) // => '0.8'
 * ```
 */
export function difficultyOf(condition: Condition): number {
  return indexOfDifficulty(
    DISTANCE_UNITS[condition.distance],
    SIZE_UNITS[condition.size],
  )
}

/**
 * The words that name a condition.
 *
 * @param condition - A size at a distance.
 * @returns For example `Small target, far`.
 *
 * @example
 * ```ts
 * conditionLabel({ size: 'small', distance: 'far' }) // => 'Small target, far'
 * ```
 */
export function conditionLabel(condition: Condition): string {
  return `${SIZE_LABELS[condition.size]} target, ${DISTANCE_LABELS[condition.distance].toLowerCase()}`
}

/**
 * Writes a number of bits the way the page shows it.
 *
 * @param bits - An index of difficulty.
 * @returns The number with one decimal and the unit.
 *
 * @example
 * ```ts
 * formatBits(3.4739) // => '3.5 bits'
 * ```
 */
export function formatBits(bits: number): string {
  return `${bits.toFixed(1)} bits`
}

/**
 * Writes a time the way the page shows it.
 *
 * @param milliseconds - A time in milliseconds.
 * @returns The rounded time with the unit.
 *
 * @example
 * ```ts
 * formatMilliseconds(1204.4) // => '1,204 ms'
 * ```
 */
export function formatMilliseconds(milliseconds: number): string {
  return `${Math.round(milliseconds).toLocaleString('en-US')} ms`
}

/**
 * Finds which of the nine conditions the n-th target of the reader is. Rounds repeat, so the tenth target is the first
 * condition again.
 *
 * @param trialIndex - How many targets the reader has already pressed.
 * @returns The condition of the next target.
 *
 * @example
 * ```ts
 * conditionAt(1) // => { size: 'small', distance: 'far' }
 * conditionAt(10) // => { size: 'small', distance: 'far' }
 * ```
 */
export function conditionAt(trialIndex: number): Condition {
  return ROUND_ORDER.at(trialIndex % ROUND_SIZE) ?? FIRST_CONDITION
}

/** Where a target stands on the board: its centre and its width, in board units (percent of the board's width). */
interface TargetPlacement {
  /** The centre's distance from the board's left edge. */
  readonly x: number
  /** The centre's distance from the board's top edge. */
  readonly y: number
  /** The target's width, which is also its height. */
  readonly width: number
}

/**
 * Works out where a target stands: the condition's distance from Start, in the direction the trial's angle gives.
 *
 * The board draws the target at this place, and the model's tests check that every target fits on the board.
 *
 * @param condition - The target's size and distance.
 * @param trialIndex - How many targets the reader has already pressed, which picks the direction.
 * @returns The target's centre and width.
 *
 * @example
 * ```ts
 * placeTarget({ size: 'large', distance: 'near' }, 0) // => { x: 50, y: 64, width: 30 }
 * ```
 */
export function placeTarget(
  condition: Condition,
  trialIndex: number,
): TargetPlacement {
  const angleDegrees =
    ANGLES_DEGREES.at(trialIndex % ANGLES_DEGREES.length) ?? 90
  const radians = (angleDegrees * Math.PI) / 180
  const distance = DISTANCE_UNITS[condition.distance]
  return {
    x: START_CENTRE.x + distance * Math.cos(radians),
    y: START_CENTRE.y - distance * Math.sin(radians),
    width: SIZE_UNITS[condition.size],
  }
}

/** The directions the model uses, which the tests walk to prove that every target fits on the board. */
export const ANGLE_COUNT = ANGLES_DEGREES.length

/**
 * Maps the `pointerType` of a pointer event to the way of pressing the page lists it under: a finger is touch, and a
 * mouse, a pen or anything else is a pointer.
 *
 * The target's pointer handler calls it for a press that came with a pointer.
 *
 * @param pointerType - The `pointerType` of a pointer event: `mouse`, `pen` or `touch`.
 * @returns The input kind.
 *
 * @example
 * ```ts
 * inputKindOf('touch') // => 'touch'
 * inputKindOf('mouse') // => 'pointer'
 * ```
 */
export function inputKindOf(pointerType: string): InputKind {
  return pointerType === 'touch' ? 'touch' : 'pointer'
}

/**
 * Turns the place of a press on the screen into a place on the board, in board units.
 *
 * The board's pointer handler calls it for a press outside the target, so that the miss can be marked where it landed.
 *
 * @param clientX - The press's distance from the left edge of the window.
 * @param clientY - The press's distance from the top edge of the window.
 * @param rectangle - The board's box on the screen.
 * @returns The place in board units; the centre of the board when the board has no size (it is not drawn).
 *
 * @example
 * ```ts
 * positionOnBoard(150, 60, { left: 100, top: 10, width: 200, height: 200 }) // => { x: 25, y: 25 }
 * ```
 */
export function positionOnBoard(
  clientX: number,
  clientY: number,
  rectangle: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>,
): { readonly x: number; readonly y: number } {
  // A board with no size cannot be measured: call it the centre
  if (rectangle.width === 0 || rectangle.height === 0) {
    return { x: 50, y: 50 }
  }
  return {
    x: ((clientX - rectangle.left) / rectangle.width) * 100,
    y: ((clientY - rectangle.top) / rectangle.height) * 100,
  }
}

/** One finished press: the target, how it was pressed and how long it took. */
export interface Press {
  /** Which press this is in the reader's run, from 1. */
  readonly number: number
  /** The target that was pressed. */
  readonly condition: Condition
  /** How it was pressed. */
  readonly input: InputKind
  /** The time from the moment the target showed to the press, in milliseconds, with the reader's reaction in it. */
  readonly timeMs: number
  /** How many presses landed outside the target before the one that hit. */
  readonly misses: number
}

/** The target on show: what it is, where it stands, when it showed and how often the reader missed it. */
interface ActiveTrial {
  /** The target's size and distance. */
  readonly condition: Condition
  /** The target's place on the board. */
  readonly placement: TargetPlacement
  /** The clock's reading when the target showed. */
  readonly shownAt: number
  /** How many presses landed outside the target so far. */
  readonly misses: number
  /** Where the last miss landed, in board units, or `null` before one. */
  readonly lastMiss: { readonly x: number; readonly y: number } | null
}

/** Everything the specimen draws from. */
export interface FittsState {
  /** Where the specimen is. */
  readonly phase: Phase
  /** Every press the reader has made since Reset, in order. */
  readonly presses: readonly Press[]
  /** The target on show, or `null` while there is none. */
  readonly active: ActiveTrial | null
}

/** What can happen to the specimen. */
export type FittsAction =
  /** The reader pressed Start: the next target shows. */
  | { readonly type: 'start'; readonly at: number }
  /** The reader pressed the target. */
  | {
      readonly type: 'press'
      readonly at: number
      readonly input: InputKind
    }
  /** The reader pressed the board outside the target, at a place in board units. */
  | { readonly type: 'miss'; readonly x: number; readonly y: number }
  /** The reader pressed Reset. */
  | { readonly type: 'reset' }

/**
 * The state the specimen starts in: no presses, no target, waiting for Start.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialFittsState().phase // => 'waiting'
 * ```
 */
export function initialFittsState(): FittsState {
  return { phase: 'waiting', presses: [], active: null }
}

/**
 * Tells whether a target is on show, so that a press on the board is a press on the task.
 *
 * @param phase - Where the specimen is.
 * @returns Whether the phase is `target-shown` or `miss`.
 *
 * @example
 * ```ts
 * isTrialRunning('miss') // => true
 * isTrialRunning('hit') // => false
 * ```
 */
export function isTrialRunning(phase: Phase): boolean {
  return phase === 'target-shown' || phase === 'miss'
}

/**
 * Says what one action does to the state. An action that makes no sense in the phase (a press with no target on show)
 * changes nothing.
 *
 * The specimen's `useReducer` calls it.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * fittsReducer(initialFittsState(), { type: 'start', at: 1000 }).phase // => 'target-shown'
 * ```
 */
export function fittsReducer(
  state: FittsState,
  action: FittsAction,
): FittsState {
  // Reset clears everything, whatever the phase
  if (action.type === 'reset') {
    return { phase: 'reset', presses: [], active: null }
  }
  // Start puts the first target on show
  if (action.type === 'start') {
    // A target is already on show: Start has nothing to do
    if (isTrialRunning(state.phase)) {
      return state
    }
    const condition = conditionAt(state.presses.length)
    return {
      ...state,
      phase: 'target-shown',
      active: {
        condition,
        placement: placeTarget(condition, state.presses.length),
        shownAt: action.at,
        misses: 0,
        lastMiss: null,
      },
    }
  }
  // Presses and misses need a target on show
  const trial = state.active
  // Without a target on show a press or a miss means nothing
  if (!isTrialRunning(state.phase) || trial === null) {
    return state
  }
  // A miss is a press that landed off the target
  if (action.type === 'miss') {
    return {
      ...state,
      phase: 'miss',
      active: {
        ...trial,
        misses: trial.misses + 1,
        lastMiss: { x: action.x, y: action.y },
      },
    }
  }
  const presses = [
    ...state.presses,
    {
      number: state.presses.length + 1,
      condition: trial.condition,
      input: action.input,
      timeMs: Math.round(action.at - trial.shownAt),
      misses: trial.misses,
    },
  ]
  return {
    phase: presses.length % ROUND_SIZE === 0 ? 'finished' : 'hit',
    presses,
    active: null,
  }
}

/**
 * Finds the target the page talks about: the one on show, or else the one Start brings next.
 *
 * @param state - The state.
 * @returns The target's size and distance.
 *
 * @example
 * ```ts
 * currentCondition(initialFittsState()) // => { size: 'medium', distance: 'middle' }
 * ```
 */
function currentCondition(state: FittsState): Condition {
  return state.active?.condition ?? conditionAt(state.presses.length)
}

/**
 * Writes the sentence under the state's name: what to do next, or what the last press did.
 *
 * The status panel shows it, and a screen reader hears it as the panel's live text.
 *
 * @param state - The state.
 * @returns One or two sentences.
 *
 * @example
 * ```ts
 * statusLine(initialFittsState()) // => 'Press Start. Next: Medium target, middle, 1.9 bits.'
 * ```
 */
export function statusLine(state: FittsState): string {
  const condition = currentCondition(state)
  const next = `${conditionLabel(condition)}, ${formatBits(difficultyOf(condition))}`
  const last = state.presses.at(-1)
  // Each phase says its own line
  switch (state.phase) {
    case 'target-shown':
      return `Press the highlighted target: ${next.toLowerCase()}.`
    case 'miss':
      return `Missed ${state.active?.misses ?? 0} time${state.active?.misses === 1 ? '' : 's'}. The clock keeps running: press the target.`
    case 'hit':
      return last === undefined
        ? 'Press Start.'
        : `Hit in ${formatMilliseconds(last.timeMs)} (${conditionLabel(last.condition).toLowerCase()}, ${INPUT_LABELS[last.input].toLowerCase()}). Press Start for the next target.`
    case 'finished':
      return `Round of ${ROUND_SIZE} done. Your results are below. Press Start for another round.`
    case 'reset':
      return `Cleared. Press Start. Next: ${next}.`
    case 'waiting':
      return `Press Start. Next: ${next}.`
  }
}

/** The mean time of the presses on one condition. */
interface CellSummary {
  /** The target. */
  readonly condition: Condition
  /** Its index of difficulty, in bits. */
  readonly difficulty: number
  /** How many presses it has. */
  readonly count: number
  /** The mean time of those presses in milliseconds, or `null` with none. */
  readonly meanMs: number | null
}

/**
 * Groups the presses of one way of pressing by target: nine cells, smallest size first and nearest first.
 *
 * Each way of pressing has its own table, so a keyboard press is never averaged with a mouse press.
 *
 * @param presses - Every press of the run.
 * @param input - The way of pressing to count.
 * @returns The nine cells.
 *
 * @example
 * ```ts
 * summariseCells(presses, 'pointer')[0]?.meanMs // => 905, the small target near Start
 * ```
 */
export function summariseCells(
  presses: readonly Press[],
  input: InputKind,
): CellSummary[] {
  return SIZE_KEYS.flatMap((size) =>
    DISTANCE_KEYS.map((distance) => {
      const condition: Condition = { size, distance }
      const times = presses
        .filter(
          (press) =>
            press.input === input &&
            press.condition.size === size &&
            press.condition.distance === distance,
        )
        .map((press) => press.timeMs)
      return {
        condition,
        difficulty: difficultyOf(condition),
        count: times.length,
        meanMs:
          times.length === 0
            ? null
            : times.reduce((sum, time) => sum + time, 0) / times.length,
      }
    }),
  )
}

/** A point of the reader's own run: the index of difficulty of a target and the time of one press on it. */
interface DifficultyPoint {
  /** The index of difficulty, in bits. */
  readonly bits: number
  /** The time of the press, in milliseconds. */
  readonly timeMs: number
}

/**
 * Fits the line `time = a + b × bits` through the points by least squares, the way Wikipedia says the constants of
 * Fitts's law are found: by regression on measured presses.
 *
 * @param points - The presses of one way of pressing.
 * @returns The intercept `a` (milliseconds) and the slope `b` (milliseconds per bit), or `null` with fewer than four
 * points or with every point at the same difficulty, where no line is defined.
 *
 * @example
 * ```ts
 * fitLine([{ bits: 1, timeMs: 400 }, { bits: 2, timeMs: 500 }, { bits: 3, timeMs: 600 }, { bits: 4, timeMs: 700 }])
 * // => { intercept: 300, slope: 100 }
 * ```
 */
export function fitLine(
  points: readonly DifficultyPoint[],
): { readonly intercept: number; readonly slope: number } | null {
  // Four points are the least that say anything about a line
  if (points.length < 4) {
    return null
  }
  const meanBits =
    points.reduce((sum, point) => sum + point.bits, 0) / points.length
  const meanTime =
    points.reduce((sum, point) => sum + point.timeMs, 0) / points.length
  const spread = points.reduce(
    (sum, point) => sum + (point.bits - meanBits) ** 2,
    0,
  )
  // Every point at the same difficulty: no slope to find
  if (spread === 0) {
    return null
  }
  const slope =
    points.reduce(
      (sum, point) => sum + (point.bits - meanBits) * (point.timeMs - meanTime),
      0,
    ) / spread
  return { intercept: meanTime - slope * meanBits, slope }
}

/** What a run of one way of pressing shows. */
export interface RunSummary {
  /** The cell with the lowest mean time. */
  readonly fastest: CellSummary
  /** The cell with the highest mean time. */
  readonly slowest: CellSummary
  /** Milliseconds each extra bit of difficulty cost in the reader's own presses, or `null` with too few presses. */
  readonly millisecondsPerBit: number | null
}

/**
 * Says what one way of pressing shows: the fastest and the slowest target, and how much each bit of difficulty cost.
 *
 * @param presses - Every press of the run.
 * @param input - The way of pressing to describe.
 * @returns The summary, or `null` until two different targets were pressed that way.
 *
 * @example
 * ```ts
 * describeRun(presses, 'pointer')?.fastest.condition // => { size: 'large', distance: 'near' }
 * ```
 */
export function describeRun(
  presses: readonly Press[],
  input: InputKind,
): RunSummary | null {
  const measured = summariseCells(presses, input).filter(
    (cell): cell is CellSummary & { readonly meanMs: number } =>
      cell.meanMs !== null,
  )
  const [first, ...others] = measured
  // One target, or none: there is nothing to compare yet
  if (first === undefined || others.length === 0) {
    return null
  }
  const fastest = others.reduce(
    (best, cell) => (cell.meanMs < best.meanMs ? cell : best),
    first,
  )
  const slowest = others.reduce(
    (worst, cell) => (cell.meanMs > worst.meanMs ? cell : worst),
    first,
  )
  const line = fitLine(
    presses
      .filter((press) => press.input === input)
      .map((press) => ({
        bits: difficultyOf(press.condition),
        timeMs: press.timeMs,
      })),
  )
  return {
    fastest,
    slowest,
    millisecondsPerBit: line === null ? null : line.slope,
  }
}

/**
 * Writes what a run shows, in the reader's own numbers: the fastest target, the slowest one and, with enough presses,
 * what each bit of difficulty cost.
 *
 * The results table draws it under the table of a way of pressing.
 *
 * @param summary - What the run shows.
 * @returns A few sentences.
 *
 * @example
 * ```ts
 * runSentence(summary) // => 'Fastest: large target, near (0.8 bits, 410 ms). Slowest: small target, far (3.5 bits, 905 ms). ...'
 * ```
 */
export function runSentence(summary: RunSummary): string {
  const fastest = `${conditionLabel(summary.fastest.condition).toLowerCase()} (${formatBits(summary.fastest.difficulty)}, ${formatMilliseconds(summary.fastest.meanMs ?? 0)})`
  const slowest = `${conditionLabel(summary.slowest.condition).toLowerCase()} (${formatBits(summary.slowest.difficulty)}, ${formatMilliseconds(summary.slowest.meanMs ?? 0)})`
  const head = `Fastest: ${fastest}. Slowest: ${slowest}.`
  // Too few presses for a line
  if (summary.millisecondsPerBit === null) {
    return `${head} Four presses of one kind give a line through your times.`
  }
  // A line that rises is the law showing; one that does not is noise
  if (summary.millisecondsPerBit > 0) {
    return `${head} In your own presses each extra bit of difficulty cost about ${formatMilliseconds(summary.millisecondsPerBit)}.`
  }
  return `${head} In your own presses the time did not grow with the difficulty: too few presses, or noise, hides the law.`
}
