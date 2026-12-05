/**
 * The geometry of the image cropper: where the crop box may stand in the picture's frame, how a handle or a key moves
 * it, how the picture is turned and zoomed under it, and which pixels of the source the box keeps. Pure TypeScript with
 * no DOM, so that every move is tested without a browser; the specimen's components only draw what these functions
 * and {@link cropReducer} have decided.
 *
 * Two coordinate systems meet here. The source is the picture as drawn ({@link SOURCE_SIZE} pixels). The frame is the
 * window the reader looks through: the source after its quarter turns, measured in the same units, so that at no zoom
 * and no straightening a frame unit is a source pixel. The crop box lives in the frame; the picture moves under it.
 */

/** A place in the frame, in frame units. */
export interface Point {
  readonly x: number
  readonly y: number
}

/** A width and a height, in frame units or source pixels. */
export interface Size {
  readonly width: number
  readonly height: number
}

/** A rectangle: its top left corner and its size. */
export interface Rect extends Point, Size {}

/** One edge of the frame, or of the crop box. */
export type Edge = 'top' | 'right' | 'bottom' | 'left'

/** The eight handles of the crop box, named by the compass point of the edge or corner they stand on. */
export type HandleId = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w'

/** The size of the generated picture, in source pixels: the picture the specimen draws is 3:2. */
export const SOURCE_SIZE: Size = { width: 1200, height: 800 }

/**
 * The least either side of the crop box has, in frame units. On a phone 300 units are about 90 pixels, which leaves each
 * of the three handles on a side its own 44 pixel square.
 */
const MIN_SIZE = 300

/** How far an arrow key moves the crop box or an edge, in frame units. */
export const KEY_STEP = 10

/** How far Shift with an arrow key, or Page Up and Page Down, moves it. */
export const BIG_KEY_STEP = 50

/** A distance longer than any frame side: Home and End send an edge this far, and the frame stops it. */
export const FAR = 4000

/** The zoom the slider and the pinch give, in percent of the picture's size under the crop box. */
export const ZOOM_RANGE = { min: 100, max: 400, step: 5 } as const

/** The straightening the slider gives, in degrees: clockwise is positive. */
export const STRAIGHTEN_RANGE = { min: -45, max: 45, step: 1 } as const

/** How many quarter turns clockwise the picture has been given. */
export type Turns = 0 | 1 | 2 | 3

/** The picture's place under the crop box: its quarter turns, its straightening, its zoom and where it is moved to. */
export interface View {
  /** The quarter turns clockwise. */
  readonly turns: Turns
  /** The extra turn in degrees, from {@link STRAIGHTEN_RANGE}. */
  readonly straighten: number
  /** The zoom in percent, from {@link ZOOM_RANGE}. */
  readonly zoom: number
  /** Where the picture's centre stands, relative to the frame's centre, in frame units. */
  readonly pan: Point
}

/** The aspect ratios the box can be locked to, and Free. */
export const RATIO_IDS = ['free', '1:1', '4:3', '16:9', '3:4'] as const

/** The id of an aspect ratio: how the radio group names it. */
export type RatioId = (typeof RATIO_IDS)[number]

/** Each ratio as width over height, or `null` for Free. */
const RATIO_VALUES: Readonly<Record<RatioId, number | null>> = {
  free: null,
  '1:1': 1,
  '4:3': 4 / 3,
  '16:9': 16 / 9,
  '3:4': 3 / 4,
}

/** The eight handles in the order the Tab key visits them: clockwise from the top left corner. */
export const HANDLE_IDS: readonly HandleId[] = [
  'nw',
  'n',
  'ne',
  'e',
  'se',
  's',
  'sw',
  'w',
]

/** Which sides of the box a handle moves: -1 is the left or top side, 1 the right or bottom side, 0 neither. */
interface HandleSides {
  readonly sx: -1 | 0 | 1
  readonly sy: -1 | 0 | 1
}

