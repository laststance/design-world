/** How long the animation lasts, in milliseconds. The timeline runs from 0 to this. */
export const DURATION_MS = 1000

/** The nearest two keyframes may stand to each other, in milliseconds. */
export const MIN_GAP_MS = 20

/** How far an arrow key moves a handle, in milliseconds; with Shift it moves {@link KEY_BIG_STEP_MS}. */
const KEY_STEP_MS = 10

/** How far an arrow key with Shift moves a handle, in milliseconds. */
const KEY_BIG_STEP_MS = 100

/** The most keyframes the animation has. */
export const MAX_KEYFRAMES = 4

/** How far apart the in-between frames drawn on the stage are, in milliseconds. */
const GHOST_STEP_MS = 100

/** The room kept at each end of the lane, in pixels: half of the widest thing drawn on it (a keyframe's 48 px outline). */
export const LANE_PADDING_PX = 24

/** How wide an in-between box is, in pixels: `size-8` in `class-names.ts`. */
const GHOST_BOX_PX = 32

/** The air kept between two in-between boxes that are drawn, in pixels. */
const GHOST_GAP_PX = 4

/** The nearest two in-between boxes may stand to each other on the lane, in pixels: a box and the air beside it. */
const GHOST_MIN_STEP_PX = GHOST_BOX_PX + GHOST_GAP_PX

/** The finest step of the opacity, so that the numbers stay short. */
export const OPACITY_STEP = 0.05

/** The values a keyframe pins: where the box is and how solid it is. */
interface Pose {
  /** The box's place along its lane, as a share of the lane: 0 at the left end, 100 at the right. */
  readonly x: number
  /** How solid the box is, from 0 (gone) to 1 (solid). */
  readonly opacity: number
}

/** One keyframe: a time at which the box's values are pinned. */
export interface TimelineKeyframe extends Pose {
  /** The keyframe's number in the specimen, unique, so that it keeps its identity while it is dragged past others' numbers. */
  readonly id: number
  /** The time the values are pinned at, in milliseconds from the start. */
  readonly timeMs: number
}

/** What the reader is holding with the pointer. */
type Holding = 'none' | 'playhead' | 'keyframe'

/** The state the status panel names. */
type Phase =
  'paused' | 'scrubbing' | 'playing' | 'selected' | 'dragging' | 'reduced'

/** The facts the specimen knows. */
export interface KeyframeState {
  /** The keyframes, in time order. The first is at 0 and the last at {@link DURATION_MS}, and neither can move in time. */
  readonly keyframes: readonly TimelineKeyframe[]
  /** The keyframe whose values the sliders edit, `null` when none is selected. */
  readonly selectedId: number | null
  /** The time of the playhead, in milliseconds. */
  readonly playheadMs: number
  /** Whether the playhead is running by itself. */
  readonly isPlaying: boolean
  /** What the pointer holds. */
  readonly holding: Holding
  /** The number the next keyframe gets. */
  readonly nextId: number
  /** The sentence that says what the last press did. It changes at a press, never at each move of the pointer. */
  readonly message: string
}

/** What happens to the animation. */
export type KeyframeAction =
  | { readonly type: 'select'; readonly id: number | null }
  | { readonly type: 'grab'; readonly target: 'playhead' | 'keyframe' }
  | { readonly type: 'release' }
  | { readonly type: 'scrub'; readonly ms: number }
  | { readonly type: 'move'; readonly id: number; readonly ms: number }
  | {
      readonly type: 'set'
      readonly field: keyof Pose
      readonly value: number
    }
  | { readonly type: 'add' }
  | { readonly type: 'remove' }
  | { readonly type: 'play' }
  | { readonly type: 'pause' }
  | { readonly type: 'tick'; readonly deltaMs: number }
  | { readonly type: 'reset' }

