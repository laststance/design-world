/**
 * The whiteboard's data and its rules: where the camera looks at the plane, where each object stands on it, what a
 * press or a key does, and what the board says out loud after each change. Pure TypeScript with no DOM, so that every
 * pan, zoom, hit test and move is tested without a browser; the specimen's components only draw what
 * {@link canvasReducer} has decided.
 *
 * Two kinds of place meet here. A point of the plane is in world units: an object's `x` and `y` are world units, and
 * they never change when the camera moves. A point of the screen is in pixels from the top left of the canvas's
 * viewport. The camera is the map between them: `screen = world * zoom + (camera.x, camera.y)`.
 */

/** A place, in world units or in pixels of the viewport: the function that takes it says which. */
export interface Point {
  readonly x: number
  readonly y: number
}

/** A width and a height, in the same units as the place they belong to. */
export interface Size {
  readonly width: number
  readonly height: number
}

/**
 * Where the viewport looks at the plane: the screen place of the plane's origin and how large the plane is drawn.
 * The plane has no edge, so no value of `x` or `y` is out of range.
 */
export interface Camera {
  /** Pixels from the viewport's left edge to the plane's origin. */
  readonly x: number
  /** Pixels from the viewport's top edge to the plane's origin. */
  readonly y: number
  /** How many pixels one world unit is: 1 is 100 percent. */
  readonly zoom: number
}

/** What an object is: a sticky note with text, or a shape. */
type ObjectKind = 'note' | 'rectangle' | 'ellipse'

/** One thing placed on the plane. */
export interface CanvasObject {
  /** The object's id, unique on the board: its kind and a serial number. */
  readonly id: string
  readonly kind: ObjectKind
  /** The left edge, in world units. */
  readonly x: number
  /** The top edge, in world units. */
  readonly y: number
  readonly width: number
  readonly height: number
  /** A note's text, or a shape's label. */
  readonly text: string
}

/** What a reader does with the camera or an object while a pointer is down: the board names it as a state. */
type Gesture =
  | { readonly kind: 'panning' }
  | { readonly kind: 'dragging'; readonly objectId: string }

/** How an object is drawn: at rest, selected, or being dragged by a pointer. */
export type ObjectStatus = 'rest' | 'selected' | 'dragging'

/** Everything the board's components draw from. */
export interface CanvasState {
  /** The objects, back to front: the last one is drawn on top and is hit first. */
  readonly objects: readonly CanvasObject[]
  readonly camera: Camera
  /** The selected object, or `null` while nothing is. */
  readonly selectedId: string | null
  /** The note whose text is being edited, or `null`. */
  readonly editingId: string | null
  /** What a pointer is doing now, or `null` while none is down on the canvas. */
  readonly gesture: Gesture | null
  /** How many objects of each kind were ever made, so that an id is never used twice. */
  readonly made: Readonly<Record<ObjectKind, number>>
  /** The sentence the live region says: what the last change did. */
  readonly message: string
}

/** What the board is doing, in the words the page names the state with. */
type CanvasPhase =
  'idle' | 'panning' | 'dragging' | 'editing' | 'selected' | 'zoomed' | 'empty'

/** The name the page gives each {@link CanvasPhase}. */
export const PHASE_NAMES: Readonly<Record<CanvasPhase, string>> = {
  idle: 'Idle',
  panning: 'Panning',
  dragging: 'Dragging',
  editing: 'Editing',
  selected: 'Selected',
  zoomed: 'Zoomed',
  empty: 'Empty canvas',
}

/** The smallest zoom: at 25 percent a note of the sample is about 40 px wide. */
const MIN_ZOOM = 0.25

/** The largest zoom: 400 percent. */
const MAX_ZOOM = 4

/** What one press of a zoom key or button multiplies the zoom by. */
const ZOOM_STEP = 1.25

/** How far an arrow key pans the view, in pixels; with Shift it pans {@link KEY_PAN_FAR_PX}. */
const KEY_PAN_PX = 48

/** How far an arrow key pans the view with Shift held, in pixels. */
const KEY_PAN_FAR_PX = 192

/** How far an arrow key moves an object, in world units; with Shift it moves {@link KEY_MOVE_FAR}. */
const KEY_MOVE = 8

/** How far an arrow key moves an object with Shift held, in world units. */
const KEY_MOVE_FAR = 48

/** How much a zoom by the wheel changes for each unit of the wheel's delta (a notch of 100 is about 20 percent). */
const WHEEL_ZOOM_RATE = 0.002

/** How far a pressed pointer must travel before the press becomes a drag or a pan, so that a click is neither. */
export const DRAG_START_DISTANCE_PX = 4

/** How much room a focused object keeps between its edge and the viewport's, in pixels. */
const REVEAL_MARGIN_PX = 24

/** How much room an object keeps at the viewport's edge before its focus ring is cut off, in pixels. */
const RING_ROOM_PX = 8

/** How much room the objects keep from the viewport's edge when the view shows them all, in pixels. */
const FIT_MARGIN_PX = 32

/** The longest text a note holds. */
const NOTE_TEXT_MAX = 80