/** The sides each handle moves. */
const HANDLE_SIDES: Readonly<Record<HandleId, HandleSides>> = {
  nw: { sx: -1, sy: -1 },
  n: { sx: 0, sy: -1 },
  ne: { sx: 1, sy: -1 },
  e: { sx: 1, sy: 0 },
  se: { sx: 1, sy: 1 },
  s: { sx: 0, sy: 1 },
  sw: { sx: -1, sy: 1 },
  w: { sx: -1, sy: 0 },
}

/** What a move of the box, or a resize from a handle, came to. */
export interface BoxChange {
  /** The box after the change, in whole frame units. */
  readonly box: Rect
  /** The edges of the frame that held the box back, in the order top, right, bottom, left. */
  readonly stopped: readonly Edge[]
  /** Whether the box could not get smaller, so that the change was held back at {@link MIN_SIZE}. */
  readonly atMinimum: boolean
}

/** The edges in the order a message names them. */
const EDGE_ORDER: readonly Edge[] = ['top', 'right', 'bottom', 'left']

/**
 * Keeps a number between two limits. When the limits cross, the upper one wins, so that a box never leaves the frame.
 *
 * @param value - The number.
 * @param least - The lower limit.
 * @param most - The upper limit.
 * @returns The number, or the limit it passed.
 *
 * @example
 * ```ts
 * clamp(-4, 0, 10) // => 0
 * ```
 */
export function clamp(value: number, least: number, most: number): number {
  return Math.min(Math.max(value, least), most)
}

/**
 * Gives the aspect ratio of an id as width over height.
 *
 * @param id - The ratio's id.
 * @returns The ratio, or `null` for Free.
 *
 * @example
 * ```ts
 * ratioValueOf('4:3') // => 1.3333333333333333
 * ```
 */
export function ratioValueOf(id: RatioId): number | null {
  return RATIO_VALUES[id]
}

/**
 * Gives the frame for a number of quarter turns: the source's own size, or with its sides swapped.
 *
 * @param turns - The quarter turns.
 * @returns The frame's size in frame units.
 *
 * @example
 * ```ts
 * frameOf(1) // => { width: 800, height: 1200 }
 * ```
 */
export function frameOf(turns: Turns): Size {
  return turns % 2 === 0
    ? SOURCE_SIZE
    : { width: SOURCE_SIZE.height, height: SOURCE_SIZE.width }
}

/**
 * Orders the edges the way a message names them.
 *
 * @param edges - Some edges, in any order and maybe twice.
 * @returns The edges once each, as top, right, bottom, left.
 *
 * @example
 * ```ts
 * orderedEdges(['left', 'top', 'left']) // => ['top', 'left']
 * ```
 */
export function orderedEdges(edges: readonly Edge[]): Edge[] {
  return EDGE_ORDER.filter((edge) => edges.includes(edge))
}

/**
 * Moves the box by a distance and keeps it inside the frame.
 *
 * @param origin - The box where the move began.
 * @param delta - How far to move it, from where it began.
 * @param frame - The frame's size.
 * @returns The box, and the edges that held it back.
 *
 * @example
 * ```ts
 * moveBox({ x: 150, y: 100, width: 900, height: 600 }, { x: -400, y: 0 }, { width: 1200, height: 800 }).box.x // => 0
 * ```
 */
export function moveBox(origin: Rect, delta: Point, frame: Size): BoxChange {
  const wantedX = origin.x + delta.x
  const wantedY = origin.y + delta.y
  const stopped: Edge[] = []
  // A box asked past an edge stays against it, and the edge says so
  if (wantedX < 0) {
    stopped.push('left')
  }
  // Past the right edge
  if (wantedX > frame.width - origin.width) {
    stopped.push('right')
  }
  // Past the top edge
  if (wantedY < 0) {
    stopped.push('top')
  }
  // Past the bottom edge
  if (wantedY > frame.height - origin.height) {
    stopped.push('bottom')
  }
  return {
    box: {
      ...origin,
      x: clamp(Math.round(wantedX), 0, frame.width - origin.width),
      y: clamp(Math.round(wantedY), 0, frame.height - origin.height),
    },
    stopped: orderedEdges(stopped),
    atMinimum: false,
  }
}

