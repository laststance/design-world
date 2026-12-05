/** The kinds of bottom sheet the specimens show: one that dims the page and one that leaves it usable. */
export type SheetKind = 'modal' | 'standard'

/** The heights a sheet rests at, from lowest to highest. */
export type Detent = 'peek' | 'half' | 'full'

/** The heights each kind of sheet rests at: a modal sheet has two, a standard sheet three. */
const DETENTS_OF_KIND: Readonly<Record<SheetKind, readonly Detent[]>> = {
  modal: ['half', 'full'],
  standard: ['peek', 'half', 'full'],
}

/** The name of each height, as the key and the status line say it. */
const DETENT_NAMES: Readonly<Record<Detent, string>> = {
  peek: 'peek height',
  half: 'half height',
  full: 'full height',
}

/** How tall the visible part of the sheet is at its peek and half heights, in `rem`. */
const PEEK_REM = 8
const HALF_REM = 24

/** The gap kept above the sheet at its full height, in `rem`, so that the page behind shows a strip. */
const TOP_MARGIN_REM = 1

/**
 * The snap point of each height, as Base UI's drawer takes it: a length in `rem` for the heights below full, and `1`
 * (the whole viewport) for full. A length counts from the bottom edge and includes the gap above the sheet.
 */
export const SNAP_POINT_OF_DETENT: Readonly<Record<Detent, number | string>> = {
  peek: `${String(PEEK_REM + TOP_MARGIN_REM)}rem`,
  half: `${String(HALF_REM + TOP_MARGIN_REM)}rem`,
  full: 1,
}

/** One made-up trail: what the page lists and the sheet shows. */
export interface Trail {
  /** The trail's id, unique in the list. */
  readonly id: string
  /** The trail's name. */
  readonly name: string
  /** One line about it, which the sheet shows under the name at every height. */
  readonly summary: string
  /** The rows of facts the sheet lists; the first two show at half height and the rest after the sheet is raised or scrolled. */
  readonly facts: readonly (readonly [string, string])[]
}

/** The first trail of the list, which a sheet shows until another is chosen. */
const CEDAR_LOOP: Trail = {
  id: 'cedar-loop',
  name: 'Cedar Loop',
  summary: '5.2 km, easy, about 1 h 40 min',
  facts: [
    ['Distance', '5.2 km round trip'],
    ['Climb', '120 m in total'],
    ['Surface', 'Packed earth and roots'],
    ['Best time', 'Early morning, in shade'],
    ['Dogs', 'Welcome on a lead'],
    ['Parking', '12 spaces at the east gate'],
  ],
}

/** The three made-up trails the specimens list. */
export const TRAILS: readonly Trail[] = [
  CEDAR_LOOP,
  {
    id: 'fox-ridge',
    name: 'Fox Ridge',
    summary: '8.9 km, hard, about 3 h 10 min',
    facts: [
      ['Distance', '8.9 km one way'],
      ['Climb', '640 m in total'],
      ['Surface', 'Loose stone above the tree line'],
      ['Best time', 'Clear days, before noon'],
      ['Dogs', 'Not on the ridge'],
      ['Parking', '30 spaces at the lower hut'],
    ],
  },
  {
    id: 'salt-marsh',
    name: 'Salt Marsh Walk',
    summary: '3.1 km, easy, about 55 min',
    facts: [
      ['Distance', '3.1 km round trip'],
      ['Climb', 'Flat'],
      ['Surface', 'Boardwalk'],
      ['Best time', 'Low tide, at dusk'],
      ['Dogs', 'Welcome on a lead'],
      ['Parking', '8 spaces by the pier'],
    ],
  },
]

/** How a sheet was closed. */
type CloseWay = 'swipe' | 'escape' | 'close-button' | 'scrim'

/** What the page remembers between presses. */
interface BottomSheetState {
  /** Whether the sheet is a modal one or a standard one. */
  readonly kind: SheetKind
  /** Whether the sheet is open. */
  readonly isOpen: boolean
  /** The id of the trail the sheet shows: the last one chosen, which stays while the sheet slides away. */
  readonly trailId: string
  /** The height the sheet rests at. */
  readonly detent: Detent
  /** What the status line says: the last thing that happened, in words. */
  readonly message: string
}