/** The camera at the start and after Reset view: the origin at the viewport's corner, at 100 percent. */
export const INITIAL_CAMERA: Camera = { x: 0, y: 0, zoom: 1 }

/** How large each kind of object is made, in world units. */
const SIZES: Readonly<Record<ObjectKind, Size>> = {
  note: { width: 160, height: 120 },
  rectangle: { width: 140, height: 96 },
  ellipse: { width: 140, height: 96 },
}

/** The word a shape's label starts with. */
const SHAPE_LABELS: Readonly<Record<'rectangle' | 'ellipse', string>> = {
  rectangle: 'Rectangle',
  ellipse: 'Ellipse',
}

/** The text a new note starts with. */
const NEW_NOTE_TEXT = 'New note'

/** The words the live region says before anything has changed. */
const READY_MESSAGE =
  'Ready. Drag the empty canvas to pan. Hold Ctrl or Cmd and turn the wheel to zoom.'

/** Everything a reader does on the board, as the reducer takes it. */
export type CanvasAction =
  | {
      /** Adds a note or a shape at the middle of the view and selects it. */
      readonly type: 'add'
      readonly what: 'note' | 'shape'
      /** The viewport's size in pixels, which says where its middle is. */
      readonly viewport: Size
    }
  | {
      /** Selects an object, or nothing with `null`. */
      readonly type: 'select'
      readonly id: string | null
    }
  | { readonly type: 'toggle'; readonly id: string }
  | { readonly type: 'edit-start'; readonly id: string }
  | {
      readonly type: 'edit-text'
      readonly id: string
      readonly text: string
    }
  | { readonly type: 'edit-end' }
  | {
      /** Deletes the object with the id, or the selected one when none is given. */
      readonly type: 'delete'
      readonly id: string | null
    }
  | {
      /** Moves an object by a distance in world units; `announce` says the new place out loud. */
      readonly type: 'move'
      readonly id: string
      readonly dx: number
      readonly dy: number
      readonly announce: boolean
    }
  | { readonly type: 'gesture-start'; readonly gesture: Gesture }
  | { readonly type: 'gesture-end' }
  | {
      /** Moves the camera by pixels; `announce` says where the view is out loud. */
      readonly type: 'pan'
      readonly dx: number
      readonly dy: number
      readonly announce: boolean
    }
  | {
      /** Zooms by a factor and keeps the plane under `anchor` where it is; `announce` says the level out loud. */
      readonly type: 'zoom'
      readonly factor: number
      readonly anchor: Point
      readonly announce: boolean
    }
  | { readonly type: 'reset-view' }
  | { readonly type: 'fit'; readonly viewport: Size }
  | {
      /** Pans the least that brings an object fully into the viewport. */
      readonly type: 'reveal'
      readonly id: string
      readonly viewport: Size
    }

/**
 * Keeps a number within a range.
 *
 * @param value - The number.
 * @param least - The smallest it may be.
 * @param most - The largest it may be.
 * @returns The number, or the nearer end of the range.
 */
function clamp(value: number, least: number, most: number): number {
  return Math.min(Math.max(value, least), most)
}

/**
 * Rounds a zoom to a thousandth, so that a zoom made of many steps comes back to exactly 100 percent and carries no long tail of digits.
 *
 * @param zoom - The zoom.
 * @returns The zoom in thousandths.
 */
function roundZoom(zoom: number): number {
  return Math.round(zoom * 1000) / 1000
}

/**
 * Says a zoom as the whole number of percent the board shows.
 *
 * The zoom control, the live region and the tests read the level through it.
 *
 * @param zoom - The zoom, 1 being 100 percent.
 * @returns The percent, rounded.
 *
 * @example
 * ```ts
 * percentOf(1.25) // => 125
 * ```
 */
export function percentOf(zoom: number): number {
  return Math.round(zoom * 100)
}

/**
 * Finds the place of the plane that lies under a place of the viewport.
 *
 * Hit testing, adding an object at the middle of the view and the view's own address all go through it.
 *
 * @param camera - The camera.
 * @param point - A place in pixels from the viewport's top left.
 * @returns The place in world units.
 *
 * @example
 * ```ts
 * screenToWorld({ x: 100, y: 0, zoom: 2 }, { x: 300, y: 40 }) // => { x: 100, y: 20 }
 * ```
 */
export function screenToWorld(camera: Camera, point: Point): Point {
  return {
    x: (point.x - camera.x) / camera.zoom,
    y: (point.y - camera.y) / camera.zoom,
  }
}

/**
 * Zooms the camera to a level and keeps the place of the plane under `anchor` exactly where it is on the screen: a
 * zoom that recentres would throw away the reader's place.
 *
 * Every zoom (wheel, pinch, key, button) goes through it. The level is kept within {@link MIN_ZOOM} and
 * {@link MAX_ZOOM}.
 *
 * @param camera - The camera before.
 * @param zoom - The level to go to.
 * @param anchor - The place of the viewport that stays still, in pixels.
 * @returns The camera after; the camera before when the level is already as far as it goes.
 *
 * @example
 * ```ts
 * zoomAt({ x: 0, y: 0, zoom: 1 }, 2, { x: 100, y: 50 }) // => { x: -100, y: -50, zoom: 2 }
 * ```
 */
