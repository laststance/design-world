/** How much of a circle the items are spread over. */
export type WheelArc = 'full' | 'half' | 'quarter'

/** One item of the wheel: a command with a text label, never an icon alone. */
interface WheelItem {
  /** The item's id, unique in the wheel. */
  readonly id: string
  /** The words the item shows and a screen reader says. */
  readonly label: string
}

/** The commands of the made-up drawing tool, in the order they stand round the circle. */
const WHEEL_ITEMS: readonly WheelItem[] = [
  { id: 'brush', label: 'Brush' },
  { id: 'erase', label: 'Erase' },
  { id: 'fill', label: 'Fill' },
  { id: 'text', label: 'Text' },
  { id: 'shape', label: 'Shape' },
  { id: 'pick', label: 'Pick' },
]

/** How many items each arc holds: a smaller arc has less room round it. */
const ITEM_COUNT: Readonly<Record<WheelArc, number>> = {
  full: 6,
  half: 4,
  quarter: 3,
}

/** How far each arc's items stand from the centre button, in pixels: wide enough that no two items touch. */
const RADIUS_PX: Readonly<Record<WheelArc, number>> = {
  full: 112,
  half: 120,
  quarter: 120,
}

/**
 * How long the items take to travel between the centre and their places, in milliseconds. It is the length of the
 * class `duration-200` on {@link ITEM_CLASS} (`wheel-class-names.ts`; a unit test holds the two together), and the time a
 * closed wheel stays drawn for its items to go back.
 */
export const WHEEL_MOVE_MS = 200

/** The angle of the first item and the angle between two neighbours, in degrees, with 0 at the right and -90 at the top. */
const ARC_ANGLES: Readonly<
  Record<WheelArc, { readonly start: number; readonly step: number }>
> = {
  // Six items a sixth of a circle apart, the first at the top
  full: { start: -90, step: 60 },
  // Four items on the upper half, from the left edge to the right edge
  half: { start: -180, step: 60 },
  // Three items on the upper right quarter, from the top to the right
  quarter: { start: -90, step: 45 },
}

/** Where an item stands, in pixels from the centre button's middle. */
interface WheelPosition {
  /** To the right of the centre: negative is to the left. */
  readonly x: number
  /** Below the centre: negative is above. */
  readonly y: number
}

/**
 * Lists the items an arc holds, in the order they stand round it.
 *
 * @param arc - The arc.
 * @returns The first items of the tool, as many as the arc has room for.
 *
 * @example
 * ```ts
 * itemsOf('quarter').map((item) => item.label) // => ['Brush', 'Erase', 'Fill']
 * ```
 */
export function itemsOf(arc: WheelArc): readonly WheelItem[] {
  return WHEEL_ITEMS.slice(0, ITEM_COUNT[arc])
}

/**
 * Works out where one item of an arc stands, from the centre button's middle.
 *
 * @param arc - The arc.
 * @param index - The item's place in the arc, from 0.
 * @returns The offset in pixels, rounded to one decimal.
 *
 * @example
 * ```ts
 * positionOf('full', 0) // => { x: 0, y: -112 }
 * positionOf('half', 3) // => { x: 120, y: 0 }
 * ```
 */
export function positionOf(arc: WheelArc, index: number): WheelPosition {
  const { start, step } = ARC_ANGLES[arc]
  const radians = ((start + step * index) * Math.PI) / 180
  const radius = RADIUS_PX[arc]
  // Rounding keeps a position the same in every browser, and turns -0 into 0
  const round = (value: number): number => Math.round(value * 10) / 10 + 0
  return {
    x: round(Math.cos(radians) * radius),
    y: round(Math.sin(radians) * radius),
  }
}

/** What the wheel remembers. */
export interface WheelState {
  /** Whether the items are out. */
  readonly isOpen: boolean
  /** How much of a circle the items are spread over. */
  readonly arc: WheelArc
  /** The item the keys are on: the one that takes focus. */
  readonly active: number
  /** The id of the item chosen last, or `null` before any. */
  readonly chosenId: string | null
}

/** What can happen to the wheel. */
export type WheelAction =
  | { readonly type: 'toggle' }
  | { readonly type: 'close' }
  | { readonly type: 'arc'; readonly arc: WheelArc }
  | { readonly type: 'move'; readonly by: number }
  | { readonly type: 'jump'; readonly to: 'first' | 'last' }
  | { readonly type: 'choose'; readonly id: string }

/**
 * Makes the wheel's first state: closed, on the full circle, with nothing chosen.
 *
 * @param isOpen - Whether the wheel starts open.
 * @returns The state.
 *
 * @example
 * ```ts
 * initialWheelState(false).arc // => 'full'
 * ```
 */
export function initialWheelState(isOpen: boolean): WheelState {
  return { isOpen, arc: 'full', active: 0, chosenId: null }
}

/**
 * The wheel's reducer. The keys go round the circle: past the last item they come back to the first.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * wheelReducer(initialWheelState(false), { type: 'toggle' }).isOpen // => true
 * ```
 */
export function wheelReducer(
  state: WheelState,
  action: WheelAction,
): WheelState {
  const count = ITEM_COUNT[state.arc]
  // Each kind of action changes the wheel in its own way
  switch (action.type) {
    case 'toggle':
      // Opening starts the keys on the first item
      return { ...state, isOpen: !state.isOpen, active: 0 }
    case 'close':
      return { ...state, isOpen: false }
    case 'arc':
      return { ...state, arc: action.arc, active: 0 }
    case 'move':
      return {
        ...state,
        active: (((state.active + action.by) % count) + count) % count,
      }
    case 'jump':
      return { ...state, active: action.to === 'first' ? 0 : count - 1 }
    case 'choose':
      return { ...state, isOpen: false, chosenId: action.id }
  }
}

/**
 * Turns a key pressed on an open wheel into what it asks for: the Arrow keys go round the circle (Right and Down
 * clockwise, Left and Up the other way), Home and End jump to the ends, and Escape closes.
 *
 * The wheel's key handler calls it for every key pressed inside the menu.
 *
 * @param key - The key's name, as the browser reports it.
 * @returns The action, or `null` for a key the wheel does not use.
 *
 * @example
 * ```ts
 * actionForKey('ArrowRight') // => { type: 'move', by: 1 }
 * actionForKey('a') // => null
 * ```
 */
export function actionForKey(key: string): WheelAction | null {
  // Each key the wheel uses maps to one action
  switch (key) {
    case 'ArrowRight':
    case 'ArrowDown':
      return { type: 'move', by: 1 }
    case 'ArrowLeft':
    case 'ArrowUp':
      return { type: 'move', by: -1 }
    case 'Home':
      return { type: 'jump', to: 'first' }
    case 'End':
      return { type: 'jump', to: 'last' }
    case 'Escape':
      return { type: 'close' }
    default:
      return null
  }
}