/** What a press, a drag or a key can change. */
type BottomSheetAction =
  | { readonly type: 'open'; readonly trailId: string }
  | { readonly type: 'select'; readonly trailId: string }
  | { readonly type: 'close'; readonly via: CloseWay }
  | { readonly type: 'snap'; readonly detent: Detent }
  | { readonly type: 'step'; readonly direction: 'up' | 'down' }

/** What the status line says before anything happened. */
const BOTTOM_SHEET_INITIAL_MESSAGE = 'Nothing has happened yet.'

/** What the status line says for each way of closing. */
const CLOSE_LINES: Readonly<Record<CloseWay, string>> = {
  swipe: 'Closed by dragging the sheet down.',
  escape: 'Closed with Escape.',
  'close-button': 'Closed with the Close button.',
  scrim: 'Closed by a press on the dimmed page.',
}

/**
 * Finds the trail with an id.
 *
 * @param trailId - The trail's id.
 * @returns The trail, or the first one for an id the list does not hold.
 *
 * @example
 * ```ts
 * trailById('fox-ridge').name // => 'Fox Ridge'
 * ```
 */
export function trailById(trailId: string): Trail {
  return TRAILS.find((trail) => trail.id === trailId) ?? CEDAR_LOOP
}

/**
 * Gives the id of the button that raises the sheet for a trail: the drawer's `triggerId` while it is open.
 *
 * @param trailId - The trail's id.
 * @returns The opener's id.
 *
 * @example
 * ```ts
 * trailTriggerIdOf('fox-ridge') // => 'trail-trigger-fox-ridge'
 * ```
 */
export function trailTriggerIdOf(trailId: string): string {
  return `trail-trigger-${trailId}`
}

/**
 * Finds which trail an opener raises the sheet for, from the id Base UI reports as the trigger of a change.
 *
 * @param triggerId - The id of the element that opened the drawer, when Base UI names one.
 * @returns The trail's id, or `null` when the id is no opener's.
 *
 * @example
 * ```ts
 * trailIdOfTrigger('trail-trigger-salt-marsh') // => 'salt-marsh'
 * trailIdOfTrigger('other') // => null
 * ```
 */
export function trailIdOfTrigger(triggerId: string | undefined): string | null {
  return (
    TRAILS.find((trail) => trailTriggerIdOf(trail.id) === triggerId)?.id ?? null
  )
}

/**
 * Names the way a sheet was closed from the reason Base UI gives for the change: a swipe, Escape, a press outside
 * (which, for a modal sheet, is a press on the dimmed page), or the Close button's own press.
 *
 * The specimens call it from `onOpenChange` whenever the sheet closes by itself.
 *
 * @param reason - The reason of Base UI's change event.
 * @returns How it was closed.
 *
 * @example
 * ```ts
 * closeWayOf('swipe') // => 'swipe'
 * closeWayOf('outside-press') // => 'scrim'
 * closeWayOf('close-press') // => 'close-button'
 * ```
 */
export function closeWayOf(reason: string): CloseWay {
  // Each reason Base UI gives maps to one way of closing
  switch (reason) {
    case 'swipe':
      return 'swipe'
    case 'escape-key':
      return 'escape'
    case 'outside-press':
      return 'scrim'
    default:
      return 'close-button'
  }
}

/**
 * Gives the snap points of a kind of sheet, lowest first, in the form Base UI's drawer takes.
 *
 * @param kind - The kind of sheet.
 * @returns One snap point for each height the kind rests at.
 *
 * @example
 * ```ts
 * snapPointsOf('modal') // => ['25rem', 1]
 * ```
 */
export function snapPointsOf(kind: SheetKind): (number | string)[] {
  return DETENTS_OF_KIND[kind].map((detent) => SNAP_POINT_OF_DETENT[detent])
}

/**
 * Finds the height a snap point of a kind of sheet stands for, when the drawer reports a change of snap point.
 *
 * @param kind - The kind of sheet.
 * @param snapPoint - The snap point the drawer reports; `null` when it has none.
 * @returns The height, or `null` for a snap point that no height of the kind has.
 *
 * @example
 * ```ts
 * detentOfSnapPoint('modal', 1) // => 'full'
 * detentOfSnapPoint('modal', '9rem') // => null
 * ```
 */
export function detentOfSnapPoint(
  kind: SheetKind,
  snapPoint: number | string | null,
): Detent | null {
  return (
    DETENTS_OF_KIND[kind].find(
      (detent) => SNAP_POINT_OF_DETENT[detent] === snapPoint,
    ) ?? null
  )
}