export function zoomAt(camera: Camera, zoom: number, anchor: Point): Camera {
  const next = roundZoom(clamp(zoom, MIN_ZOOM, MAX_ZOOM))
  // Already at the level asked for, or at the end of the range: nothing changes
  if (next === camera.zoom) {
    return camera
  }
  const ratio = next / camera.zoom
  return {
    x: anchor.x - (anchor.x - camera.x) * ratio,
    y: anchor.y - (anchor.y - camera.y) * ratio,
    zoom: next,
  }
}

/**
 * Moves the camera over the plane: the content follows the pointer, so a drag to the right shows what lies to the left.
 *
 * @param camera - The camera before.
 * @param dx - How far the content moves right on the screen, in pixels.
 * @param dy - How far the content moves down on the screen, in pixels.
 * @returns The camera after.
 *
 * @example
 * ```ts
 * panBy({ x: 0, y: 0, zoom: 1 }, -48, 0) // => { x: -48, y: 0, zoom: 1 }
 * ```
 */
export function panBy(camera: Camera, dx: number, dy: number): Camera {
  return { ...camera, x: camera.x + dx, y: camera.y + dy }
}

/**
 * Measures the smallest box that holds every object.
 *
 * @param objects - The objects.
 * @returns The box's edges in world units, or `null` when there are none.
 */
function boundsOf(
  objects: readonly CanvasObject[],
): { left: number; top: number; right: number; bottom: number } | null {
  // No object, no box
  if (objects.length === 0) {
    return null
  }
  return {
    left: Math.min(...objects.map((object) => object.x)),
    top: Math.min(...objects.map((object) => object.y)),
    right: Math.max(...objects.map((object) => object.x + object.width)),
    bottom: Math.max(...objects.map((object) => object.y + object.height)),
  }
}

/**
 * Frames every object: the one view that an infinite canvas can call its own, since the plane has no home. It never
 * zooms in past 100 percent, so that one note does not fill the screen.
 *
 * Show all calls it.
 *
 * @param objects - The objects to frame.
 * @param viewport - The viewport's size in pixels.
 * @returns The camera that shows them in the middle of the viewport, as large as fits; the initial camera when there
 * are no objects.
 *
 * @example
 * ```ts
 * fitCamera([{ id: 'a', kind: 'note', x: 0, y: 0, width: 100, height: 100, text: '' }], { width: 400, height: 300 })
 * // => { x: 150, y: 100, zoom: 1 }
 * ```
 */
export function fitCamera(
  objects: readonly CanvasObject[],
  viewport: Size,
): Camera {
  const bounds = boundsOf(objects)
  // Nothing to frame
  if (bounds === null) {
    return INITIAL_CAMERA
  }
  const width = bounds.right - bounds.left
  const height = bounds.bottom - bounds.top
  const fitsWide = (viewport.width - 2 * FIT_MARGIN_PX) / width
  const fitsHigh = (viewport.height - 2 * FIT_MARGIN_PX) / height
  // Rounded down, so that the objects never touch the margin the level was worked out for
  const zoom = clamp(
    Math.floor(Math.min(fitsWide, fitsHigh, 1) * 100 + 1e-9) / 100,
    MIN_ZOOM,
    MAX_ZOOM,
  )
  return {
    x: viewport.width / 2 - ((bounds.left + bounds.right) / 2) * zoom,
    y: viewport.height / 2 - ((bounds.top + bounds.bottom) / 2) * zoom,
    zoom,
  }
}

/**
 * Works out how far the content must slide along one axis to bring a span fully into the viewport.
 *
 * @param start - Where the span starts on the screen, in pixels.
 * @param end - Where the span ends.
 * @param room - The viewport's length along the axis.
 * @returns The slide in pixels; 0 when the span already lies inside the viewport with room for its focus ring.
 */
function slideInto(start: number, end: number, room: number): number {
  // Wholly in view, with room at each edge for the ring that a focused object draws: the view stays still
  if (start >= RING_ROOM_PX && end <= room - RING_ROOM_PX) {
    return 0
  }
  // A span larger than the room cannot lie inside it: its start is what the reader needs to see
  if (end - start > room - 2 * REVEAL_MARGIN_PX) {
    return REVEAL_MARGIN_PX - start
  }
  // Out past the near edge
  if (start < REVEAL_MARGIN_PX) {
    return REVEAL_MARGIN_PX - start
  }
  // Out past the far edge
  if (end > room - REVEAL_MARGIN_PX) {
    return room - REVEAL_MARGIN_PX - end
  }
  return 0
}

/**
 * Pans the camera the least that brings an object fully into the viewport: a focused object that lies far away is
 * brought into view with a margin, and one already wholly in view leaves the camera alone.
 *
 * A keyboard reader who Tabs to an object that is out of sight calls it; a pointer press does not, since the press is
 * where the object is.
 *
 * @param camera - The camera before.
 * @param object - The object to show.
 * @param viewport - The viewport's size in pixels.
 * @returns The camera after; the same camera when the object is already in view.
 *
 * @example
 * ```ts
 * revealCamera({ x: 0, y: 0, zoom: 1 }, { id: 'n', kind: 'note', x: 900, y: 100, width: 100, height: 100, text: '' }, { width: 400, height: 300 })
 * // => { x: -624, y: 0, zoom: 1 }
 * ```
 */