/** The name each state goes by on the page. */
export const PHASE_NAMES: Readonly<Record<Phase, string>> = {
  paused: 'Paused',
  scrubbing: 'Scrubbing',
  playing: 'Playing',
  selected: 'Keyframe selected',
  dragging: 'Keyframe dragging',
  reduced: 'Reduced motion',
}

/** The sentence an animation that nobody has touched shows. */
const FIRST_MESSAGE =
  'Drag the playhead to see the frames between the keyframes, drag a diamond to move a keyframe in time, or press Play.'

/** The same sentence for a reader whose system asks for less motion: Play is off, so it names what still works. */
const FIRST_MESSAGE_REDUCED =
  'Drag the playhead to see the frames between the keyframes, or drag a diamond to move a keyframe in time. Focus either one and press the arrow keys to do the same from the keyboard.'

/** The page's lead sentence, which opens with what a diamond is. */
const LEAD_START =
  "Each diamond pins the box's position and opacity at one time."

/** The opening of the key of states, before it says how to see them. */
const KEY_INTRO_START = 'Every state of the animation, held still and named.'

/** The three places where the page says how to move the animation, in the words for one motion setting. */
interface Wording {
  /** The sentence of the status line. */
  readonly message: string
  /** The lead paragraph under the title. */
  readonly lead: string
  /** The introduction of the key of states. */
  readonly keyIntro: string
}

/**
 * Chooses the words of the status line, the lead and the key's introduction for the reader's motion setting. With less
 * motion asked for, Play is off, so none of them tells the reader to press it: they say to drag the playhead or a diamond,
 * or to use the arrow keys.
 *
 * Only the animation's first sentence changes with the setting. Every other message the state holds is said as it is, and
 * the state keeps the first sentence as it was written, so a reader who changes the setting while the page is open is
 * obeyed by the next draw.
 *
 * The specimen calls it on every render with the state's message and the setting it reads.
 *
 * @param message - The message the state holds.
 * @param isMotionReduced - Whether the reader's system asks for less motion.
 * @returns The status line's sentence, the lead and the key's introduction.
 *
 * @example
 * ```ts
 * wordingFor(initialKeyframeState().message, false).message.endsWith('or press Play.') // => true
 * wordingFor(initialKeyframeState().message, true).message.includes('press Play') // => false
 * ```
 */
export function wordingFor(message: string, isMotionReduced: boolean): Wording {
  // Play is on: the words say so
  if (!isMotionReduced) {
    return {
      message,
      lead: `${LEAD_START} Drag a diamond, drag the playhead, or press Play: the frames between the diamonds are worked out for you.`,
      keyIntro: `${KEY_INTRO_START} Drag the playhead or a diamond above, or press Play, to see each one as it happens.`,
    }
  }
  return {
    // Only the first sentence tells the reader to press Play
    message: message === FIRST_MESSAGE ? FIRST_MESSAGE_REDUCED : message,
    lead: `${LEAD_START} Drag a diamond or the playhead, or focus one and use the arrow keys: the frames between the diamonds are worked out for you.`,
    keyIntro: `${KEY_INTRO_START} Drag the playhead or a diamond above, or focus one and use the arrow keys, to see each one as it happens.`,
  }
}

/** The keyframes the animation starts with: a quick move that slows into its end, and a dip in opacity on the way. */
const FIRST_KEYFRAMES: readonly TimelineKeyframe[] = [
  { id: 1, timeMs: 0, x: 0, opacity: 1 },
  { id: 2, timeMs: 400, x: 70, opacity: 0.4 },
  { id: 3, timeMs: DURATION_MS, x: 100, opacity: 1 },
]

/**
 * Makes the animation as it first appears: three keyframes, nothing selected, the playhead at the start.
 *
 * The specimen calls it once, as the reducer's starting state, and Reset calls it again.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialKeyframeState().keyframes.length // => 3
 * ```
 */
