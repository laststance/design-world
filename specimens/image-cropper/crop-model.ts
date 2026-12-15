/**
 * The image cropper's data and its rules: where the crop box and the picture stand, which state the specimen is in,
 * and what the live region says after each thing the reader does. Pure TypeScript with no DOM, so that every gesture
 * and every key is tested without a browser; the specimen's components only draw what {@link cropReducer} has decided.
 */

import {
  BIG_KEY_STEP,
  FAR,
  HANDLE_IDS,
  KEY_STEP,
  STRAIGHTEN_RANGE,
  ZOOM_RANGE,
  centreOf,
  clamp,
  defaultBoxOf,
  fitToRatio,
  frameOf,
  moveBox,
  orderedEdges,
  ratioLabelOf,
  ratioValueOf,
  resizeBox,
  retarget,
  scaleOf,
  sourceRectOf,
} from './crop-geometry.ts'
import type {
  BoxChange,
  Edge,
  HandleId,
  Point,
  RatioId,
  Rect,
  Turns,
  View,
} from './crop-geometry.ts'

/** Whether the picture is on its way, at hand, or failed to come. */
type ImageStatus = 'loading' | 'ready' | 'error'

/** What a pointer or a key takes hold of: one of the eight handles, or the box itself. */
export type GrabTarget = HandleId | 'move'

/** The states the page names in its header and the key: the ones the reducer decides. */
type CropPhase =
  | 'idle'
  | 'dragging'
  | 'resizing'
  | 'at-edge'
  | 'minimum'
  | 'loading'
  | 'error'
  | 'applied'

/** Everything a pointer or the focus can be on that the cropper acts on, in the order the Tab key visits them. */
const GRAB_TARGETS: readonly GrabTarget[] = ['move', ...HANDLE_IDS]

/**
 * Tells whether a word names something the cropper acts on: the box or one of its eight handles.
 *
 * The stage reads each element's `data-grab` attribute through it.
 *
 * @param value - A word from the page.
 * @returns Whether it is `move` or a handle's id.
 *
 * @example
 * ```ts
 * isGrabTarget('nw') // => true
 * ```
 */
export function isGrabTarget(value: string | null): value is GrabTarget {
  return GRAB_TARGETS.some((target) => target === value)
}

/** The words the header says for each phase. */
export const PHASE_NAMES: Readonly<Record<CropPhase, string>> = {
  idle: 'Idle',
  dragging: 'Dragging',
  resizing: 'Resizing',
  'at-edge': 'At the edge',
  minimum: 'Smallest size',
  loading: 'Loading',
  error: 'Error',
  applied: 'Applied',
}

/** What a pointer holds while it is down: what it took hold of and the box as it was, so that Escape can put it back. */
interface Gesture {
  readonly target: GrabTarget
  readonly origin: Rect
}

/** The parts of the state that make a crop: what Apply keeps and what Reset puts back. */
interface CropSnapshot {
  readonly box: Rect
  readonly view: View
  readonly ratio: RatioId
}

/** Everything the specimen's components draw from. */
export interface CropState extends CropSnapshot {
  /** Whether the picture is loading, ready or failed. */
  readonly image: ImageStatus
  /** Whether the load that is running ends in a failure: the switch was on when it began. */
  readonly willFail: boolean
  /** Whether the next load is made to fail, which the switch shows. */
  readonly failNext: boolean
  /** The pointer's hold on the box, or `null` while none is down. */
  readonly gesture: Gesture | null
  /** The edges of the picture that held the last change back; none after a change that nothing held back. */
  readonly stopped: readonly Edge[]
  /** Whether the last change met the smallest size of the box. */
  readonly atMinimum: boolean
  /** The crop Apply kept, or `null` before Apply and after Reset. */
  readonly applied: CropSnapshot | null
  /** The sentence the live region says: what the last change did and the crop it left. */
  readonly message: string
}

/** Everything that can happen to the cropper. */
export type CropAction =
  | { readonly type: 'reload' }
  | { readonly type: 'loaded' }
  | { readonly type: 'fail-next'; readonly value: boolean }
  | { readonly type: 'ratio'; readonly ratio: RatioId }
  | { readonly type: 'rotate'; readonly direction: 1 | -1 }
  | {
      readonly type: 'straighten'
      readonly degrees: number
      readonly announce: boolean
    }
  | {
      readonly type: 'zoom'
      readonly percent: number
      readonly announce: boolean
    }
  | { readonly type: 'begin'; readonly target: GrabTarget }
  | { readonly type: 'drag'; readonly delta: Point }
  | { readonly type: 'end' }
  | { readonly type: 'cancel' }
  | {
      readonly type: 'key'
      readonly target: GrabTarget
      readonly key: string
      readonly shift: boolean
    }
  | { readonly type: 'apply' }
  | { readonly type: 'reset' }