export function revealCamera(
  camera: Camera,
  object: CanvasObject,
  viewport: Size,
): Camera {
  const left = object.x * camera.zoom + camera.x
  const top = object.y * camera.zoom + camera.y
  const dx = slideInto(left, left + object.width * camera.zoom, viewport.width)
  const dy = slideInto(top, top + object.height * camera.zoom, viewport.height)
  // Already in view
  if (dx === 0 && dy === 0) {
    return camera
  }
  return panBy(camera, dx, dy)
}

/** The smallest touch target each way, in CSS px: objects stay at least this big to press at any zoom. */
const MIN_HIT_TARGET_PX = 44

/**
 * Tells whether a place of the plane is on an object. A rectangle and a note are their whole box; an ellipse is only
 * the ellipse in its box, so that a press at the box's corner is a press on the empty canvas. When the view is zoomed
 * out so far that an object shrinks below {@link MIN_HIT_TARGET_PX} on screen, a centred hit square of that screen size
 * still counts, matching the stretched `::after` target on the button.
 *
 * @param object - The object.
 * @param point - A place in world units.
 * @param zoom - The camera's zoom level; 1 (100 percent) when omitted.
 * @returns Whether the place is on the object.
 */
function isOn(object: CanvasObject, point: Point, zoom = 1): boolean {
  const isInBox =
    point.x >= object.x &&
    point.x <= object.x + object.width &&
    point.y >= object.y &&
    point.y <= object.y + object.height
  // Inside the object's drawn shape: rectangle/note uses its whole box, ellipse uses its curve
  if (isInBox) {
    // The box alone decides for a note and a rectangle
    if (object.kind !== 'ellipse') {
      return true
    }
    const radiusX = object.width / 2
    const radiusY = object.height / 2
    const offsetX = (point.x - (object.x + radiusX)) / radiusX
    const offsetY = (point.y - (object.y + radiusY)) / radiusY
    // Inside the drawn ellipse curve
    if (offsetX * offsetX + offsetY * offsetY <= 1) {
      return true
    }
  }
  const halfHit = MIN_HIT_TARGET_PX / (2 * zoom)
  const centerX = object.x + object.width / 2
  const centerY = object.y + object.height / 2
  return (
    Math.abs(point.x - centerX) <= halfHit &&
    Math.abs(point.y - centerY) <= halfHit
  )
}

/**
 * Finds the object a press at a place of the plane lands on: the front one where several overlap.
 *
 * The pointer handler calls it on every press, to tell a drag of an object from a pan of the canvas.
 *
 * @param objects - The objects, back to front.
 * @param point - The place in world units.
 * @param zoom - The camera's zoom level, used to keep hit targets at least 44 px wide on screen at low zoom; 1 when omitted.
 * @returns The object, or `null` where the canvas is empty.
 *
 * @example
 * ```ts
 * objectAt(state.objects, screenToWorld(state.camera, { x: 40, y: 40 }), state.camera.zoom)?.id // => 'note-1'
 * ```
 */
export function objectAt(
  objects: readonly CanvasObject[],
  point: Point,
  zoom = 1,
): CanvasObject | null {
  // The front object is the last one, so the search goes from the back of the list
  return objects.findLast((object) => isOn(object, point, zoom)) ?? null
}

/**
 * Names an object the way a screen reader says it and the live region repeats it.
 *
 * @param object - The object.
 * @returns "Sticky note: Ship the draft" for a note, "Shape: Ellipse 1" for a shape.
 *
 * @example
 * ```ts
 * nameOf({ id: 'note-1', kind: 'note', x: 0, y: 0, width: 160, height: 120, text: '' }) // => 'Empty sticky note'
 * ```
 */
export function nameOf(object: CanvasObject): string {
  // A shape's label is its name
  if (object.kind !== 'note') {
    return `Shape: ${object.text}`
  }
  return object.text === ''
    ? 'Empty sticky note'
    : `Sticky note: ${object.text}`
}

/** The sample board: two objects in view and a note far to the lower right, out of sight until the view moves. */
const SAMPLE_OBJECTS: readonly CanvasObject[] = [
  {
    id: 'note-1',
    kind: 'note',
    x: 20,
    y: 28,
    ...SIZES.note,
    text: 'Ship the draft',
  },
  {
    id: 'ellipse-1',
    kind: 'ellipse',
    x: 206,
    y: 60,
    ...SIZES.ellipse,
    text: 'Ellipse 1',
  },
  {
    id: 'note-2',
    kind: 'note',
    x: 1600,
    y: 900,
    ...SIZES.note,
    text: 'Far corner',
  },
]

/**
 * Makes the state the board starts in: the sample objects, the camera at its origin and nothing selected.
 *
 * @returns The starting state.
 *
 * @example
 * ```ts
 * initialCanvasState().objects.length // => 3
 * ```
 */
export function initialCanvasState(): CanvasState {
  return {
    objects: SAMPLE_OBJECTS,
    camera: INITIAL_CAMERA,
    selectedId: null,
    editingId: null,
    gesture: null,
    made: { note: 2, rectangle: 0, ellipse: 1 },
    message: READY_MESSAGE,
  }
}