export function initialKeyframeState(): KeyframeState {
  return {
    keyframes: FIRST_KEYFRAMES,
    selectedId: null,
    playheadMs: 0,
    isPlaying: false,
    holding: 'none',
    nextId: 4,
    message: FIRST_MESSAGE,
  }
}

/**
 * Keeps a number between two bounds.
 *
 * @param value - The number.
 * @param low - The lowest it may be.
 * @param high - The highest it may be.
 * @returns The number, or the nearest bound.
 */
function between(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value))
}

/**
 * Rounds a time to the nearest {@link KEY_STEP_MS}, and keeps it on the timeline.
 *
 * @param ms - A time, in milliseconds.
 * @returns A whole multiple of 10 from 0 to {@link DURATION_MS}.
 *
 * @example
 * ```ts
 * snapTime(403.7) // => 400
 * snapTime(1400) // => 1000
 * ```
 */
export function snapTime(ms: number): number {
  return between(Math.round(ms / KEY_STEP_MS) * KEY_STEP_MS, 0, DURATION_MS)
}

/**
 * Works out the time a handle goes to when a key is pressed on it: the arrow keys move it {@link KEY_STEP_MS} (with Shift
 * {@link KEY_BIG_STEP_MS}), Home goes to the start and End to the end.
 *
 * The timeline's handles and its scrubber call it with the `key` of a keyboard event.
 *
 * @param currentMs - The handle's time now.
 * @param key - The `key` of a keyboard event.
 * @param isShift - Whether Shift is held, for the big step.
 * @returns The new time, snapped, or `null` for a key that does not move a handle.
 *
 * @example
 * ```ts
 * timeForKey(400, 'ArrowRight', false) // => 410
 * timeForKey(400, 'ArrowLeft', true) // => 300
 * timeForKey(400, 'Tab', false) // => null
 * ```
 */
export function timeForKey(
  currentMs: number,
  key: string,
  isShift: boolean,
): number | null {
  const step = isShift ? KEY_BIG_STEP_MS : KEY_STEP_MS
  // Each key moves the time its own way
  switch (key) {
    case 'ArrowRight':
    case 'ArrowUp':
      return snapTime(currentMs + step)
    case 'ArrowLeft':
    case 'ArrowDown':
      return snapTime(currentMs - step)
    case 'Home':
      return 0
    case 'End':
      return DURATION_MS
    default:
      return null
  }
}

/**
 * Turns the place of a pointer along the timeline into a time.
 *
 * The timeline calls it while a handle or the scrubber is dragged.
 *
 * @param clientX - The pointer's x on the page.
 * @param trackLeft - The left edge of the timeline's track on the page.
 * @param trackWidth - The track's width.
 * @returns The time under the pointer, snapped; 0 for a track with no width.
 *
 * @example
 * ```ts
 * timeFromPointer(250, 50, 400) // => 500
 * ```
 */
export function timeFromPointer(
  clientX: number,
  trackLeft: number,
  trackWidth: number,
): number {
  // A track with no width has no time to point at
  if (trackWidth <= 0) {
    return 0
  }
  return snapTime(((clientX - trackLeft) / trackWidth) * DURATION_MS)
}

/**
 * Finds the values the animation has at a time: between two keyframes they are worked out in a straight line from the
 * values of the one before to the values of the one after. These are the in-between frames: nobody set them.
 *
 * @param keyframes - The keyframes, in time order.
 * @param ms - The time, in milliseconds.
 * @returns The box's values at that time.
 *
 * @example
 * ```ts
 * poseAt(FIRST_KEYFRAMES, 200) // => { x: 35, opacity: 0.7 }
 * ```
 */