/** The actions that work while the picture is not ready: the load itself. */
const LOAD_ACTIONS: readonly CropAction['type'][] = [
  'reload',
  'loaded',
  'fail-next',
]

/** What each handle is called, for its name and for the sentences the live region says. */
export const HANDLE_NAMES: Readonly<Record<HandleId, string>> = {
  nw: 'top left corner',
  n: 'top edge',
  ne: 'top right corner',
  e: 'right edge',
  se: 'bottom right corner',
  s: 'bottom edge',
  sw: 'bottom left corner',
  w: 'left edge',
}

/** The handles that stand on the middle of an edge, with the axis the edge's value runs along. */
const EDGE_AXES: Readonly<Partial<Record<HandleId, 'across' | 'down'>>> = {
  w: 'across',
  e: 'across',
  n: 'down',
  s: 'down',
}

/** How far each arrow key moves a box or a corner, as a direction. */
const ARROW_DIRECTIONS: Readonly<Record<string, Point>> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
}

/** The word each arrow key gets in a sentence. */
const ARROW_WORDS: Readonly<Record<string, string>> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
}

/**
 * How far each key changes the value of an edge handle, which is a slider: right and up raise it, left and down lower
 * it, Page Up and Page Down move it by a big step, and Home and End send it to its least and its greatest.
 */
const SLIDER_DIRECTIONS: Readonly<Record<string, 1 | -1>> = {
  ArrowRight: 1,
  ArrowUp: 1,
  ArrowLeft: -1,
  ArrowDown: -1,
  PageUp: 1,
  PageDown: -1,
}

/** The arrow keys an edge handle takes along each axis: a left or right edge goes left and right, a top or bottom edge up and down. */
const ARROWS_OF_AXIS: Readonly<Record<'across' | 'down', readonly string[]>> = {
  across: ['ArrowLeft', 'ArrowRight'],
  down: ['ArrowUp', 'ArrowDown'],
}

/**
 * Gives the numbers that the specimen shows and says about a crop: the rectangle of the source it keeps and its ratio.
 *
 * @param crop - The box, the picture's place and the ratio.
 * @returns The rectangle in source pixels, the ratio as words and whether the rectangle is the bounding box of a turned crop.
 *
 * @example
 * ```ts
 * cropNumbersOf(initialCropState()) // => { x: 150, y: 100, width: 900, height: 600, ratio: '3:2', isBoundingBox: false }
 * ```
 */
export function cropNumbersOf(crop: CropSnapshot): Rect & {
  readonly ratio: string
  readonly isBoundingBox: boolean
} {
  return {
    ...sourceRectOf(crop.box, crop.view),
    ratio: ratioLabelOf(crop.box, crop.ratio),
    isBoundingBox: crop.view.straighten !== 0,
  }
}

/**
 * Gives the size of the picture Apply makes: the box, drawn at the picture's own pixels.
 *
 * @param crop - The box and the picture's place.
 * @returns The width and height in pixels.
 *
 * @example
 * ```ts
 * resultSizeOf(initialCropState()) // => { width: 900, height: 600 }
 * ```
 */
export function resultSizeOf(
  crop: Pick<CropSnapshot, 'box' | 'view'>,
): Pick<Rect, 'width' | 'height'> {
  const scale = scaleOf(crop.view)
  return {
    width: Math.round(crop.box.width / scale),
    height: Math.round(crop.box.height / scale),
  }
}

/**
 * Says the crop in one sentence: the live region ends every message with it.
 *
 * @param crop - The box, the picture's place and the ratio.
 * @returns The sentence.
 *
 * @example
 * ```ts
 * cropSentenceOf(initialCropState()) // => 'Crop: x 150, y 100, width 900, height 600 px of the source, ratio 3:2.'
 * ```
 */
export function cropSentenceOf(crop: CropSnapshot): string {
  const numbers = cropNumbersOf(crop)
  const note = numbers.isBoundingBox
    ? ' (the bounding box of the turned crop)'
    : ''
  return `Crop: x ${String(numbers.x)}, y ${String(numbers.y)}, width ${String(numbers.width)}, height ${String(numbers.height)} px of the source${note}, ratio ${numbers.ratio}${turnWordsOf(crop.view.turns)}.`
}

/**
 * Says how many quarter turns the picture has been given, to follow the ratio: the ratio is the shape of the result, so
 * a reader who sees a wide source rectangle and a tall ratio is told why.
 *
 * @param turns - The quarter turns clockwise.
 * @returns An empty string for no turn, or `, turned 90° clockwise`, `, turned 180° clockwise` and so on.
 *
 * @example
 * ```ts
 * turnWordsOf(1) // => ', turned 90° clockwise'
 * ```
 */