/**
 * Tells which kind of object an Add press makes: a note, or the shape the board has made fewer of, so that Add shape
 * gives a rectangle and an ellipse in turn.
 *
 * @param state - The board.
 * @param what - What the reader asked to add.
 * @returns The kind.
 */
function kindToAdd(state: CanvasState, what: 'note' | 'shape'): ObjectKind {
  // A note is a note
  if (what === 'note') {
    return 'note'
  }
  return state.made.rectangle < state.made.ellipse ? 'rectangle' : 'ellipse'
}

/**
 * Gives the id the next object of an Add press will have, so that the page can put the focus on it once it is drawn.
 *
 * @param state - The board.
 * @param what - What the reader asked to add.
 * @returns The id, such as `note-3`.
 *
 * @example
 * ```ts
 * nextObjectId(initialCanvasState(), 'note') // => 'note-3'
 * ```
 */
export function nextObjectId(
  state: CanvasState,
  what: 'note' | 'shape',
): string {
  const kind = kindToAdd(state, what)
  return `${kind}-${String(state.made[kind] + 1)}`
}

/**
 * Says how many objects there are, for the live region.
 *
 * @param count - The count.
 * @returns "no objects", "1 object" or "3 objects".
 */
function countWords(count: number): string {
  // The three shapes of the phrase: none, one, many
  if (count === 0) {
    return 'no objects'
  }
  return count === 1 ? '1 object' : `${String(count)} objects`
}

/**
 * Rounds a world place for a sentence.
 *
 * @param point - The place.
 * @returns "x, y" in whole units.
 */
function placeWords(point: Point): string {
  return `${String(Math.round(point.x))}, ${String(Math.round(point.y))}`
}

/**
 * Says where the view is: the world place at its top left and the zoom.
 *
 * @param camera - The camera.
 * @returns The sentence.
 *
 * @example
 * ```ts
 * viewWords({ x: -48, y: 0, zoom: 1 }) // => 'View: top left at 48, 0, zoom 100%.'
 * ```
 */
export function viewWords(camera: Camera): string {
  return `View: top left at ${placeWords(screenToWorld(camera, { x: 0, y: 0 }))}, zoom ${String(percentOf(camera.zoom))}%.`
}

/**
 * Finds an object by id.
 *
 * @param state - The board.
 * @param id - The id, or `null`.
 * @returns The object, or `null` when none has the id.
 */
function find(state: CanvasState, id: string | null): CanvasObject | null {
  return state.objects.find((object) => object.id === id) ?? null
}

/**
 * Replaces an object of the list by a changed copy.
 *
 * @param state - The board.
 * @param changed - The object after the change.
 * @returns The list with the object in its place.
 */
function replaceObject(
  state: CanvasState,
  changed: CanvasObject,
): readonly CanvasObject[] {
  return state.objects.map((object) =>
    object.id === changed.id ? changed : object,
  )
}

/**
 * Adds a note or a shape at the middle of the view, a little off the one before so that two never lie exactly on each
 * other, and selects it.
 *
 * @param state - The board.
 * @param what - A note or a shape.
 * @param viewport - The viewport's size.
 * @returns The board after.
 */
function addObject(
  state: CanvasState,
  what: 'note' | 'shape',
  viewport: Size,
): CanvasState {
  const kind = kindToAdd(state, what)
  const serial = state.made[kind] + 1
  const size = SIZES[kind]
  const middle = screenToWorld(state.camera, {
    x: viewport.width / 2,
    y: viewport.height / 2,
  })
  const total = state.made.note + state.made.rectangle + state.made.ellipse
  const stagger = (total % 5) * 16
  const object: CanvasObject = {
    id: `${kind}-${String(serial)}`,
    kind,
    x: Math.round(middle.x - size.width / 2 + stagger),
    y: Math.round(middle.y - size.height / 2 + stagger),
    ...size,
    text:
      kind === 'note'
        ? NEW_NOTE_TEXT
        : `${SHAPE_LABELS[kind]} ${String(serial)}`,
  }
  return {
    ...state,
    objects: [...state.objects, object],
    made: { ...state.made, [kind]: serial },
    selectedId: object.id,
    editingId: null,
    message: `Added ${nameOf(object)} at ${placeWords(object)}.`,
  }
}

/**
 * Selects an object or clears the selection, and ends an edit that the selection leaves behind.
 *
 * @param state - The board.
 * @param id - The object to select, or `null`.
 * @returns The board after.
 */
function selectObject(state: CanvasState, id: string | null): CanvasState {
  const object = find(state, id)
  return {
    ...state,
    selectedId: object?.id ?? null,
    editingId: state.editingId === object?.id ? state.editingId : null,
    message:
      object === null ? 'Nothing selected.' : `Selected ${nameOf(object)}.`,
  }
}

/**
 * Starts editing a note's text, which selects it.
 *
 * @param state - The board.
 * @param id - The note's id.
 * @returns The board after; the same board when the object is not a note.
 */