/** What one axis of a free resize came to. */
interface AxisChange {
  readonly start: number
  readonly size: number
  /** Whether the frame's low (left, top) or high (right, bottom) edge held the side back. */
  readonly stoppedAt: 'low' | 'high' | null
  readonly atMinimum: boolean
}

/**
 * Moves one side of the box along one axis, and keeps the box between the frame's edges and its smallest size.
 *
 * @param start - Where the box starts on the axis.
 * @param size - How long the box is on the axis.
 * @param side - Which side moves: -1 the low side, 1 the high side, 0 neither.
 * @param delta - How far the side is asked to move.
 * @param limit - The frame's length on the axis.
 * @returns The box's start and size on the axis, and what held the side back.
 *
 * @example
 * ```ts
 * resizeAxis(150, 900, 1, 100, 1200) // => { start: 150, size: 1000, stoppedAt: null, atMinimum: false }
 * ```
 */
function resizeAxis(
  start: number,
  size: number,
  side: -1 | 0 | 1,
  delta: number,
  limit: number,
): AxisChange {
  // A handle that does not move this axis leaves it as it is
  if (side === 0) {
    return { start, size, stoppedAt: null, atMinimum: false }
  }
  const end = start + size
  // The low side moves: the high side is its anchor
  if (side < 0) {
    const wanted = start + delta
    const value = clamp(Math.round(wanted), 0, end - MIN_SIZE)
    return {
      start: value,
      size: end - value,
      stoppedAt: wanted < 0 ? 'low' : null,
      atMinimum: wanted > end - MIN_SIZE,
    }
  }
  const wanted = end + delta
  const value = clamp(Math.round(wanted), start + MIN_SIZE, limit)
  return {
    start,
    size: value - start,
    stoppedAt: wanted > limit ? 'high' : null,
    atMinimum: wanted < start + MIN_SIZE,
  }
}

/**
 * Resizes the box from a handle with the sides free: each side moves on its own.
 *
 * @param origin - The box where the resize began.
 * @param sides - The sides the handle moves.
 * @param delta - How far the handle is asked to move.
 * @param frame - The frame's size.
 * @returns The box, and what held it back.
 *
 * @example
 * ```ts
 * resizeFree({ x: 150, y: 100, width: 900, height: 600 }, { sx: 1, sy: 0 }, { x: 60, y: 0 }, { width: 1200, height: 800 }).box.width // => 960
 * ```
 */
function resizeFree(
  origin: Rect,
  sides: HandleSides,
  delta: Point,
  frame: Size,
): BoxChange {
  const across = resizeAxis(
    origin.x,
    origin.width,
    sides.sx,
    delta.x,
    frame.width,
  )
  const down = resizeAxis(
    origin.y,
    origin.height,
    sides.sy,
    delta.y,
    frame.height,
  )
  const stopped: Edge[] = []
  // The low side of an axis is its left or top edge, the high side its right or bottom edge
  if (across.stoppedAt !== null) {
    stopped.push(across.stoppedAt === 'low' ? 'left' : 'right')
  }
  // The same for the vertical axis
  if (down.stoppedAt !== null) {
    stopped.push(down.stoppedAt === 'low' ? 'top' : 'bottom')
  }
  return {
    box: {
      x: across.start,
      y: down.start,
      width: across.size,
      height: down.size,
    },
    stopped: orderedEdges(stopped),
    atMinimum: across.atMinimum || down.atMinimum,
  }
}

/**
 * Gives the least width a box of a locked ratio may have, so that neither side is shorter than {@link MIN_SIZE}.
 *
 * @param ratio - Width over height.
 * @returns The width in frame units.
 *
 * @example
 * ```ts
 * leastWidthOf(16 / 9) // => 534
 * ```
 */