function turnWordsOf(turns: Turns): string {
  // A picture that is upright has nothing to add
  return turns === 0 ? '' : `, turned ${String(turns * 90)}° clockwise`
}

/**
 * Says how far the picture is straightened, in words.
 *
 * @param degrees - The straightening; clockwise is positive.
 * @returns The words: "0°", "12° clockwise" or "12° counter-clockwise".
 *
 * @example
 * ```ts
 * straightenWordsOf(-12) // => '12° counter-clockwise'
 * ```
 */
export function straightenWordsOf(degrees: number): string {
  // No turn has no direction
  if (degrees === 0) {
    return '0°'
  }
  return `${String(Math.abs(degrees))}° ${degrees > 0 ? 'clockwise' : 'counter-clockwise'}`
}

/**
 * Gives the crop the specimen starts in and Reset returns to, for a frame and a ratio.
 *
 * @param turns - The quarter turns of the picture.
 * @param ratio - The id of the ratio.
 * @returns The box, the view and the ratio.
 *
 * @example
 * ```ts
 * startingCropOf(0, 'free').box // => { x: 150, y: 100, width: 900, height: 600 }
 * ```
 */
function startingCropOf(turns: Turns, ratio: RatioId): CropSnapshot {
  return {
    box: defaultBoxOf(frameOf(turns), ratioValueOf(ratio)),
    view: { turns, straighten: 0, zoom: ZOOM_RANGE.min, pan: { x: 0, y: 0 } },
    ratio,
  }
}

/**
 * Gives the state the specimen starts in: the picture is ready, the ratio is Free and the box leaves an eighth of each
 * side clear.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialCropState().message // => 'Ready. Crop: x 150, y 100, width 900, height 600 px of the source, ratio 3:2.'
 * ```
 */
export function initialCropState(): CropState {
  const crop = startingCropOf(0, 'free')
  return {
    ...crop,
    image: 'ready',
    willFail: false,
    failNext: false,
    gesture: null,
    stopped: [],
    atMinimum: false,
    applied: null,
    message: `Ready. ${cropSentenceOf(crop)}`,
  }
}

/**
 * Takes the part of the state that makes a crop.
 *
 * @param state - The state.
 * @returns The box, the view and the ratio.
 *
 * @example
 * ```ts
 * snapshotOf(initialCropState()).ratio // => 'free'
 * ```
 */
export function snapshotOf(state: CropState): CropSnapshot {
  return { box: state.box, view: state.view, ratio: state.ratio }
}

/**
 * Tells whether two crops are the same box, the same view and the same ratio.
 *
 * @param first - A crop.
 * @param second - Another crop.
 * @returns Whether every number matches.
 *
 * @example
 * ```ts
 * isSameCrop(snapshotOf(initialCropState()), snapshotOf(initialCropState())) // => true
 * ```
 */
export function isSameCrop(first: CropSnapshot, second: CropSnapshot): boolean {
  return (
    first.ratio === second.ratio &&
    first.box.x === second.box.x &&
    first.box.y === second.box.y &&
    first.box.width === second.box.width &&
    first.box.height === second.box.height &&
    first.view.turns === second.view.turns &&
    first.view.straighten === second.view.straighten &&
    first.view.zoom === second.view.zoom &&
    first.view.pan.x === second.view.pan.x &&
    first.view.pan.y === second.view.pan.y
  )
}

/**
 * Tells whether Reset has nothing to undo: the crop is the starting crop and nothing was applied.
 *
 * @param state - The state.
 * @returns Whether Reset is disabled.
 *
 * @example
 * ```ts
 * isUntouched(initialCropState()) // => true
 * ```
 */
export function isUntouched(state: CropState): boolean {
  return (
    state.applied === null &&
    isSameCrop(snapshotOf(state), snapshotOf(initialCropState()))
  )
}

/**
 * Names the state the specimen is in, for the header and the tests: the load first, then an edge that held the box,
 * then the smallest size, then a pointer's hold, then an applied crop that nothing has changed.
 *
 * @param state - The state.
 * @returns The phase.
 *
 * @example
 * ```ts
 * phaseOf(initialCropState()) // => 'idle'
 * ```
 */
export function phaseOf(state: CropState): CropPhase {
  // A picture that is not ready is the whole story
  if (state.image !== 'ready') {
    return state.image
  }
  // An edge that held the box back is shown while it stays against it
  if (state.stopped.length > 0) {
    return 'at-edge'
  }
  // A box that could not get smaller is shown while it stays at its smallest size
  if (state.atMinimum) {
    return 'minimum'
  }
  // A pointer that is down says what it holds
  if (state.gesture !== null) {
    return state.gesture.target === 'move' ? 'dragging' : 'resizing'
  }
  const isApplied =
    state.applied !== null && isSameCrop(snapshotOf(state), state.applied)
  return isApplied ? 'applied' : 'idle'
}