function startEdit(state: CanvasState, id: string): CanvasState {
  const object = find(state, id)
  // Only a note has text to edit
  if (object?.kind !== 'note') {
    return state
  }
  return {
    ...state,
    selectedId: id,
    editingId: id,
    message: `Editing ${nameOf(object)}. Type, then press Escape to finish.`,
  }
}

/**
 * Changes a note's text as it is typed.
 *
 * @param state - The board.
 * @param id - The note's id.
 * @param text - The text now in the field.
 * @returns The board after; the same board when the object is not a note.
 */
function changeText(state: CanvasState, id: string, text: string): CanvasState {
  const object = find(state, id)
  // Only a note has text
  if (object?.kind !== 'note') {
    return state
  }
  return {
    ...state,
    objects: replaceObject(state, {
      ...object,
      text: text.slice(0, NOTE_TEXT_MAX),
    }),
  }
}

/**
 * Ends the edit of a note's text and says what the note holds now.
 *
 * @param state - The board.
 * @returns The board after; the same board when nothing was being edited.
 */
function endEdit(state: CanvasState): CanvasState {
  const object = find(state, state.editingId)
  // Nothing is being edited, as when the field loses focus after Escape has already ended the edit
  if (object === null) {
    return state.editingId === null ? state : { ...state, editingId: null }
  }
  return {
    ...state,
    editingId: null,
    message: `Finished editing. ${nameOf(object)}.`,
  }
}

/**
 * Deletes an object, the given one or else the selected one.
 *
 * @param state - The board.
 * @param id - The object's id, or `null` for the selected one.
 * @returns The board after; the same board when there is no such object.
 */
function deleteObject(state: CanvasState, id: string | null): CanvasState {
  const object = find(state, id ?? state.selectedId)
  // Nothing to delete
  if (object === null) {
    return state
  }
  const objects = state.objects.filter((other) => other.id !== object.id)
  return {
    ...state,
    objects,
    selectedId: null,
    editingId: null,
    gesture: null,
    message: `Deleted ${nameOf(object)}. ${objects.length === 0 ? 'The canvas is empty.' : `${countWords(objects.length)} left.`}`,
  }
}

/**
 * Moves an object over the plane, and selects it: a key press or a drag acts on one object.
 *
 * @param state - The board.
 * @param action - Which object, how far and whether to say it.
 * @returns The board after; the same board when there is no such object.
 */
function moveObject(
  state: CanvasState,
  action: Extract<CanvasAction, { type: 'move' }>,
): CanvasState {
  const object = find(state, action.id)
  // A gesture that outlived its object
  if (object === null) {
    return state
  }
  const moved = { ...object, x: object.x + action.dx, y: object.y + action.dy }
  return {
    ...state,
    objects: replaceObject(state, moved),
    selectedId: object.id,
    message: action.announce
      ? `Moved ${nameOf(moved)} to ${placeWords(moved)}.`
      : state.message,
  }
}

/**
 * Says what a finished pointer gesture did, and clears it.
 *
 * @param state - The board.
 * @returns The board after; the same board when no gesture was on.
 */
function endGesture(state: CanvasState): CanvasState {
  const { gesture } = state
  // No pointer was down
  if (gesture === null) {
    return state
  }
  const object =
    gesture.kind === 'dragging' ? find(state, gesture.objectId) : null
  return {
    ...state,
    gesture: null,
    message:
      object === null
        ? viewWords(state.camera)
        : `Moved ${nameOf(object)} to ${placeWords(object)}.`,
  }
}

/**
 * Begins a pointer gesture. Dragging an object selects it; panning keeps the selection.
 *
 * @param state - The board.
 * @param gesture - The gesture.
 * @returns The board after.
 */
function startGesture(state: CanvasState, gesture: Gesture): CanvasState {
  return {
    ...state,
    gesture,
    selectedId:
      gesture.kind === 'dragging' ? gesture.objectId : state.selectedId,
  }
}

/**
 * Brings the camera to a new place and, when asked, says where the view is.
 *
 * @param state - The board.
 * @param camera - The camera after.
 * @param announce - Whether to say the view out loud.
 * @returns The board after; the same board when the camera did not change.
 */
function withCamera(
  state: CanvasState,
  camera: Camera,
  announce: boolean,
): CanvasState {
  // A camera that did not change leaves the board as it is
  if (camera === state.camera) {
    return state
  }
  return {
    ...state,
    camera,
    message: announce ? viewWords(camera) : state.message,
  }
}

/**
 * Frames every object, and says so.
 *
 * @param state - The board.
 * @param viewport - The viewport's size.
 * @returns The board after.
 */
function showAll(state: CanvasState, viewport: Size): CanvasState {
  // Nothing to frame: the view stays, and the board says why
  if (state.objects.length === 0) {
    return { ...state, message: 'Nothing to show: the canvas is empty.' }
  }
  const camera = fitCamera(state.objects, viewport)
  return {
    ...state,
    camera,
    message: `Showing ${countWords(state.objects.length)} at ${String(percentOf(camera.zoom))}%. ${viewWords(camera)}`,
  }
}

/**
 * Zooms the view and keeps the place under the anchor still. A zoom already at the end of its range says so when it was
 * asked for by a key or a button.
 *
 * @param state - The board.
 * @param action - The factor, the anchor and whether to say it.
 * @returns The board after.
 */