function leastWidthOf(ratio: number): number {
  return Math.ceil(Math.max(MIN_SIZE, MIN_SIZE * ratio))
}

/**
 * Resizes the box from a corner with the ratio locked: the opposite corner stays, and whichever side the pointer
 * changed more, in proportion, leads while the other follows the ratio.
 *
 * @param origin - The box where the resize began.
 * @param sides - The sides the corner moves.
 * @param delta - How far the corner is asked to move.
 * @param ratio - Width over height.
 * @param frame - The frame's size.
 * @returns The box, and what held it back.
 *
 * @example
 * ```ts
 * resizeCornerLocked({ x: 200, y: 100, width: 800, height: 600 }, { sx: 1, sy: 1 }, { x: 80, y: 0 }, 4 / 3, { width: 1200, height: 800 }).box // => { x: 200, y: 100, width: 880, height: 660 }
 * ```
 */
function resizeCornerLocked(
  origin: Rect,
  sides: HandleSides,
  delta: Point,
  ratio: number,
  frame: Size,
): BoxChange {
  const anchor = {
    x: sides.sx > 0 ? origin.x : origin.x + origin.width,
    y: sides.sy > 0 ? origin.y : origin.y + origin.height,
  }
  const askedWidth = origin.width + sides.sx * delta.x
  const askedHeight = origin.height + sides.sy * delta.y
  const isLedByWidth =
    Math.abs(askedWidth / origin.width - 1) >=
    Math.abs(askedHeight / origin.height - 1)
  const asked = isLedByWidth ? askedWidth : askedHeight * ratio
  // The frame's room from the anchor to its edge, across and down
  const roomAcross = sides.sx > 0 ? frame.width - anchor.x : anchor.x
  const roomDown = sides.sy > 0 ? frame.height - anchor.y : anchor.y
  const most = Math.floor(Math.min(roomAcross, roomDown * ratio))
  const width = clamp(Math.round(asked), leastWidthOf(ratio), most)
  const height = Math.min(Math.round(width / ratio), roomDown)
  const stopped: Edge[] = []
  // The box was held when it asked for more than the room allows, by the side whose room ran out first
  if (asked > most && roomAcross <= roomDown * ratio) {
    stopped.push(sides.sx > 0 ? 'right' : 'left')
  }
  // Or by the side whose room is the height's
  if (asked > most && roomDown * ratio <= roomAcross) {
    stopped.push(sides.sy > 0 ? 'bottom' : 'top')
  }
  return {
    box: {
      x: sides.sx > 0 ? anchor.x : anchor.x - width,
      y: sides.sy > 0 ? anchor.y : anchor.y - height,
      width,
      height,
    },
    stopped: orderedEdges(stopped),
    atMinimum: asked < leastWidthOf(ratio),
  }
}

/**
 * Swaps the axes of a rectangle: its x and y, and its width and height.
 *
 * @param rect - The rectangle.
 * @returns The rectangle turned over its diagonal.
 *
 * @example
 * ```ts
 * transpose({ x: 1, y: 2, width: 30, height: 40 }) // => { x: 2, y: 1, width: 40, height: 30 }
 * ```
 */
function transpose(rect: Rect): Rect {
  return { x: rect.y, y: rect.x, width: rect.height, height: rect.width }
}

/**
 * Gives the edge on the other axis: the edge a message names after the axes of a change were swapped back.
 *
 * @param edge - An edge of the swapped frame.
 * @returns The edge of the real frame.
 *
 * @example
 * ```ts
 * transposeEdge('left') // => 'top'
 * ```
 */
function transposeEdge(edge: Edge): Edge {
  const swapped: Readonly<Record<Edge, Edge>> = {
    left: 'top',
    top: 'left',
    right: 'bottom',
    bottom: 'right',
  }
  return swapped[edge]
}