/**
 * Says the edges that held a change back: "the left edge of the image", or "the top and left edges of the image".
 *
 * @param edges - The edges, in the order top, right, bottom, left.
 * @returns The words.
 *
 * @example
 * ```ts
 * edgeWordsOf(['top', 'left']) // => 'the top and left edges of the image'
 * ```
 */
export function edgeWordsOf(edges: readonly Edge[]): string {
  const names = orderedEdges(edges)
  const last = names.at(-1) ?? ''
  // One edge has no "and", and its noun takes the singular
  const listed =
    names.length === 1 ? last : `${names.slice(0, -1).join(', ')} and ${last}`
  return `the ${listed} ${names.length === 1 ? 'edge' : 'edges'} of the image`
}

/**
 * Says what held a change back, to follow "and stopped": the edges, the smallest size, or nothing.
 *
 * @param change - What the change came to.
 * @returns The words with a space before them, or an empty string when nothing held the change back.
 *
 * @example
 * ```ts
 * stopWordsOf({ box: { x: 0, y: 0, width: 900, height: 600 }, stopped: ['left'], atMinimum: false }) // => ' and stopped at the left edge of the image'
 * ```
 */
function stopWordsOf(change: BoxChange): string {
  const reasons = [
    ...(change.stopped.length > 0 ? [`at ${edgeWordsOf(change.stopped)}`] : []),
    ...(change.atMinimum ? ['at the smallest size'] : []),
  ]
  return reasons.length > 0 ? ` and stopped ${reasons.join(' and ')}` : ''
}

/**
 * Says what a move or a resize did: what was done, and what held it back.
 *
 * @param did - The opening words: "Moved the crop box" or "Resized from the right edge".
 * @param change - What the change came to.
 * @returns The words, ending in a full stop.
 *
 * @example
 * ```ts
 * didWords('Moved the crop box', { box: BOX, stopped: [], atMinimum: false }) // => 'Moved the crop box.'
 * ```
 */
function didWords(did: string, change: BoxChange): string {
  return `${did}${stopWordsOf(change)}.`
}

/**
 * Tells whether a key does something to a handle or to the box. A key that does nothing is left to the page (the
 * arrows scroll it, Escape leaves the stage).
 *
 * @param target - What has the focus.
 * @param key - The key's name.
 * @returns Whether the cropper takes the key.
 *
 * @example
 * ```ts
 * isKeyHandled('move', 'ArrowLeft') // => true
 * ```
 */
export function isKeyHandled(target: GrabTarget, key: string): boolean {
  return deltaOfKey(target, key, false) !== null
}

/**
 * Works out how far a key moves the box or a handle, in frame units.
 *
 * The box and a corner follow the arrows on the screen. An edge handle is a slider (the WAI-ARIA Authoring Practices
 * slider pattern): right and up raise its value, left and down lower it, Page Up and Page Down move it by a big step,
 * and Home and End send it as far as it goes. A left or right edge's value is its x; a top or bottom edge's value is
 * its height above the picture's bottom, so that up raises it.
 *
 * @param target - What has the focus.
 * @param key - The key's name.
 * @param shift - Whether Shift is held, which makes an arrow's step big.
 * @returns The distance to move, or `null` for a key the cropper does not take.
 *
 * @example
 * ```ts
 * deltaOfKey('e', 'ArrowRight', true) // => { x: 50, y: 0 }
 * ```
 */
export function deltaOfKey(
  target: GrabTarget,
  key: string,
  shift: boolean,
): Point | null {
  const axis = target === 'move' ? undefined : EDGE_AXES[target]
  const step = shift ? BIG_KEY_STEP : KEY_STEP
  // The middle of an edge is a slider with its own keys
  if (axis !== undefined) {
    const value = sliderChangeOf(key, step, axis)
    // The slider's value runs up the screen on a top or bottom edge, so a rise moves the edge up
    return value === null
      ? null
      : axis === 'across'
        ? { x: value, y: 0 }
        : { x: 0, y: -value }
  }
  const arrow = ARROW_DIRECTIONS[key]
  return arrow === undefined ? null : { x: arrow.x * step, y: arrow.y * step }
}

/**
 * Works out how far a key changes the value of a slider.
 *
 * @param key - The key's name.
 * @param step - How far an arrow changes it.
 * @param axis - The axis the edge's value runs along; the arrows of the other axis are not the slider's.
 * @returns The change, or `null` for a key the slider does not take.
 *
 * @example
 * ```ts
 * sliderChangeOf('PageDown', 10, 'across') // => -50
 * ```
 */
