/**
 * The rules of an odometer, with no DOM in them: how a value is kept in range and written, which way and through which
 * digits each reel rolls when the value changes, which columns appear or leave when the number grows or shrinks, and
 * which of the named states the odometer is in. The specimen's hook turns each plan into an animation and its
 * components only draw it.
 */

/** The lowest value the odometer shows. */
export const MIN_VALUE = 0

/** The highest value the odometer shows: seven digits, so that the number fits a phone's width. */
export const MAX_VALUE = 9_999_999

/** How long a reel rolls, in ms. */
export const ROLL_MS = 600

/** How much later each column to the left starts to roll than the one at its right, in ms: the ones turn first. */
export const ROLL_STAGGER_MS = 30

/** How many digits stand between two group separators (thousands). */
const GROUP_SIZE = 3

/** The height of one cell of a reel, in em: each digit sits in a cell this tall. */
const CELL_HEIGHT_EM = 1.1

/** The way a reel rolls: up when the value rises, down when it falls. */
type RollDirection = 'up' | 'down'

/** One of the odometer's named states, which the page and its key say in words. */
type OdometerPhase =
  | 'idle'
  | 'rolling-up'
  | 'rolling-down'
  | 'digit-added'
  | 'digit-removed'
  | 'at-zero'
  | 'at-maximum'

/** The name of each state, as the page shows it. */
export const PHASE_NAMES: Readonly<Record<OdometerPhase, string>> = {
  idle: 'Idle',
  'rolling-up': 'Rolling up',
  'rolling-down': 'Rolling down',
  'digit-added': 'Digit added',
  'digit-removed': 'Digit removed',
  'at-zero': 'At zero',
  'at-maximum': 'At the maximum',
}

/** Everything the odometer's rules know. */
export interface OdometerState {
  /** The value the odometer shows, or rolls to. */
  readonly value: number
  /** The value the reels showed before the last change, which a roll starts from. */
  readonly previous: number
  /** Whether the reels are rolling from {@link OdometerState.previous} to {@link OdometerState.value}. */
  readonly isRolling: boolean
  /** How many changes have started a roll, so that a roll that ends late for an older change is told apart. */
  readonly rollId: number
  /** Whether the person asked their system for less motion: the digits then change at once. */
  readonly isMotionReduced: boolean
  /** The sentence that says what the last press did. */
  readonly message: string
}

/** What can happen to the odometer. */
export type OdometerAction =
  | { readonly type: 'set'; readonly value: number }
  | { readonly type: 'field'; readonly value: number | null }
  | { readonly type: 'settled'; readonly rollId: number }
  | { readonly type: 'motion'; readonly isReduced: boolean }

/**
 * Keeps a number a whole value of the odometer's range: a fraction is cut off, anything above the maximum becomes the
 * maximum, anything below zero (or no number at all) becomes zero.
 *
 * The reducer calls it for every value it takes, whether it came from a button, the field or the random draw.
 *
 * @param value - Any number.
 * @returns A whole number from {@link MIN_VALUE} to {@link MAX_VALUE}.
 *
 * @example
 * ```ts
 * clampValue(12_345_678) // => 9999999
 * clampValue(-4) // => 0
 * ```
 */
export function clampValue(value: number): number {
  // Not a number at all is the lowest value
  if (!Number.isFinite(value)) {
    return MIN_VALUE
  }
  return Math.min(MAX_VALUE, Math.max(MIN_VALUE, Math.trunc(value)))
}

/**
 * Writes a value the way the odometer shows it: digits with a comma between each group of three.
 *
 * The messages, the screen reader's text and the plan of the reels all read it.
 *
 * @param value - The value, a whole number.
 * @returns The value as text.
 *
 * @example
 * ```ts
 * formatValue(1248) // => '1,248'
 * ```
 */
export function formatValue(value: number): string {
  return value.toLocaleString('en-US')
}