/**
 * Resizes the box from the middle of a left or right edge with the ratio locked: the opposite edge stays, the width
 * follows the pointer and the height follows the ratio, about the box's own middle line.
 *
 * @param origin - The box where the resize began.
 * @param sx - Which edge moves: -1 the left one, 1 the right one.
 * @param deltaX - How far the edge is asked to move.
 * @param ratio - Width over height.
 * @param frame - The frame's size.
 * @returns The box, and what held it back.
 *
 * @example
 * ```ts
 * resizeSideLocked({ x: 200, y: 100, width: 800, height: 600 }, 1, 40, 4 / 3, { width: 1200, height: 800 }).box // => { x: 200, y: 85, width: 840, height: 630 }
 * ```
 */
function resizeSideLocked(
  origin: Rect,
  sx: -1 | 1,
  deltaX: number,
  ratio: number,
  frame: Size,
): BoxChange {
  const asked = origin.width + sx * deltaX
  const middle = origin.y + origin.height / 2
  // The height grows from the middle line, so the nearer of the frame's top and bottom sets its limit
  const roomDown = 2 * Math.min(middle, frame.height - middle)
  const roomAcross = sx > 0 ? frame.width - origin.x : origin.x + origin.width
  const most = Math.floor(Math.min(roomAcross, roomDown * ratio))
  const width = clamp(Math.round(asked), leastWidthOf(ratio), most)
  const height = Math.round(width / ratio)
  const stopped: Edge[] = []
  // The dragged edge held the box when the frame's side ran out first; the nearer of top and bottom, when the height did
  if (asked > most && roomAcross <= roomDown * ratio) {
    stopped.push(sx > 0 ? 'right' : 'left')
  }
  // Or the nearer of top and bottom when the height ran out first
  if (asked > most && roomDown * ratio <= roomAcross) {
    stopped.push(middle <= frame.height - middle ? 'top' : 'bottom')
  }
  return {
    box: {
      x: sx > 0 ? origin.x : origin.x + origin.width - width,
      y: clamp(Math.round(middle - height / 2), 0, frame.height - height),
      width,
      height,
    },
    stopped: orderedEdges(stopped),
    atMinimum: asked < leastWidthOf(ratio),
  }
}

/**
 * Resizes the box from the middle of a top or bottom edge with the ratio locked, as {@link resizeSideLocked} does
 * from a left or right one, by turning the axes over.
 *
 * @param origin - The box where the resize began.
 * @param sy - Which edge moves: -1 the top one, 1 the bottom one.
 * @param deltaY - How far the edge is asked to move.
 * @param ratio - Width over height.
 * @param frame - The frame's size.
 * @returns The box, and what held it back.
 *
 * @example
 * ```ts
 * resizeEndLocked({ x: 200, y: 100, width: 800, height: 600 }, 1, 30, 4 / 3, { width: 1200, height: 800 }).box.width // => 840
 * ```
 */
function resizeEndLocked(
  origin: Rect,
  sy: -1 | 1,
  deltaY: number,
  ratio: number,
  frame: Size,
): BoxChange {
  const turned = resizeSideLocked(transpose(origin), sy, deltaY, 1 / ratio, {
    width: frame.height,
    height: frame.width,
  })
  return {
    box: transpose(turned.box),
    stopped: orderedEdges(turned.stopped.map(transposeEdge)),
    atMinimum: turned.atMinimum,
  }
}

/**
 * Resizes the box from a handle, as a pointer or a key asks. A free box moves each side on its own; a locked one
 * keeps its ratio and the opposite corner or edge where it stands.
 *
 * Every change is worked out from the box where the gesture began, so that a pointer that goes past an edge and comes
 * back finds the box again.
 *
 * @param origin - The box where the resize began.
 * @param handle - The handle that is moved.
 * @param delta - How far the handle is asked to move from where it began.
 * @param ratio - Width over height of the locked ratio, or `null` for Free.
 * @param frame - The frame's size.
 * @returns The box, the edges that held it back, and whether it met its smallest size.
 *
 * @example
 * ```ts
 * resizeBox({ x: 150, y: 100, width: 900, height: 600 }, 'e', { x: 60, y: 0 }, null, { width: 1200, height: 800 }).box.width // => 960
 * ```
 */