function sliderChangeOf(
  key: string,
  step: number,
  axis: 'across' | 'down',
): number | null {
  // Home and End go as far as the value goes
  if (key === 'Home') {
    return -FAR
  }
  // And the other end
  if (key === 'End') {
    return FAR
  }
  const direction = SLIDER_DIRECTIONS[key]
  const isOtherAxisArrow =
    key.startsWith('Arrow') && !ARROWS_OF_AXIS[axis].includes(key)
  // A key that is no slider key, or an arrow along the other axis, is not this slider's
  if (direction === undefined || isOtherAxisArrow) {
    return null
  }
  // Page Up and Page Down move by the big step, the arrows by the step in hand
  return direction * (key.startsWith('Page') ? BIG_KEY_STEP : step)
}

/** The handles that stand on the middle of an edge: each is a slider. */
type EdgeHandleId = 'n' | 'e' | 's' | 'w'

/**
 * Tells whether a handle stands on the middle of an edge, where it is a slider, or on a corner.
 *
 * @param handle - A handle.
 * @returns Whether it is `n`, `e`, `s` or `w`.
 *
 * @example
 * ```ts
 * isEdgeHandle('se') // => false
 * ```
 */
export function isEdgeHandle(handle: HandleId): handle is EdgeHandleId {
  return EDGE_AXES[handle] !== undefined
}

/**
 * Works out where an edge handle's value stands, and how far it may go each way, for the slider it is. A left or right
 * edge's value is its x; a top or bottom edge's value is its height above the picture's bottom, so that it rises as
 * the edge moves up.
 *
 * @param handle - An edge handle.
 * @param crop - The crop.
 * @returns The value now, the least and the greatest, and the words that say where the edge is ("x 150 px").
 *
 * @example
 * ```ts
 * edgeValueOf('w', snapshotOf(initialCropState())) // => { now: 150, least: 0, greatest: 750, text: 'x 150 px' }
 * ```
 */
export function edgeValueOf(
  handle: EdgeHandleId,
  crop: CropSnapshot,
): { now: number; least: number; greatest: number; text: string } {
  const frame = frameOf(crop.view.turns)
  const ratio = ratioValueOf(crop.ratio)
  const isAcross = EDGE_AXES[handle] === 'across'
  const valueOf = (box: Rect): number => {
    const values: Readonly<Record<EdgeHandleId, number>> = {
      w: box.x,
      e: box.x + box.width,
      n: frame.height - box.y,
      s: frame.height - (box.y + box.height),
    }
    return values[handle]
  }
  const sendFar = (direction: 1 | -1): Rect =>
    resizeBox(
      crop.box,
      handle,
      isAcross ? { x: direction * FAR, y: 0 } : { x: 0, y: -direction * FAR },
      ratio,
      frame,
    ).box
  const kept = sourceRectOf(crop.box, crop.view)
  const edgeCoordinates: Readonly<Record<EdgeHandleId, string>> = {
    w: `x ${String(kept.x)}`,
    e: `x ${String(kept.x + kept.width)}`,
    n: `y ${String(kept.y)}`,
    s: `y ${String(kept.y + kept.height)}`,
  }
  return {
    now: valueOf(crop.box),
    least: valueOf(sendFar(-1)),
    greatest: valueOf(sendFar(1)),
    text: `${edgeCoordinates[handle]} px`,
  }
}

/**
 * Applies a change of the box to the state.
 *
 * @param state - The state before.
 * @param change - What a move or a resize came to.
 * @returns The state with the new box and what held it back.
 *
 * @example
 * ```ts
 * withChange(initialCropState(), moveBox(BOX, { x: -400, y: 0 }, FRAME)).stopped // => ['left']
 * ```
 */
function withChange(state: CropState, change: BoxChange): CropState {
  return {
    ...state,
    box: change.box,
    stopped: change.stopped,
    atMinimum: change.atMinimum,
  }
}

/**
 * Works out the change a grab target makes from a box.
 *
 * @param state - The state, whose ratio and frame limit the change.
 * @param target - The box or a handle.
 * @param origin - The box the change starts from.
 * @param delta - How far to move it.
 * @returns What the change came to.
 *
 * @example
 * ```ts
 * changeOf(initialCropState(), 'move', initialCropState().box, { x: 30, y: 0 }).box.x // => 180
 * ```
 */
function changeOf(
  state: CropState,
  target: GrabTarget,
  origin: Rect,
  delta: Point,
): BoxChange {
  const frame = frameOf(state.view.turns)
  return target === 'move'
    ? moveBox(origin, delta, frame)
    : resizeBox(origin, target, delta, ratioValueOf(state.ratio), frame)
}

/**
 * Says what a gesture or a key did, to open the live region's sentence.
 *
 * @param target - The box or a handle.
 * @returns "Moved the crop box" or "Resized from the right edge".
 *
 * @example
 * ```ts
 * didOf('se') // => 'Resized from the bottom right corner'
 * ```
 */