/**
 * Gives the words of the grab handle: what a press does from the height the sheet is at. A sheet below its highest
 * height says Expand; one at its highest says Collapse.
 *
 * The handle button draws them as its accessible name.
 *
 * @param kind - The kind of sheet.
 * @param detent - The height the sheet rests at.
 * @returns The handle's accessible name.
 *
 * @example
 * ```ts
 * handleLabelOf('modal', 'half') // => 'Expand sheet'
 * handleLabelOf('modal', 'full') // => 'Collapse sheet'
 * ```
 */
export function handleLabelOf(kind: SheetKind, detent: Detent): string {
  const heights = DETENTS_OF_KIND[kind]
  return detent === heights[heights.length - 1]
    ? 'Collapse sheet'
    : 'Expand sheet'
}

/**
 * Finds the height one step up or down from a height, staying at the highest or the lowest when there is no further.
 *
 * @param kind - The kind of sheet.
 * @param detent - The height the sheet rests at.
 * @param direction - `up` for a taller sheet, `down` for a shorter one.
 * @returns The height after the step.
 *
 * @example
 * ```ts
 * stepDetent('standard', 'peek', 'up') // => 'half'
 * stepDetent('standard', 'peek', 'down') // => 'peek'
 * ```
 */
export function stepDetent(
  kind: SheetKind,
  detent: Detent,
  direction: 'up' | 'down',
): Detent {
  const heights = DETENTS_OF_KIND[kind]
  const index = heights.indexOf(detent)
  const stepped = heights[index + (direction === 'up' ? 1 : -1)]
  return stepped ?? detent
}

/**
 * Gives the state a specimen starts in: the sheet open at its half height on the first trail, or closed.
 *
 * The specimens call it once, when they mount.
 *
 * @param kind - The kind of sheet.
 * @param isOpen - Whether the specimen starts with its sheet open.
 * @returns The starting state.
 *
 * @example
 * ```ts
 * initialBottomSheetState('modal', true).detent // => 'half'
 * ```
 */
export function initialBottomSheetState(
  kind: SheetKind,
  isOpen: boolean,
): BottomSheetState {
  return {
    kind,
    isOpen,
    trailId: CEDAR_LOOP.id,
    detent: 'half',
    message: BOTTOM_SHEET_INITIAL_MESSAGE,
  }
}

/**
 * Works out the state after a press, a drag or a key.
 *
 * The specimens call it for every action: raising the sheet for a trail (always at half height), choosing another trail
 * while it is open, closing it a way, snapping to a height, and the handle's step up or down.
 *
 * @param state - The state before the action.
 * @param action - What happened.
 * @returns The state after it.
 *
 * @example
 * ```ts
 * bottomSheetReducer(initialBottomSheetState('modal', true), { type: 'step', direction: 'up' }).detent // => 'full'
 * ```
 */
export function bottomSheetReducer(
  state: BottomSheetState,
  action: BottomSheetAction,
): BottomSheetState {
  // One branch for each kind of action
  switch (action.type) {
    case 'open':
      return {
        ...state,
        isOpen: true,
        trailId: action.trailId,
        detent: 'half',
        message: `Opened ${trailById(action.trailId).name} at ${DETENT_NAMES.half}.`,
      }
    case 'select':
      return {
        ...state,
        trailId: action.trailId,
        message: `Selected ${trailById(action.trailId).name}. The page behind stayed usable.`,
      }
    case 'close':
      // Closing a sheet that is not open does nothing
      if (!state.isOpen) {
        return state
      }
      return { ...state, isOpen: false, message: CLOSE_LINES[action.via] }
    case 'snap':
      // A closing sheet reports its lowest height on its way out: that is no resting place, so a closed sheet and a height of the other kind are ignored
      if (
        !state.isOpen ||
        !DETENTS_OF_KIND[state.kind].includes(action.detent) ||
        action.detent === state.detent
      ) {
        return state
      }
      return {
        ...state,
        detent: action.detent,
        message: `The sheet rests at ${DETENT_NAMES[action.detent]}.`,
      }
    case 'step': {
      const detent = stepDetent(state.kind, state.detent, action.direction)
      // A step past the highest or the lowest height changes nothing
      if (detent === state.detent) {
        return state
      }
      return {
        ...state,
        detent,
        message: `The sheet rests at ${DETENT_NAMES[detent]}.`,
      }
    }
  }
}