export function poseAt(
  keyframes: readonly TimelineKeyframe[],
  ms: number,
): Pose {
  const first = keyframes[0]
  const last = keyframes.at(-1)
  // An animation with no keyframes pins nothing: the box is as it is without one
  if (first === undefined || last === undefined) {
    return { x: 0, opacity: 1 }
  }
  // Before the first keyframe and after the last the values stay as they were pinned
  if (ms <= first.timeMs) {
    return { x: first.x, opacity: first.opacity }
  }
  // After the last keyframe the pose stays where it ended
  if (ms >= last.timeMs) {
    return { x: last.x, opacity: last.opacity }
  }
  const after = keyframes.find((keyframe) => keyframe.timeMs >= ms) ?? last
  const before =
    [...keyframes].reverse().find((keyframe) => keyframe.timeMs <= ms) ?? first
  const span = after.timeMs - before.timeMs
  // Two keyframes at one time have no road between them
  if (span === 0) {
    return { x: after.x, opacity: after.opacity }
  }
  const fraction = (ms - before.timeMs) / span
  return {
    x: before.x + (after.x - before.x) * fraction,
    opacity: before.opacity + (after.opacity - before.opacity) * fraction,
  }
}

/**
 * Lists the times of the in-between frames drawn on the stage: every {@link GHOST_STEP_MS}, from 0 to the end.
 *
 * @returns The times, in milliseconds.
 *
 * @example
 * ```ts
 * ghostTimes().length // => 11
 * ```
 */
export function ghostTimes(): readonly number[] {
  return Array.from(
    { length: DURATION_MS / GHOST_STEP_MS + 1 },
    (_value, index) => index * GHOST_STEP_MS,
  )
}

/**
 * Chooses which in-between boxes the lane has room for. A box is drawn only when it stands at least
 * {@link GHOST_MIN_STEP_PX} from the last box drawn, so that boxes never overlap each other or the outline of a keyframe;
 * on a narrow lane the boxes are fewer, and on a wide one all of them stay. The first box and the last are always drawn: a
 * box that stands too close before the last one gives way to it.
 *
 * A lane that is not measured yet (`null`) keeps every box. A lane with no width, or less than its two paddings, puts every
 * box at one place and keeps the first and the last.
 *
 * The stage calls it on every draw with the lane's measured width.
 *
 * @param frames - The in-between frames in time order, each with its place `x` along the lane (0 to 100).
 * @param laneWidthPx - The lane's drawn width in pixels, or `null` before it is measured.
 * @returns The frames to draw, in the same order, each exactly as it came in.
 *
 * @example
 * ```ts
 * thinGhosts(ghostTimes().map((ms) => ({ ms, x: poseAt(FIRST_KEYFRAMES, ms).x })), 282).map((frame) => frame.ms)
 * // => [0, 100, 200, 300, 400, 1000]
 * ```
 */
export function thinGhosts<Frame extends { readonly x: number }>(
  frames: readonly Frame[],
  laneWidthPx: number | null,
): readonly Frame[] {
  const first = frames[0]
  const last = frames.at(-1)
  // A lane not measured yet draws every box, and fewer than three boxes need no thinning
  if (
    laneWidthPx === null ||
    first === undefined ||
    last === undefined ||
    frames.length < 3
  ) {
    return frames
  }
  const roomPx = Math.max(0, laneWidthPx - LANE_PADDING_PX * 2)
  const isClear = (frame: Frame, other: Frame): boolean =>
    Math.abs(((frame.x - other.x) * roomPx) / 100) >= GHOST_MIN_STEP_PX
  // Walk the boxes between the ends and keep each one that clears the last box kept
  const keptBetweenEnds = frames.slice(1, -1).reduce<Frame[]>((kept, frame) => {
    const previous = kept.at(-1) ?? first
    return isClear(frame, previous) ? [...kept, frame] : kept
  }, [])
  // The last box stays: the kept ones too close before it give way, back to the first one that stands clear of it
  const clearOfLast = keptBetweenEnds.slice(
    0,
    keptBetweenEnds.findLastIndex((frame) => isClear(frame, last)) + 1,
  )
  return [first, ...clearOfLast, last]
}