function didOf(target: GrabTarget): string {
  return target === 'move'
    ? 'Moved the crop box'
    : `Resized from the ${HANDLE_NAMES[target]}`
}

/**
 * Starts a gesture: the box is taken, and the live region says what is being done.
 *
 * @param state - The state before.
 * @param target - What the pointer took hold of.
 * @returns The state with the gesture, or the state itself when one is already down.
 *
 * @example
 * ```ts
 * begin(initialCropState(), 'move').message // => 'Moving the crop box.'
 * ```
 */
function begin(state: CropState, target: GrabTarget): CropState {
  // One pointer holds the box at a time
  if (state.gesture !== null) {
    return state
  }
  return {
    ...state,
    gesture: { target, origin: state.box },
    stopped: [],
    atMinimum: false,
    message:
      target === 'move'
        ? 'Moving the crop box.'
        : `Resizing from the ${HANDLE_NAMES[target]}.`,
  }
}

/**
 * Moves the box while a gesture is down: the box is worked out from where the gesture began, so that a pointer that
 * goes past an edge and comes back finds the box again.
 *
 * @param state - The state before.
 * @param delta - How far the pointer has gone since the gesture began, in frame units.
 * @returns The state with the new box.
 *
 * @example
 * ```ts
 * drag(begin(initialCropState(), 'move'), { x: 30, y: 0 }).box.x // => 180
 * ```
 */
function drag(state: CropState, delta: Point): CropState {
  // No pointer is down: nothing to follow
  if (state.gesture === null) {
    return state
  }
  return withChange(
    state,
    changeOf(state, state.gesture.target, state.gesture.origin, delta),
  )
}

/**
 * Ends a gesture where the pointer let go, and says the crop it left.
 *
 * @param state - The state before.
 * @returns The state without the gesture, with the sentence of what was done.
 *
 * @example
 * ```ts
 * end(drag(begin(initialCropState(), 'move'), { x: -400, y: 0 })).message // => 'Moved the crop box and stopped at the left edge of the image. Crop: x 0, y 100, width 900, height 600 px of the source, ratio 3:2.'
 * ```
 */
function end(state: CropState): CropState {
  // No pointer was down
  if (state.gesture === null) {
    return state
  }
  const change = {
    box: state.box,
    stopped: state.stopped,
    atMinimum: state.atMinimum,
  }
  return {
    ...state,
    gesture: null,
    message: `${didWords(didOf(state.gesture.target), change)} ${cropSentenceOf(state)}`,
  }
}

/**
 * Calls a gesture off: the box goes back to where it was when the pointer went down.
 *
 * @param state - The state before.
 * @returns The state with the box put back.
 *
 * @example
 * ```ts
 * cancel(drag(begin(initialCropState(), 'move'), { x: 30, y: 0 })).box.x // => 150
 * ```
 */
function cancel(state: CropState): CropState {
  // No pointer was down
  if (state.gesture === null) {
    return state
  }
  const restored = { ...state, box: state.gesture.origin }
  return {
    ...restored,
    gesture: null,
    stopped: [],
    atMinimum: false,
    message: `Cancelled. The crop box is back where it was. ${cropSentenceOf(restored)}`,
  }
}

/**
 * Moves or resizes the box by a key, and says what the key did.
 *
 * @param state - The state before.
 * @param target - What has the focus.
 * @param key - The key's name.
 * @param shift - Whether Shift is held.
 * @returns The state after, or the state itself for a key the cropper does not take.
 *
 * @example
 * ```ts
 * press(initialCropState(), 'move', 'ArrowRight', false).box.x // => 160
 * ```
 */
function press(
  state: CropState,
  target: GrabTarget,
  key: string,
  shift: boolean,
): CropState {
  const delta = deltaOfKey(target, key, shift)
  // A key that does nothing here is not the cropper's
  if (delta === null) {
    return state
  }
  const change = changeOf(state, target, state.box, delta)
  const moved = withChange(state, change)
  const sentence = cropSentenceOf(moved)
  // A key that moves nothing says why: an edge or the smallest size held it
  if (
    change.box.x === state.box.x &&
    change.box.y === state.box.y &&
    change.box.width === state.box.width &&
    change.box.height === state.box.height
  ) {
    const reason =
      change.stopped.length > 0
        ? `it is at ${edgeWordsOf(change.stopped)}`
        : 'it is at its smallest size'
    return {
      ...moved,
      message: `The crop box cannot go further: ${reason}. ${sentence}`,
    }
  }
  const direction = target === 'move' ? ` ${ARROW_WORDS[key] ?? ''}` : ''
  return {
    ...moved,
    message: `${didWords(`${didOf(target)}${direction}`, change)} ${sentence}`,
  }
}