export function resizeBox(
  origin: Rect,
  handle: HandleId,
  delta: Point,
  ratio: number | null,
  frame: Size,
): BoxChange {
  const sides = HANDLE_SIDES[handle]
  // Free: every side on its own
  if (ratio === null) {
    return resizeFree(origin, sides, delta, frame)
  }
  // A corner moves both axes
  if (sides.sx !== 0 && sides.sy !== 0) {
    return resizeCornerLocked(origin, sides, delta, ratio, frame)
  }
  // A left or right edge moves the width; a top or bottom edge the height
  return sides.sx === 0
    ? resizeEndLocked(origin, sides.sy === 1 ? 1 : -1, delta.y, ratio, frame)
    : resizeSideLocked(origin, sides.sx === 1 ? 1 : -1, delta.x, ratio, frame)
}

/**
 * Gives the box a ratio: the largest box of that ratio inside the box it had, about the same middle, and never
 * smaller than {@link MIN_SIZE}. Free keeps the box as it is.
 *
 * @param box - The box before.
 * @param ratio - Width over height, or `null` for Free.
 * @param frame - The frame's size.
 * @returns The refitted box, inside the frame.
 *
 * @example
 * ```ts
 * fitToRatio({ x: 150, y: 100, width: 900, height: 600 }, 1, { width: 1200, height: 800 }) // => { x: 300, y: 100, width: 600, height: 600 }
 * ```
 */
export function fitToRatio(box: Rect, ratio: number | null, frame: Size): Rect {
  // Free has no shape to give
  if (ratio === null) {
    return box
  }
  const inscribed = Math.min(box.width, box.height * ratio)
  const width = Math.round(Math.max(inscribed, leastWidthOf(ratio)))
  const height = Math.round(width / ratio)
  const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  return {
    x: clamp(Math.round(centre.x - width / 2), 0, frame.width - width),
    y: clamp(Math.round(centre.y - height / 2), 0, frame.height - height),
    width,
    height,
  }
}

/**
 * Gives the box the specimen starts with, and the box a rotation refits to: an eighth of each side left clear on every
 * side of the frame, then shaped to the ratio.
 *
 * @param frame - The frame's size.
 * @param ratio - Width over height of the locked ratio, or `null` for Free.
 * @returns The box.
 *
 * @example
 * ```ts
 * defaultBoxOf({ width: 1200, height: 800 }, null) // => { x: 150, y: 100, width: 900, height: 600 }
 * ```
 */
export function defaultBoxOf(frame: Size, ratio: number | null): Rect {
  const free = {
    x: frame.width / 8,
    y: frame.height / 8,
    width: (frame.width * 3) / 4,
    height: (frame.height * 3) / 4,
  }
  return fitToRatio(free, ratio, frame)
}

/**
 * Gives the scale at which the straightened picture still covers the whole frame: a picture turned by a few degrees
 * leaves empty corners, so it is drawn larger until they are gone.
 *
 * @param frame - The frame's size.
 * @param straighten - The extra turn in degrees.
 * @returns How many times the picture is drawn larger than the frame; 1 when it is not straightened.
 *
 * @example
 * ```ts
 * coverOf({ width: 100, height: 100 }, 45) // => 1.4142135623730951
 * ```
 */