/**
 * Tells whether a keyframe can move in time: the first and the last are pinned to the ends of the timeline.
 *
 * @param keyframes - The keyframes, in time order.
 * @param id - The keyframe's number.
 * @returns Whether it stands between two others.
 *
 * @example
 * ```ts
 * canMoveInTime(FIRST_KEYFRAMES, 2) // => true
 * canMoveInTime(FIRST_KEYFRAMES, 1) // => false
 * ```
 */
export function canMoveInTime(
  keyframes: readonly TimelineKeyframe[],
  id: number,
): boolean {
  const index = keyframes.findIndex((keyframe) => keyframe.id === id)
  return index > 0 && index < keyframes.length - 1
}

/**
 * Writes the time of a keyframe as a CSS percentage of the duration.
 *
 * @param timeMs - The time, in milliseconds.
 * @returns The percentage, such as `40%`.
 *
 * @example
 * ```ts
 * percentOf(400) // => '40%'
 * ```
 */
export function percentOf(timeMs: number): string {
  return `${String((timeMs / DURATION_MS) * 100)}%`
}

/**
 * Writes the keyframes as the CSS `@keyframes` rule that makes the same motion. Each keyframe becomes a percentage of the
 * duration with its two values.
 *
 * @param keyframes - The keyframes, in time order.
 * @returns The rule, one line to a keyframe.
 *
 * @example
 * ```ts
 * cssOf([{ id: 1, timeMs: 0, x: 0, opacity: 1 }, { id: 2, timeMs: 1000, x: 100, opacity: 0.5 }])
 * // => '@keyframes glide {\n  0% { left: 0%; opacity: 1 }\n  100% { left: 100%; opacity: 0.5 }\n}'
 * ```
 */
export function cssOf(keyframes: readonly TimelineKeyframe[]): string {
  const lines = keyframes.map(
    (keyframe) =>
      `  ${percentOf(keyframe.timeMs)} { left: ${String(keyframe.x)}%; opacity: ${String(keyframe.opacity)} }`,
  )
  return ['@keyframes glide {', ...lines, '}'].join('\n')
}

/**
 * Writes a pose for a sentence or a readout.
 *
 * @param pose - The pose.
 * @returns The pose, such as `position 70%, opacity 0.40`.
 *
 * @example
 * ```ts
 * describePose({ x: 70, opacity: 0.4 }) // => 'position 70%, opacity 0.40'
 * ```
 */
export function describePose(pose: Pose): string {
  return `position ${String(Math.round(pose.x))}%, opacity ${pose.opacity.toFixed(2)}`
}

/**
 * Names the state of the specimen for the status panel.
 *
 * @param state - The specimen's state.
 * @param isMotionReduced - Whether the reader's system asks for less motion.
 * @returns What the pointer holds first (a keyframe is dragging, the playhead is scrubbing), then playing, then whether
 * less motion is asked for, then whether a keyframe is selected, else paused.
 *
 * @example
 * ```ts
 * phaseOf(initialKeyframeState(), false) // => 'paused'
 * ```
 */
export function phaseOf(state: KeyframeState, isMotionReduced: boolean): Phase {
  // What the pointer holds is what is happening now
  if (state.holding === 'keyframe') {
    return 'dragging'
  }
  // A playhead held by the pointer is being scrubbed
  if (state.holding === 'playhead') {
    return 'scrubbing'
  }
  // A running play is playing
  if (state.isPlaying) {
    return 'playing'
  }
  // With less motion asked for the animation only scrubs
  if (isMotionReduced) {
    return 'reduced'
  }
  return state.selectedId === null ? 'paused' : 'selected'
}

/**
 * Finds the keyframe with a number.
 *
 * @param keyframes - The keyframes.
 * @param id - The number, or `null`.
 * @returns The keyframe, `undefined` for `null` or a number nobody has.
 *
 * @example
 * ```ts
 * keyframeById(FIRST_KEYFRAMES, 2)?.timeMs // => 400
 * ```
 */