/**
 * Gives the box a ratio and refits it.
 *
 * @param state - The state before.
 * @param ratio - The id of the ratio.
 * @returns The state with the refitted box.
 *
 * @example
 * ```ts
 * chooseRatio(initialCropState(), '1:1').box // => { x: 300, y: 100, width: 600, height: 600 }
 * ```
 */
function chooseRatio(state: CropState, ratio: RatioId): CropState {
  const frame = frameOf(state.view.turns)
  const value = ratioValueOf(ratio)
  const next = {
    ...state,
    ratio,
    box: fitToRatio(state.box, value, frame),
    stopped: [],
    atMinimum: false,
  }
  const words =
    ratio === 'free'
      ? 'The crop box keeps its shape.'
      : 'The crop box is refitted.'
  return {
    ...next,
    message: `Aspect ratio: ${ratio === 'free' ? 'Free' : ratio}. ${words} ${cropSentenceOf(next)}`,
  }
}

/**
 * Turns the picture a quarter turn: the frame swaps its sides and the box is refitted to it, the straightening and the
 * zoom stay.
 *
 * @param state - The state before.
 * @param direction - 1 for clockwise, -1 for counter-clockwise.
 * @returns The state after.
 *
 * @example
 * ```ts
 * rotate(initialCropState(), 1).view.turns // => 1
 * ```
 */
function rotate(state: CropState, direction: 1 | -1): CropState {
  const turnsInOrder: readonly Turns[] = [0, 1, 2, 3]
  const turns = turnsInOrder[(state.view.turns + direction + 4) % 4] ?? 0
  const frame = frameOf(turns)
  const next = {
    ...state,
    view: { ...state.view, turns, pan: { x: 0, y: 0 } },
    box: defaultBoxOf(frame, ratioValueOf(state.ratio)),
    stopped: [],
    atMinimum: false,
  }
  const words = direction === 1 ? 'clockwise' : 'counter-clockwise'
  return {
    ...next,
    message: `Rotated 90° ${words}. The crop box is refitted. ${cropSentenceOf(next)}`,
  }
}

/**
 * Changes the straightening or the zoom about the middle of the crop box.
 *
 * @param state - The state before.
 * @param change - The new straightening or zoom, already within its range.
 * @param announce - Whether the live region says it.
 * @param said - The opening words of the sentence: "Zoom: 150%".
 * @returns The state after.
 *
 * @example
 * ```ts
 * retargetView(initialCropState(), { zoom: 200 }, false, 'Zoom: 200%').view.zoom // => 200
 * ```
 */
function retargetView(
  state: CropState,
  change: Partial<Pick<View, 'straighten' | 'zoom'>>,
  announce: boolean,
  said: string,
): CropState {
  const frame = frameOf(state.view.turns)
  const next = {
    ...state,
    view: retarget(state.view, change, centreOf(state.box, frame)),
  }
  return announce
    ? { ...next, message: `${said}. ${cropSentenceOf(next)}` }
    : next
}

/**
 * Keeps Apply's result and says it.
 *
 * @param state - The state before.
 * @returns The state with the applied crop.
 *
 * @example
 * ```ts
 * apply(initialCropState()).message // => 'Applied. The result is 900 by 600 px. Crop: x 150, y 100, width 900, height 600 px of the source, ratio 3:2.'
 * ```
 */
function apply(state: CropState): CropState {
  const size = resultSizeOf(state)
  return {
    ...state,
    applied: snapshotOf(state),
    message: `Applied. The result is ${String(size.width)} by ${String(size.height)} px. ${cropSentenceOf(state)}`,
  }
}

/**
 * Puts the starting crop back: the picture upright, unzoomed and unmoved, the ratio Free, and the result cleared. The
 * picture itself, and whether the next load fails, stay as they are.
 *
 * @param state - The state before.
 * @returns The state after.
 *
 * @example
 * ```ts
 * reset(rotate(initialCropState(), 1)).view.turns // => 0
 * ```
 */
function reset(state: CropState): CropState {
  const crop = startingCropOf(0, 'free')
  return {
    ...state,
    ...crop,
    gesture: null,
    stopped: [],
    atMinimum: false,
    applied: null,
    message: `Reset. ${cropSentenceOf(crop)}`,
  }
}

/**
 * Starts a load of the picture: Reload and Retry.
 *
 * @param state - The state before.
 * @returns The state while the picture is on its way; a load already on its way is left alone.
 *
 * @example
 * ```ts
 * reload(initialCropState()).image // => 'loading'
 * ```
 */
function reload(state: CropState): CropState {
  // A load that is on its way is not started twice
  if (state.image === 'loading') {
    return state
  }
  return {
    ...state,
    image: 'loading',
    willFail: state.failNext,
    failNext: false,
    gesture: null,
    stopped: [],
    atMinimum: false,
    message: 'Loading the image.',
  }
}