/**
 * Draws a value for the Random button: first how many digits it has, then the digits, so that short and long numbers
 * are as likely as each other and the number of digits changes often.
 *
 * The Random button calls it with `Math.random`; the tests call it with a fixed source.
 *
 * @param random - A source of numbers from 0 up to, not including, 1.
 * @returns A whole number from 0 to {@link MAX_VALUE}.
 *
 * @example
 * ```ts
 * randomValueOf(() => 0.5) // => 5000
 * ```
 */
export function randomValueOf(random: () => number): number {
  const digits = 1 + Math.floor(random() * 7)
  return clampValue(Math.floor(random() * 10 ** digits))
}

/**
 * Builds the state the odometer starts in: a value at rest.
 *
 * The specimen's reducer starts from it.
 *
 * @param value - The first value.
 * @param isMotionReduced - Whether the person asked for less motion.
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialOdometerState(1248, false).value // => 1248
 * ```
 */
export function initialOdometerState(
  value: number,
  isMotionReduced: boolean,
): OdometerState {
  return {
    value,
    previous: value,
    isRolling: false,
    rollId: 0,
    isMotionReduced,
    message: `Showing ${formatValue(value)}. Press a button or set a value.`,
  }
}

/**
 * Names the state the odometer is in: while it rolls, by the way it rolls and by a digit that appears or leaves; at rest,
 * by the end of the range it stands at, else Idle.
 *
 * The status panel reads it on every render.
 *
 * @param state - The odometer's state.
 * @returns One of the seven named states.
 *
 * @example
 * ```ts
 * phaseOf({ ...initialOdometerState(0, false) }) // => 'at-zero'
 * ```
 */
export function phaseOf(state: OdometerState): OdometerPhase {
  // A roll is named by what it does to the number of digits first, then by its way
  if (state.isRolling) {
    const before = String(state.previous).length
    const after = String(state.value).length
    // A number that grew a place has a digit coming in
    if (after > before) {
      return 'digit-added'
    }
    // A number that shrank a place has a digit going out
    if (after < before) {
      return 'digit-removed'
    }
    return state.value > state.previous ? 'rolling-up' : 'rolling-down'
  }
  // At rest, the two ends of the range are states of their own
  if (state.value === MAX_VALUE) {
    return 'at-maximum'
  }
  return state.value === MIN_VALUE ? 'at-zero' : 'idle'
}

/**
 * Says what a press that changed nothing says: the value was already at that end of the range, or already that value.
 *
 * @param state - The state before the press.
 * @param requested - The value the press asked for, before it was kept in range.
 * @returns The sentence.
 */
function unchangedSentence(state: OdometerState, requested: number): string {
  // Asking for more than the range holds, when the odometer is at the top
  if (state.value === MAX_VALUE && requested > MAX_VALUE) {
    return `Nothing changed: ${formatValue(MAX_VALUE)} is the highest value.`
  }
  // Asking for less than the range holds, when the odometer is at the bottom
  if (state.value === MIN_VALUE && requested < MIN_VALUE) {
    return 'Nothing changed: 0 is the lowest value.'
  }
  return `Nothing changed: it already shows ${formatValue(state.value)}.`
}

/**
 * Applies a new value: starts a roll from the old one, or changes the digits at once when motion is reduced, or says
 * that nothing changed.
 *
 * @param state - The state before.
 * @param requested - The value asked for, before it is kept in range.
 * @returns The state after.
 */
function setTo(state: OdometerState, requested: number): OdometerState {
  const value = clampValue(requested)
  // Asking for the value it already shows rolls nothing
  if (value === state.value) {
    return { ...state, message: unchangedSentence(state, requested) }
  }
  // Less motion: the digits change at once, with no roll to wait for
  if (state.isMotionReduced) {
    return {
      ...state,
      value,
      previous: value,
      isRolling: false,
      message: `Changed to ${formatValue(value)} at once, with no roll.`,
    }
  }
  return {
    ...state,
    value,
    previous: state.value,
    isRolling: true,
    rollId: state.rollId + 1,
    message: `Rolled ${value > state.value ? 'up' : 'down'} to ${formatValue(value)}.`,
  }
}