export function keyframeById(
  keyframes: readonly TimelineKeyframe[],
  id: number | null,
): TimelineKeyframe | undefined {
  return keyframes.find((keyframe) => keyframe.id === id)
}

/**
 * Finds the number a keyframe has in the time order: the first is 1.
 *
 * @param keyframes - The keyframes, in time order.
 * @param id - The keyframe's id.
 * @returns Its place, from 1; 0 for a keyframe nobody has.
 *
 * @example
 * ```ts
 * placeOf(FIRST_KEYFRAMES, 3) // => 3
 * ```
 */
export function placeOf(
  keyframes: readonly TimelineKeyframe[],
  id: number,
): number {
  return keyframes.findIndex((keyframe) => keyframe.id === id) + 1
}

/**
 * Moves a keyframe in time. It stays between its neighbours (at least {@link MIN_GAP_MS} from each), and the first and the
 * last do not move.
 *
 * @param keyframes - The keyframes, in time order.
 * @param id - The keyframe to move.
 * @param ms - The time to move it to.
 * @returns The keyframes after the move; the same list when the keyframe cannot move.
 *
 * @example
 * ```ts
 * moveKeyframe(FIRST_KEYFRAMES, 2, 5000).find((keyframe) => keyframe.id === 2)?.timeMs // => 980
 * ```
 */
export function moveKeyframe(
  keyframes: readonly TimelineKeyframe[],
  id: number,
  ms: number,
): readonly TimelineKeyframe[] {
  // The ends of the timeline stay where they are
  if (!canMoveInTime(keyframes, id)) {
    return keyframes
  }
  const index = keyframes.findIndex((keyframe) => keyframe.id === id)
  const before = keyframes[index - 1]
  const after = keyframes[index + 1]
  const low = (before?.timeMs ?? 0) + MIN_GAP_MS
  const high = (after?.timeMs ?? DURATION_MS) - MIN_GAP_MS
  const timeMs = between(snapTime(ms), low, high)
  return keyframes.map((keyframe) =>
    keyframe.id === id ? { ...keyframe, timeMs } : keyframe,
  )
}

/**
 * Adds a keyframe in the middle of the widest gap, with the values the animation already has there, so that adding it
 * changes nothing about the motion.
 *
 * @param keyframes - The keyframes, in time order.
 * @param id - The new keyframe's number.
 * @returns The keyframes with the new one; the same list when there are {@link MAX_KEYFRAMES} already.
 *
 * @example
 * ```ts
 * addKeyframe(FIRST_KEYFRAMES, 4).map((keyframe) => keyframe.timeMs) // => [0, 400, 700, 1000]
 * ```
 */
export function addKeyframe(
  keyframes: readonly TimelineKeyframe[],
  id: number,
): readonly TimelineKeyframe[] {
  // The animation keeps to four keyframes
  if (keyframes.length >= MAX_KEYFRAMES) {
    return keyframes
  }
  let widest = 0
  let widestIndex = 0
  // The widest gap is where a new keyframe says most
  keyframes.slice(1).forEach((keyframe, index) => {
    const gap = keyframe.timeMs - (keyframes[index]?.timeMs ?? 0)
    // A wider gap beats the widest so far
    if (gap > widest) {
      widest = gap
      widestIndex = index
    }
  })
  const start = keyframes[widestIndex]?.timeMs ?? 0
  const timeMs = snapTime(start + widest / 2)
  const pose = poseAt(keyframes, timeMs)
  const added: TimelineKeyframe = {
    id,
    timeMs,
    x: Math.round(pose.x),
    opacity: Number(
      (Math.round(pose.opacity / OPACITY_STEP) * OPACITY_STEP).toFixed(2),
    ),
  }
  return [...keyframes, added].toSorted((a, b) => a.timeMs - b.timeMs)
}