function zoomView(
  state: CanvasState,
  action: Extract<CanvasAction, { type: 'zoom' }>,
): CanvasState {
  const camera = zoomAt(
    state.camera,
    state.camera.zoom * action.factor,
    action.anchor,
  )
  // The level did not change because it is at an end of the range: a key or a button says why
  if (camera === state.camera) {
    return action.announce
      ? {
          ...state,
          message: `Zoom stays at ${String(percentOf(camera.zoom))}%, the ${action.factor > 1 ? 'largest' : 'smallest'} level.`,
        }
      : state
  }
  return {
    ...state,
    camera,
    message: action.announce
      ? `Zoom ${String(percentOf(camera.zoom))}%.`
      : state.message,
  }
}

/**
 * Pans the view the least that brings an object fully into the viewport.
 *
 * @param state - The board.
 * @param id - The object's id.
 * @param viewport - The viewport's size.
 * @returns The board after; the same board when the object is in view or gone.
 */
function revealObject(
  state: CanvasState,
  id: string,
  viewport: Size,
): CanvasState {
  const object = find(state, id)
  // An object that is gone has nothing to show
  if (object === null) {
    return state
  }
  return withCamera(state, revealCamera(state.camera, object, viewport), false)
}

/**
 * The board's one rule of change: takes what the reader did and gives the board after it.
 *
 * `useReducer` calls it for every press, key, drag and wheel turn of the specimen.
 *
 * @param state - The board before.
 * @param action - What the reader did.
 * @returns The board after.
 *
 * @example
 * ```ts
 * canvasReducer(initialCanvasState(), { type: 'pan', dx: -48, dy: 0, announce: true }).camera.x // => -48
 * ```
 */
export function canvasReducer(
  state: CanvasState,
  action: CanvasAction,
): CanvasState {
  // One case for each kind of action
  switch (action.type) {
    case 'add':
      return addObject(state, action.what, action.viewport)
    case 'select':
      return selectObject(state, action.id)
    case 'toggle':
      return selectObject(
        state,
        state.selectedId === action.id ? null : action.id,
      )
    case 'edit-start':
      return startEdit(state, action.id)
    case 'edit-text':
      return changeText(state, action.id, action.text)
    case 'edit-end':
      return endEdit(state)
    case 'delete':
      return deleteObject(state, action.id)
    case 'move':
      return moveObject(state, action)
    case 'gesture-start':
      return startGesture(state, action.gesture)
    case 'gesture-end':
      return endGesture(state)
    case 'pan':
      return withCamera(
        state,
        panBy(state.camera, action.dx, action.dy),
        action.announce,
      )
    case 'zoom':
      return zoomView(state, action)
    case 'reset-view':
      return {
        ...state,
        camera: INITIAL_CAMERA,
        message: `View reset. ${viewWords(INITIAL_CAMERA)}`,
      }
    case 'fit':
      return showAll(state, action.viewport)
    case 'reveal':
      return revealObject(state, action.id, action.viewport)
  }
}

/**
 * Tells what the board is doing, in the order the page names it: a pointer gesture first, then an edit, a selection, an
 * empty canvas, a zoomed view and last the idle board.
 *
 * @param state - The board.
 * @returns The phase.
 *
 * @example
 * ```ts
 * phaseOf(initialCanvasState()) // => 'idle'
 * ```
 */
export function phaseOf(state: CanvasState): CanvasPhase {
  // A pointer gesture is what the reader is doing right now
  if (state.gesture !== null) {
    return state.gesture.kind
  }
  // Then the edit of a note's text
  if (state.editingId !== null) {
    return 'editing'
  }
  // Then a selected object
  if (state.selectedId !== null) {
    return 'selected'
  }
  // Then a canvas with nothing on it
  if (state.objects.length === 0) {
    return 'empty'
  }
  return state.camera.zoom === INITIAL_CAMERA.zoom ? 'idle' : 'zoomed'
}

/** The four arrow keys. */
type ArrowKey = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight'

/** Which way each arrow key goes: a step to the left is -1 on x, a step up is -1 on y. */
const DIRECTIONS: Readonly<Record<ArrowKey, Point>> = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
}

/**
 * Tells whether a key is one of the four arrow keys.
 *
 * @param key - A `KeyboardEvent.key`.
 * @returns Whether it is an arrow key.
 */
function isArrowKey(key: string): key is ArrowKey {
  return key in DIRECTIONS
}

/**
 * Makes the action of one step of zoom, in or out, about the middle of the view: what the plus and minus keys and the
 * zoom buttons ask for.
 *
 * @param direction - 1 zooms in, -1 zooms out.
 * @param viewport - The viewport's size, whose middle stays still.
 * @returns The zoom action, which says the level out loud.
 *
 * @example
 * ```ts
 * zoomStepAction(1, { width: 400, height: 300 }) // => { type: 'zoom', factor: 1.25, anchor: { x: 200, y: 150 }, announce: true }
 * ```
 */