/**
 * Applies a change of the person's motion setting: with less motion asked for, a roll on its way ends at once.
 *
 * @param state - The state before.
 * @param isReduced - Whether the person now asks for less motion.
 * @returns The state after.
 */
function motionChanged(
  state: OdometerState,
  isReduced: boolean,
): OdometerState {
  return {
    ...state,
    isMotionReduced: isReduced,
    // A roll cannot go on when motion is reduced
    ...(isReduced ? { previous: state.value, isRolling: false } : {}),
  }
}

/**
 * The odometer's reducer: applies what happened to the value and the roll.
 *
 * The specimen runs it with every button, every change of the field, the end of every roll and every change of the motion
 * setting.
 *
 * @param state - The state before the action.
 * @param action - What happened.
 * @returns The state after it.
 *
 * @example
 * ```ts
 * odometerReducer(initialOdometerState(8, false), { type: 'set', value: 9 }).isRolling // => true
 * ```
 */
export function odometerReducer(
  state: OdometerState,
  action: OdometerAction,
): OdometerState {
  // One case for each thing that can happen to the odometer
  switch (action.type) {
    case 'set':
      return setTo(state, action.value)
    case 'field':
      // A field that is empty for a moment, while a person retypes, asks for nothing
      return action.value === null ? state : setTo(state, action.value)
    case 'settled':
      // The end of a roll that a newer change has replaced says nothing about the odometer now
      return action.rollId === state.rollId
        ? { ...state, previous: state.value, isRolling: false }
        : state
    case 'motion':
      return motionChanged(state, action.isReduced)
  }
}

/** What one column of the number is, and what it does when the value changes. */
export interface ColumnPlan {
  /** The column's key, stable while the column stays: its place counted from the right. */
  readonly key: string
  /** The column's place counted from the right: 0 for the ones, 1 for the tens. */
  readonly place: number
  /** Whether a comma follows the column. */
  readonly hasSeparator: boolean
  /** The glyphs of the column's reel, top to bottom; an empty string is a blank cell. */
  readonly cells: readonly string[]
  /** The index of the cell that shows when a roll starts. */
  readonly startIndex: number
  /** The index of the cell that shows when the roll is over, and at rest. */
  readonly endIndex: number
  /** The way the reel rolls, or `null` when this column does not move. */
  readonly direction: RollDirection | null
  /** Whether the column appears with this change (the number grew a place). */
  readonly isNew: boolean
  /** Whether the column leaves with this change (the number shrank a place). */
  readonly isLeaving: boolean
}

/**
 * Gives the digit of a value at a place counted from the right, or an empty string beyond the number's length.
 *
 * @param value - The value.
 * @param place - 0 for the ones, 1 for the tens.
 * @returns One digit as text, or `''`.
 */
function digitAt(value: number, place: number): string {
  const digits = String(value)
  return digits.at(-1 - place) ?? ''
}

/**
 * Lists the glyphs a reel passes from one digit to another in a direction, both ends included. A digit that comes or
 * goes (one side is blank) passes nothing between: the reel has the two cells only. Between two digits the reel counts
 * through the digits in between, wrapping at 9 and 0.
 *
 * @param from - The digit the reel shows now, or `''`.
 * @param to - The digit it will show, or `''`.
 * @param direction - The way the value moves.
 * @returns The glyphs in the order the reel passes them.
 */
function pathBetween(
  from: string,
  to: string,
  direction: RollDirection,
): string[] {
  // A digit that comes or goes has no digits in between
  if (from === '' || to === '') {
    return [from, to]
  }
  const step = direction === 'up' ? 1 : 9
  const path = [from]
  let digit = Number(from)
  // Count one digit at a time, wrapping at 9 and 0, until the new digit
  while (String(digit) !== to) {
    digit = (digit + step) % 10
    path.push(String(digit))
  }
  return path
}