/**
 * Writes the sentence that says which keyframe was selected.
 *
 * @param keyframes - The keyframes.
 * @param id - The selected keyframe's id.
 * @returns The sentence.
 */
function selectedMessage(
  keyframes: readonly TimelineKeyframe[],
  id: number,
): string {
  const keyframe = keyframeById(keyframes, id)
  // A keyframe nobody has is not selected
  if (keyframe === undefined) {
    return FIRST_MESSAGE
  }
  return `Keyframe ${String(placeOf(keyframes, id))} selected: ${String(keyframe.timeMs)} ms, ${describePose(keyframe)}.`
}

/**
 * Selects a keyframe, or none.
 *
 * @param state - The state before.
 * @param id - The keyframe's id, `null` for none.
 * @returns The state with the selection and the sentence that says which keyframe it is.
 */
function selectKeyframe(
  state: KeyframeState,
  id: number | null,
): KeyframeState {
  return {
    ...state,
    selectedId: id,
    message:
      id === null
        ? 'No keyframe is selected.'
        : selectedMessage(state.keyframes, id),
  }
}

/**
 * Takes hold of the playhead or of a keyframe with the pointer. A running animation stops, because the reader's hand is
 * on it now.
 *
 * @param state - The state before.
 * @param target - What the pointer holds.
 * @returns The state while it is held.
 */
function grab(
  state: KeyframeState,
  target: 'playhead' | 'keyframe',
): KeyframeState {
  return {
    ...state,
    holding: target,
    isPlaying: false,
    message:
      target === 'playhead'
        ? 'Scrubbing: the box follows the playhead.'
        : 'Dragging a keyframe: the frames between its neighbours change with it.',
  }
}

/**
 * Lets go of what the pointer holds, and says where it stopped.
 *
 * @param state - The state before.
 * @returns The state with nothing held.
 */
function release(state: KeyframeState): KeyframeState {
  const wasKeyframe = state.holding === 'keyframe'
  return {
    ...state,
    holding: 'none',
    message: wasKeyframe
      ? `Dropped. ${selectedMessage(state.keyframes, state.selectedId ?? -1)}`
      : `Playhead at ${String(state.playheadMs)} ms: ${describePose(poseAt(state.keyframes, state.playheadMs))}.`,
  }
}

/**
 * Keeps a slider's value to what its value can be: a whole percent for the position, a step of {@link OPACITY_STEP} for the
 * opacity.
 *
 * @param field - The value being set.
 * @param value - What the slider says.
 * @returns The value kept to its range and its step.
 */
function clampValue(field: keyof Pose, value: number): number {
  const kept =
    field === 'x'
      ? between(Math.round(value), 0, 100)
      : between(Math.round(value / OPACITY_STEP) * OPACITY_STEP, 0, 1)
  return Number(kept.toFixed(2))
}

/**
 * Sets one of the two values of the selected keyframe.
 *
 * @param state - The state before.
 * @param field - The value being set.
 * @param value - What the slider says.
 * @returns The state with the value set; the same state when no keyframe is selected.
 */
function setValue(
  state: KeyframeState,
  field: keyof Pose,
  value: number,
): KeyframeState {
  const selected = keyframeById(state.keyframes, state.selectedId)
  // Without a selected keyframe the sliders have nothing to set
  if (selected === undefined) {
    return state
  }
  const kept = clampValue(field, value)
  return {
    ...state,
    keyframes: state.keyframes.map((keyframe) =>
      keyframe.id === selected.id ? { ...keyframe, [field]: kept } : keyframe,
    ),
  }
}

/**
 * Adds a keyframe in the widest gap and selects it.
 *
 * @param state - The state before.
 * @returns The state with the new keyframe; the same state when the animation is full.
 */