/**
 * Ends a load: the picture is ready, or it failed because the switch said so.
 *
 * @param state - The state before.
 * @returns The state after; a state that is not loading is left alone.
 *
 * @example
 * ```ts
 * finishLoad(reload(initialCropState())).image // => 'ready'
 * ```
 */
function finishLoad(state: CropState): CropState {
  // Nothing is on its way
  if (state.image !== 'loading') {
    return state
  }
  return state.willFail
    ? {
        ...state,
        image: 'error',
        willFail: false,
        message: 'The image could not be loaded. Press Retry to try again.',
      }
    : {
        ...state,
        image: 'ready',
        message: `The image is ready. ${cropSentenceOf(state)}`,
      }
}

/**
 * Turns the switch that makes the next load fail.
 *
 * @param state - The state before.
 * @param value - Whether the next load fails.
 * @returns The state after.
 *
 * @example
 * ```ts
 * setFailNext(initialCropState(), true).failNext // => true
 * ```
 */
function setFailNext(state: CropState, value: boolean): CropState {
  return {
    ...state,
    failNext: value,
    message: value ? 'The next load will fail.' : 'The next load will work.',
  }
}

/**
 * The one place that decides what each thing that happens does to the cropper.
 *
 * Everything but a load is ignored while the picture is not ready, which is what disables the controls.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after; the same state when the action changes nothing.
 *
 * @example
 * ```ts
 * cropReducer(initialCropState(), { type: 'ratio', ratio: '1:1' }).box // => { x: 300, y: 100, width: 600, height: 600 }
 * ```
 */
export function cropReducer(state: CropState, action: CropAction): CropState {
  // A picture that is not ready takes nothing but its own load
  if (state.image !== 'ready' && !LOAD_ACTIONS.includes(action.type)) {
    return state
  }
  // One case for each thing that can happen to the cropper
  switch (action.type) {
    case 'reload':
      return reload(state)
    case 'loaded':
      return finishLoad(state)
    case 'fail-next':
      return setFailNext(state, action.value)
    case 'ratio':
      return chooseRatio(state, action.ratio)
    case 'rotate':
      return rotate(state, action.direction)
    case 'straighten':
      return retargetView(
        state,
        { straighten: straightenOf(action.degrees) },
        action.announce,
        `Straighten: ${straightenWordsOf(straightenOf(action.degrees))}`,
      )
    case 'zoom':
      return retargetView(
        state,
        { zoom: zoomOf(action.percent) },
        action.announce,
        `Zoom: ${String(zoomOf(action.percent))}%`,
      )
    case 'begin':
      return begin(state, action.target)
    case 'drag':
      return drag(state, action.delta)
    case 'end':
      return end(state)
    case 'cancel':
      return cancel(state)
    case 'key':
      return press(state, action.target, action.key, action.shift)
    case 'apply':
      return apply(state)
    case 'reset':
      return reset(state)
  }
}

/**
 * Brings a zoom to a step of the slider within its range.
 *
 * @param percent - The zoom asked for, in percent.
 * @returns The zoom, in whole steps of the slider and between its least and greatest.
 *
 * @example
 * ```ts
 * zoomOf(137) // => 135
 * ```
 */
export function zoomOf(percent: number): number {
  return clamp(
    Math.round(percent / ZOOM_RANGE.step) * ZOOM_RANGE.step,
    ZOOM_RANGE.min,
    ZOOM_RANGE.max,
  )
}

/**
 * Brings a straightening to a whole degree within its range.
 *
 * @param degrees - The straightening asked for.
 * @returns The straightening, in whole degrees and between its least and greatest.
 *
 * @example
 * ```ts
 * straightenOf(-60.4) // => -45
 * ```
 */
export function straightenOf(degrees: number): number {
  return clamp(Math.round(degrees), STRAIGHTEN_RANGE.min, STRAIGHTEN_RANGE.max)
}

/**
 * Works out the zoom a pinch gives: the zoom the fingers started at, scaled by how far apart the fingers are now
 * against how far apart they were.
 *
 * @param startZoom - The zoom in percent when the second finger went down.
 * @param startDistance - How far apart the two fingers were then, in pixels.
 * @param distance - How far apart they are now, in pixels.
 * @returns The zoom, in whole steps of the slider and within its range; the start zoom when the fingers began on one point.
 *
 * @example
 * ```ts
 * pinchZoomOf(100, 80, 160) // => 200
 * ```
 */
export function pinchZoomOf(
  startZoom: number,
  startDistance: number,
  distance: number,
): number {
  // Fingers that began on one point have no distance to scale by
  if (startDistance <= 0) {
    return startZoom
  }
  return zoomOf((startZoom * distance) / startDistance)
}