/**
 * Plans one column: what its reel holds, where it starts and ends, and whether it moves.
 *
 * @param from - The value before.
 * @param to - The value after.
 * @param place - The column's place counted from the right.
 * @returns The column's plan for a roll from `from` to `to`.
 */
function columnOf(from: number, to: number, place: number): ColumnPlan {
  const before = digitAt(from, place)
  const after = digitAt(to, place)
  const base = {
    key: `place-${String(place)}`,
    place,
    // A comma follows every third column, and goes with its column when the column goes
    hasSeparator: place > 0 && place % GROUP_SIZE === 0,
  }
  // A digit that stays does not move
  if (before === after) {
    return {
      ...base,
      cells: [after],
      startIndex: 0,
      endIndex: 0,
      direction: null,
      isNew: false,
      isLeaving: false,
    }
  }
  const direction: RollDirection = to > from ? 'up' : 'down'
  const path = pathBetween(before, after, direction)
  // A reel that rolls down shows its cells upside the other way round, so that the new digit comes from above
  const cells = direction === 'up' ? path : path.toReversed()
  return {
    ...base,
    cells,
    startIndex: direction === 'up' ? 0 : cells.length - 1,
    endIndex: direction === 'up' ? cells.length - 1 : 0,
    direction,
    isNew: before === '',
    isLeaving: after === '',
  }
}

/**
 * Plans every column of the number, from the highest place on the left to the ones on the right. At rest each column is
 * its digit alone; while it rolls, each column that changes holds the digits its reel passes, and a column that is new or
 * leaving is part of the plan until the roll is over.
 *
 * The specimen draws the plan and the roll hook animates it, on every render.
 *
 * @param previous - The value the reels showed before.
 * @param value - The value they show now, or roll to.
 * @param isRolling - Whether a roll from `previous` to `value` is on its way.
 * @returns The columns, left to right.
 *
 * @example
 * ```ts
 * planColumns(8, 9, true).map((column) => column.cells) // => [['8', '9']]
 * planColumns(9, 9, false).map((column) => column.cells) // => [['9']]
 * ```
 */
export function planColumns(
  previous: number,
  value: number,
  isRolling: boolean,
): ColumnPlan[] {
  const from = isRolling ? previous : value
  const places = Math.max(String(from).length, String(value).length)
  return Array.from({ length: places }, (_unused, index) =>
    columnOf(from, value, places - 1 - index),
  )
}

/**
 * Gives the transforms a reel animates between: the offset of its start cell and of its end cell, each the cell height
 * times the cell's index, upwards.
 *
 * The roll hook gives them to the browser as the two keyframes of a reel's animation.
 *
 * @param column - A column that rolls.
 * @returns The start and the end transform.
 *
 * @example
 * ```ts
 * rollTransforms({ ...column, startIndex: 0, endIndex: 1 }) // => { from: 'translateY(-0em)', to: 'translateY(-1.1em)' }
 * ```
 */
export function rollTransforms(
  column: Pick<ColumnPlan, 'startIndex' | 'endIndex'>,
): { from: string; to: string } {
  return {
    from: transformAt(column.startIndex),
    to: transformAt(column.endIndex),
  }
}

/**
 * Gives the transform that shows one cell of a reel in its window.
 *
 * @param index - The cell's index, which may be a fraction while a sample holds a roll half way.
 * @returns The CSS transform.
 *
 * @example
 * ```ts
 * transformAt(2) // => 'translateY(-2.2em)'
 * ```
 */
export function transformAt(index: number): string {
  // The sum is rounded so that 3 × 1.1 does not print as 3.3000000000000003
  return `translateY(-${String(Math.round(index * CELL_HEIGHT_EM * 100) / 100)}em)`
}