function addToState(state: KeyframeState): KeyframeState {
  const keyframes = addKeyframe(state.keyframes, state.nextId)
  // A full animation takes no more
  if (keyframes === state.keyframes) {
    return state
  }
  const added = keyframes.find((keyframe) => keyframe.id === state.nextId)
  return {
    ...state,
    keyframes,
    selectedId: state.nextId,
    nextId: state.nextId + 1,
    message: `Added a keyframe at ${String(added?.timeMs ?? 0)} ms with the values the motion already had there, so the motion did not change.`,
  }
}

/**
 * Removes the selected keyframe, when it stands between the ends.
 *
 * @param state - The state before.
 * @returns The state without it; the same state when nothing can be removed.
 */
function removeFromState(state: KeyframeState): KeyframeState {
  // Only a keyframe between the ends can go
  if (
    state.selectedId === null ||
    !canMoveInTime(state.keyframes, state.selectedId)
  ) {
    return state
  }
  const place = placeOf(state.keyframes, state.selectedId)
  return {
    ...state,
    keyframes: state.keyframes.filter(
      (keyframe) => keyframe.id !== state.selectedId,
    ),
    selectedId: null,
    message: `Removed keyframe ${String(place)}: the frames on both sides of it are worked out again from its neighbours.`,
  }
}

/**
 * Starts the playhead running from where it is; at the end it starts again from 0.
 *
 * @param state - The state before.
 * @returns The state while it plays.
 */
function play(state: KeyframeState): KeyframeState {
  const from = state.playheadMs >= DURATION_MS ? 0 : state.playheadMs
  return {
    ...state,
    isPlaying: true,
    holding: 'none',
    playheadMs: from,
    message: `Playing from ${String(from)} ms.`,
  }
}

/**
 * Moves a running playhead on by the time that went by, and stops it at the end.
 *
 * @param state - The state before.
 * @param deltaMs - The milliseconds since the last frame.
 * @returns The state after the frame; the same state when nothing runs.
 */
function tick(state: KeyframeState, deltaMs: number): KeyframeState {
  // A tick that arrives after the animation stopped says nothing
  if (!state.isPlaying) {
    return state
  }
  const playheadMs = Math.min(DURATION_MS, state.playheadMs + deltaMs)
  // The animation stops by itself at the end
  return playheadMs >= DURATION_MS
    ? {
        ...state,
        playheadMs: DURATION_MS,
        isPlaying: false,
        message: `Reached ${String(DURATION_MS)} ms and stopped.`,
      }
    : { ...state, playheadMs }
}

/**
 * The rules of the specimen: the reader selects, grabs and moves a keyframe or the playhead, sets the values of the selected
 * keyframe, adds and removes keyframes, and plays the animation. A press of Play at the end starts again from 0.
 *
 * The specimen runs it with `useReducer`.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * keyframeReducer(initialKeyframeState(), { type: 'scrub', ms: 500 }).playheadMs // => 500
 * ```
 */
export function keyframeReducer(
  state: KeyframeState,
  action: KeyframeAction,
): KeyframeState {
  // Each action moves the timeline its own way
  switch (action.type) {
    case 'select':
      return selectKeyframe(state, action.id)
    case 'grab':
      return grab(state, action.target)
    case 'release':
      return release(state)
    case 'scrub':
      return { ...state, playheadMs: snapTime(action.ms), isPlaying: false }
    case 'move':
      return {
        ...state,
        keyframes: moveKeyframe(state.keyframes, action.id, action.ms),
        selectedId: action.id,
      }
    case 'set':
      return setValue(state, action.field, action.value)
    case 'add':
      return addToState(state)
    case 'remove':
      return removeFromState(state)
    case 'play':
      return play(state)
    case 'pause':
      return {
        ...state,
        isPlaying: false,
        message: `Paused at ${String(Math.round(state.playheadMs))} ms.`,
      }
    case 'tick':
      return tick(state, action.deltaMs)
    case 'reset':
      return {
        ...initialKeyframeState(),
        nextId: state.nextId,
        message: 'Back to the three keyframes the animation started with.',
      }
  }
}