export function zoomStepAction(
  direction: 1 | -1,
  viewport: Size,
): CanvasAction {
  return {
    type: 'zoom',
    factor: direction === 1 ? ZOOM_STEP : 1 / ZOOM_STEP,
    anchor: { x: viewport.width / 2, y: viewport.height / 2 },
    announce: true,
  }
}

/**
 * Tells how an object is drawn: being dragged by a pointer, selected, or at rest.
 *
 * @param state - The board.
 * @param id - The object's id.
 * @returns The object's status.
 *
 * @example
 * ```ts
 * statusOf(initialCanvasState(), 'note-1') // => 'rest'
 * ```
 */
export function statusOf(state: CanvasState, id: string): ObjectStatus {
  // A pointer that drags this object is what it is doing now
  if (state.gesture?.kind === 'dragging' && state.gesture.objectId === id) {
    return 'dragging'
  }
  return state.selectedId === id ? 'selected' : 'rest'
}

/**
 * Says what a key does while the canvas itself has the focus: the arrows pan the view, plus and minus zoom it and 0
 * resets it. A key the canvas does not take stays the page's.
 *
 * The canvas's key handler calls it for every key that reaches it, from the canvas or from an object that did not take
 * the key itself.
 *
 * @param key - A `KeyboardEvent.key`.
 * @param isShiftHeld - Whether Shift is down, which makes an arrow go four times as far.
 * @param viewport - The viewport's size, whose middle a key zoom keeps still.
 * @returns The action, or `null` for a key that is not the canvas's.
 *
 * @example
 * ```ts
 * canvasKeyAction('ArrowRight', false, { width: 400, height: 300 }) // => { type: 'pan', dx: -48, dy: 0, announce: true }
 * ```
 */
export function canvasKeyAction(
  key: string,
  isShiftHeld: boolean,
  viewport: Size,
): CanvasAction | null {
  // An arrow key slides the view that way: the content goes the other way
  if (isArrowKey(key)) {
    const step = isShiftHeld ? KEY_PAN_FAR_PX : KEY_PAN_PX
    const direction = DIRECTIONS[key]
    return {
      type: 'pan',
      // `|| 0` turns the -0 of a negated zero into 0
      dx: -direction.x * step || 0,
      dy: -direction.y * step || 0,
      announce: true,
    }
  }
  // Plus and minus zoom, 0 resets, and any other key is the page's
  switch (key) {
    case '+':
    case '=':
      return zoomStepAction(1, viewport)
    case '-':
    case '_':
      return zoomStepAction(-1, viewport)
    case '0':
      return { type: 'reset-view' }
    default:
      return null
  }
}

/**
 * Says what a key does while an object has the focus: the arrows move it, Space selects it or lets it go, Enter edits a
 * note and selects a shape, Delete and Backspace remove it. A key the object does not take goes on to the canvas.
 *
 * The object's key handler calls it.
 *
 * @param key - A `KeyboardEvent.key`.
 * @param isShiftHeld - Whether Shift is down, which makes an arrow go six times as far.
 * @param object - The focused object.
 * @returns The action, or `null` for a key that is not the object's.
 *
 * @example
 * ```ts
 * objectKeyAction('ArrowDown', false, note) // => { type: 'move', id: 'note-1', dx: 0, dy: 8, announce: true }
 * ```
 */
export function objectKeyAction(
  key: string,
  isShiftHeld: boolean,
  object: CanvasObject,
): CanvasAction | null {
  // An arrow key moves the object that way
  if (isArrowKey(key)) {
    const step = isShiftHeld ? KEY_MOVE_FAR : KEY_MOVE
    const direction = DIRECTIONS[key]
    return {
      type: 'move',
      id: object.id,
      dx: direction.x * step || 0,
      dy: direction.y * step || 0,
      announce: true,
    }
  }
  // Space toggles the selection, Enter acts on the object, Delete removes it, and any other key goes on to the canvas
  switch (key) {
    case ' ':
      return { type: 'toggle', id: object.id }
    case 'Enter':
      return object.kind === 'note'
        ? { type: 'edit-start', id: object.id }
        : { type: 'select', id: object.id }
    case 'Delete':
    case 'Backspace':
      return { type: 'delete', id: object.id }
    default:
      return null
  }
}

/**
 * Turns one turn of the wheel into the factor a zoom multiplies by. Scrolling up (a negative delta) zooms in, and a
 * delta counted in lines or pages is first turned into pixels.
 *
 * The canvas's wheel listener calls it when Ctrl or Cmd is down; a trackpad pinch arrives as the same wheel event with
 * Ctrl set.
 *
 * @param deltaY - The wheel event's `deltaY`.
 * @param deltaMode - The wheel event's `deltaMode`: 0 pixels, 1 lines, 2 pages.
 * @returns The factor: above 1 to zoom in, below 1 to zoom out.
 *
 * @example
 * ```ts
 * wheelZoomFactor(-100, 0) // => about 1.22
 * ```
 */
export function wheelZoomFactor(deltaY: number, deltaMode: number): number {
  const pixelsPerUnit = [1, 16, 400][deltaMode] ?? 1
  // Kept within a notch or two, so that a wild delta never throws the view across the plane
  return Math.exp(clamp(-deltaY * pixelsPerUnit, -300, 300) * WHEEL_ZOOM_RATE)
}
