/** How many blocks the made-up page holds. */
export const BLOCK_COUNT = 5

/** How long a combo waits for the next mark before it ends, in milliseconds. */
export const COMBO_WINDOW_MS = 10_000

/** How long the burst on a gem that was just marked stays, in milliseconds. */
const BURST_MS = 600

/** What the combo specimen remembers about the reader's marks. */
export interface ComboState {
  /** For each block, whether the reader marked it as read. */
  readonly marked: readonly boolean[]
  /** The marks in a row, each within the window of the one before; 0 when no combo runs. */
  readonly combo: number
  /** The longest combo of this reading. */
  readonly maxCombo: number
  /** When the latest mark was made, in milliseconds since the epoch; `null` before the first. */
  readonly lastMarkedAt: number | null
  /** The index of the block marked last, whose gem shows the burst; `null` when no mark was made or the mark was undone. */
  readonly lastMarkedIndex: number | null
  /** Whether the reader pressed "Next page", which ends this reading. */
  readonly isFinished: boolean
}

/** What can happen to the combo specimen. */
type ComboAction =
  | { readonly type: 'toggle'; readonly index: number; readonly now: number }
  | { readonly type: 'tick'; readonly now: number }
  | { readonly type: 'finish' }
  | { readonly type: 'reset' }

/**
 * Makes the state of a page nothing has been marked on.
 *
 * @returns The empty reading.
 *
 * @example
 * ```ts
 * startingComboState().combo // => 0
 * ```
 */
export function startingComboState(): ComboState {
  return {
    marked: Array.from({ length: BLOCK_COUNT }, () => false),
    combo: 0,
    maxCombo: 0,
    lastMarkedAt: null,
    lastMarkedIndex: null,
    isFinished: false,
  }
}

/**
 * Tells whether a combo that is running has waited longer than its window for the next mark.
 *
 * @param state - The reading.
 * @param now - The time to judge at, in milliseconds since the epoch.
 * @returns Whether the combo has run out.
 */
function hasComboExpired(state: ComboState, now: number): boolean {
  return (
    state.combo > 0 &&
    state.lastMarkedAt !== null &&
    now - state.lastMarkedAt > COMBO_WINDOW_MS
  )
}

/**
 * Marks a block as read, or takes the mark back. A mark within the window of the one before continues the combo and a
 * later one starts a new combo; an undone mark takes the gem back and leaves the combo as it was.
 *
 * @param state - The reading so far.
 * @param index - The block pressed.
 * @param now - When it was pressed, in milliseconds since the epoch.
 * @returns The reading after the press.
 */
function toggleBlock(
  state: ComboState,
  index: number,
  now: number,
): ComboState {
  const wasMarked = state.marked[index] === true
  const marked = state.marked.map((isMarked, position) =>
    position === index ? !isMarked : isMarked,
  )
  // Undoing a mark takes the gem back and leaves the combo as it was
  if (wasMarked) {
    return { ...state, marked, lastMarkedIndex: null }
  }
  // A mark within the window of the last one continues the combo; a later one starts a new one
  const isContinued =
    state.combo > 0 &&
    state.lastMarkedAt !== null &&
    now - state.lastMarkedAt <= COMBO_WINDOW_MS
  const combo = isContinued ? state.combo + 1 : 1
  return {
    ...state,
    marked,
    combo,
    maxCombo: Math.max(state.maxCombo, combo),
    lastMarkedAt: now,
    lastMarkedIndex: index,
  }
}

/**
 * Lets time pass: the burst of the last gem goes after its time, and a combo that waited longer than its window ends.
 *
 * @param state - The reading so far.
 * @param now - The time, in milliseconds since the epoch.
 * @returns The reading after the tick; the same object when nothing changed.
 */
function passTime(state: ComboState, now: number): ComboState {
  const isBurstOver =
    state.lastMarkedIndex !== null &&
    state.lastMarkedAt !== null &&
    now - state.lastMarkedAt > BURST_MS
  const isExpired = hasComboExpired(state, now)
  // Nothing to end: the same state, so that React does not draw again
  if (!isExpired && !isBurstOver) {
    return state
  }
  return {
    ...state,
    combo: isExpired ? 0 : state.combo,
    lastMarkedIndex: isBurstOver ? null : state.lastMarkedIndex,
  }
}

/**
 * Moves the reading on: a mark grows the combo when it comes within the window of the one before and starts a new
 * combo when it does not, an undone mark keeps the combo, a tick ends a combo that waited too long, "finish" ends the
 * reading and "reset" starts it again.
 *
 * The specimen's component calls it with each press and with a tick every quarter of a second.
 *
 * @param state - The reading so far.
 * @param action - What happened.
 * @returns The reading after it.
 *
 * @example
 * ```ts
 * comboReducer(startingComboState(), { type: 'toggle', index: 0, now: 1000 }).combo // => 1
 * ```
 */
export function comboReducer(
  state: ComboState,
  action: ComboAction,
): ComboState {
  // A page that is finished takes only a new reading
  if (state.isFinished && action.type !== 'reset') {
    return state
  }
  // Each action moves the reading in its own way
  switch (action.type) {
    case 'toggle':
      return toggleBlock(state, action.index, action.now)
    case 'tick':
      return passTime(state, action.now)
    case 'finish':
      return { ...state, isFinished: true }
    case 'reset':
      return startingComboState()
  }
}

/**
 * Counts the blocks marked as read.
 *
 * @param state - The reading.
 * @returns How many blocks are marked.
 *
 * @example
 * ```ts
 * markedCount(startingComboState()) // => 0
 * ```
 */
export function markedCount(state: ComboState): number {
  return state.marked.filter(Boolean).length
}

/**
 * Tells how long the running combo still waits for the next mark.
 *
 * @param state - The reading.
 * @param now - The time to judge at, in milliseconds since the epoch.
 * @returns Milliseconds left, between 0 and the window; 0 when no combo runs.
 *
 * @example
 * ```ts
 * remainingMs({ ...startingComboState(), combo: 2, lastMarkedAt: 0 }, 4000) // => 6000
 * ```
 */
export function remainingMs(state: ComboState, now: number): number {
  // No combo runs, so no time is left
  if (state.combo === 0 || state.lastMarkedAt === null) {
    return 0
  }
  return Math.min(
    COMBO_WINDOW_MS,
    Math.max(0, COMBO_WINDOW_MS - (now - state.lastMarkedAt)),
  )
}

/**
 * Rates a finished reading in stars: three for every block read with a combo of four or more, two for every block read
 * and one for fewer.
 *
 * @param state - The reading.
 * @returns The number of stars, 1 to 3.
 *
 * @example
 * ```ts
 * starsOf({ ...startingComboState(), marked: [true, true, true, true, true], maxCombo: 5 }) // => 3
 * ```
 */
export function starsOf(state: ComboState): 1 | 2 | 3 {
  // Fewer than all blocks read earns one star
  if (markedCount(state) < BLOCK_COUNT) {
    return 1
  }
  return state.maxCombo >= 4 ? 3 : 2
}