export function coverOf(frame: Size, straighten: number): number {
  const angle = (Math.abs(straighten) * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return Math.max(
    (frame.width * cos + frame.height * sin) / frame.width,
    (frame.width * sin + frame.height * cos) / frame.height,
  )
}

/**
 * Gives the scale the picture is drawn at: the cover scale of its straightening times its zoom.
 *
 * @param view - The picture's place.
 * @returns The scale; 1 draws the picture the size of the frame.
 *
 * @example
 * ```ts
 * scaleOf({ turns: 0, straighten: 0, zoom: 200, pan: { x: 0, y: 0 } }) // => 2
 * ```
 */
export function scaleOf(view: View): number {
  return (coverOf(frameOf(view.turns), view.straighten) * view.zoom) / 100
}

/**
 * Rotates a point by an angle, clockwise on the screen.
 *
 * @param point - The point.
 * @param degrees - The angle.
 * @returns The point after the turn.
 *
 * @example
 * ```ts
 * rotated({ x: 1, y: 0 }, 90) // => { x: 6.123233995736766e-17, y: 1 }
 * ```
 */
function rotated(point: Point, degrees: number): Point {
  const angle = (degrees * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return {
    x: point.x * cos - point.y * sin,
    y: point.x * sin + point.y * cos,
  }
}

/**
 * Keeps the picture under the whole frame: it may be moved only as far as its edges stay out of the frame.
 *
 * @param pan - Where the picture's centre is asked to stand, relative to the frame's centre.
 * @param view - The picture's place; its own pan is ignored.
 * @returns The nearest place that leaves no part of the frame empty.
 *
 * @example
 * ```ts
 * clampPan({ x: 900, y: 0 }, { turns: 0, straighten: 0, zoom: 200, pan: { x: 0, y: 0 } }) // => { x: 600, y: 0 }
 * ```
 */
export function clampPan(pan: Point, view: View): Point {
  const frame = frameOf(view.turns)
  const scale = scaleOf(view)
  const angle = (Math.abs(view.straighten) * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  // How far the frame's corners reach along the picture's own axes, and how far the picture reaches past them
  const slackAcross = Math.max(
    0,
    (scale * frame.width) / 2 - (frame.width * cos + frame.height * sin) / 2,
  )
  const slackDown = Math.max(
    0,
    (scale * frame.height) / 2 - (frame.width * sin + frame.height * cos) / 2,
  )
  // The pan is worked out along the picture's own axes, then turned back
  const along = rotated(pan, -view.straighten)
  return rotated(
    {
      x: clamp(along.x, -slackAcross, slackAcross),
      y: clamp(along.y, -slackDown, slackDown),
    },
    view.straighten,
  )
}

/**
 * Changes the straightening or the zoom and keeps the point of the picture under the anchor where it is, as far as
 * the frame allows: the picture grows and shrinks about the crop box's middle.
 *
 * @param view - The picture's place before.
 * @param change - The new straightening, the new zoom, or both.
 * @param anchor - The point to keep, relative to the frame's centre.
 * @returns The picture's place after.
 *
 * @example
 * ```ts
 * retarget({ turns: 0, straighten: 0, zoom: 100, pan: { x: 0, y: 0 } }, { zoom: 200 }, { x: 300, y: 0 }).pan // => { x: -300, y: 0 }
 * ```
 */
export function retarget(
  view: View,
  change: Partial<Pick<View, 'straighten' | 'zoom'>>,
  anchor: Point,
): View {
  const next = { ...view, ...change }
  const grow = scaleOf(next) / scaleOf(view)
  return {
    ...next,
    pan: clampPan(
      {
        x: anchor.x - grow * (anchor.x - view.pan.x),
        y: anchor.y - grow * (anchor.y - view.pan.y),
      },
      next,
    ),
  }
}

/**
 * Gives the middle of a box relative to the frame's centre: the point the picture grows about.
 *
 * @param box - The crop box.
 * @param frame - The frame's size.
 * @returns The point, in frame units.
 *
 * @example
 * ```ts
 * centreOf({ x: 150, y: 100, width: 900, height: 600 }, { width: 1200, height: 800 }) // => { x: 0, y: 0 }
 * ```
 */
export function centreOf(box: Rect, frame: Size): Point {
  return {
    x: box.x + box.width / 2 - frame.width / 2,
    y: box.y + box.height / 2 - frame.height / 2,
  }
}

/**
 * Finds the pixels of the source that a box keeps: the box's corners are carried back through the pan, the zoom and
 * the turns, and the rectangle that holds them is the answer. A picture that is not straightened gives the box itself;
 * one that is gives the bounding box of the turned crop.
 *
 * @param box - The crop box in the frame.
 * @param view - The picture's place under it.
 * @returns The rectangle in whole source pixels, inside the source.
 *
 * @example
 * ```ts
 * sourceRectOf({ x: 150, y: 100, width: 900, height: 600 }, { turns: 0, straighten: 0, zoom: 100, pan: { x: 0, y: 0 } }) // => { x: 150, y: 100, width: 900, height: 600 }
 * ```
 */
export function sourceRectOf(box: Rect, view: View): Rect {
  const frame = frameOf(view.turns)
  const scale = scaleOf(view)
  const corners = [
    { x: box.x, y: box.y },
    { x: box.x + box.width, y: box.y },
    { x: box.x, y: box.y + box.height },
    { x: box.x + box.width, y: box.y + box.height },
  ].map((corner) => {
    const back = rotated(
      {
        x: corner.x - frame.width / 2 - view.pan.x,
        y: corner.y - frame.height / 2 - view.pan.y,
      },
      -(view.turns * 90 + view.straighten),
    )
    return {
      x: back.x / scale + SOURCE_SIZE.width / 2,
      y: back.y / scale + SOURCE_SIZE.height / 2,
    }
  })
  const xs = corners.map((corner) => corner.x)
  const ys = corners.map((corner) => corner.y)
  const left = clamp(Math.round(Math.min(...xs)), 0, SOURCE_SIZE.width)
  const right = clamp(Math.round(Math.max(...xs)), 0, SOURCE_SIZE.width)
  const top = clamp(Math.round(Math.min(...ys)), 0, SOURCE_SIZE.height)
  const bottom = clamp(Math.round(Math.max(...ys)), 0, SOURCE_SIZE.height)
  return { x: left, y: top, width: right - left, height: bottom - top }
}

/**
 * Writes the box's shape as a ratio. A locked ratio is named as chosen. A free box is named in its smallest whole
 * numbers when they are small ("3:2"), and as a decimal over one when they are not ("1.78:1").
 *
 * @param box - The crop box.
 * @param ratio - The id of the ratio the box is locked to.
 * @returns The ratio as words.
 *
 * @example
 * ```ts
 * ratioLabelOf({ x: 150, y: 100, width: 900, height: 600 }, 'free') // => '3:2'
 * ```
 */
export function ratioLabelOf(box: Rect, ratio: RatioId): string {
  // A locked ratio already has its name
  if (ratio !== 'free') {
    return ratio
  }
  const divisor = greatestCommonDivisor(box.width, box.height)
  const across = box.width / divisor
  const down = box.height / divisor
  // Whole numbers that stay small read as a ratio; the rest read as a decimal over one
  return across <= 32 && down <= 32
    ? `${String(across)}:${String(down)}`
    : `${(box.width / box.height).toFixed(2)}:1`
}

/**
 * Finds the greatest number that divides both numbers.
 *
 * @param first - A whole number of 1 or more.
 * @param second - A whole number of 1 or more.
 * @returns The greatest common divisor.
 *
 * @example
 * ```ts
 * greatestCommonDivisor(900, 600) // => 300
 * ```
 */
function greatestCommonDivisor(first: number, second: number): number {
  let larger = Math.max(first, second)
  let smaller = Math.min(first, second)
  // Euclid's steps: replace the pair by the smaller and the remainder until nothing is left over
  while (smaller > 0) {
    const remainder = larger % smaller
    larger = smaller
    smaller = remainder
  }
  return larger
}
