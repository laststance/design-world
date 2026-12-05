/** The most the card turns on either axis, in degrees. A larger angle blurs the text and reads as a trick. */
export const MAX_TILT_DEG = 12

/** How far one press of an arrow key or a button turns the card, in degrees. */
const KEY_STEP_DEG = 4

/** How far the viewer is from the card, in pixels: the `perspective` of the parent. A nearer eye gives a stronger lean. */
export const PERSPECTIVE_PX = 700

/** The card's turn, in degrees, about each axis. */
export interface Tilt {
  /** The turn about the horizontal axis: positive sends the top edge away from the viewer. */
  readonly rotateX: number
  /** The turn about the vertical axis: positive sends the right edge away from the viewer. */
  readonly rotateY: number
}

/** The card lying flat. */
export const FLAT: Tilt = { rotateX: 0, rotateY: 0 }

/**
 * Tells whether the card lies flat.
 *
 * @param tilt - The tilt.
 * @returns Whether both angles are zero.
 *
 * @example
 * ```ts
 * isFlat({ rotateX: 0, rotateY: 0 }) // => true
 * ```
 */
export function isFlat(tilt: Tilt): boolean {
  return tilt.rotateX === 0 && tilt.rotateY === 0
}

/** The way the reader turned the card last: not at all, by a pointer, by a finger or by a key. */
type TiltSource = 'none' | 'pointer' | 'touch' | 'keyboard'

/** The keys that turn the card, and the one that lays it flat. */
const TILT_KEYS = [
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Escape',
] as const

/** One of the keys that turn the card, or lay it flat. */
export type TiltKey = (typeof TILT_KEYS)[number]

/**
 * Tells whether the name of a key is one that turns the card.
 *
 * The card's key handler calls it with the `key` of a keyboard event, so that every other key keeps its own job.
 *
 * @param key - The `key` of a keyboard event.
 * @returns Whether it is one of {@link TILT_KEYS}.
 *
 * @example
 * ```ts
 * isTiltKey('ArrowLeft') // => true
 * isTiltKey('Tab') // => false
 * ```
 */
export function isTiltKey(key: string): key is TiltKey {
  return TILT_KEYS.some((tiltKey) => tiltKey === key)
}

/** The state the status panel names. */
type Phase = 'rest' | 'tilting' | 'max' | 'keyboard' | 'reduced'

/** The facts the specimen knows. */
export interface TiltState {
  /** How far the card is turned. */
  readonly tilt: Tilt
  /** How the card was turned last. */
  readonly source: TiltSource
  /** Whether a pointer is over the card or a finger is on it, so that the card follows it without delay. */
  readonly isTracking: boolean
  /** The sentence that says what the last press did. It changes at a press and a release, never at each move of the pointer. */
  readonly message: string
}

/** What happens to the card. */
export type TiltAction =
  | {
      readonly type: 'point'
      readonly x: number
      readonly y: number
      readonly width: number
      readonly height: number
      readonly source: 'pointer' | 'touch'
    }
  | { readonly type: 'release' }
  | { readonly type: 'key'; readonly key: TiltKey }
  | { readonly type: 'reset' }

/** The name each state goes by on the page. */
export const PHASE_NAMES: Readonly<Record<Phase, string>> = {
  rest: 'Rest',
  tilting: 'Tilting',
  max: 'Max tilt',
  keyboard: 'Keyboard tilt',
  reduced: 'Reduced motion',
}

/** The sentence a card that nobody has touched shows. */
const FIRST_MESSAGE =
  'Move the pointer over the card, drag it with a finger, or focus it and press the arrow keys.'

/**
 * Makes the specimen as it first appears: the card flat, nobody touching it.
 *
 * The specimen calls it once, as the reducer's starting state.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialTiltState().tilt // => { rotateX: 0, rotateY: 0 }
 * ```
 */
export function initialTiltState(): TiltState {
  return {
    tilt: FLAT,
    source: 'none',
    isTracking: false,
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
 * Rounds an angle to a tenth of a degree and drops the sign of zero, so that the readout never says `-0.0`.
 *
 * @param degrees - An angle.
 * @returns The angle in tenths.
 */
function tenths(degrees: number): number {
  return Math.round(degrees * 10) / 10 + 0
}

/**
 * Keeps a tilt inside the limit on both axes.
 *
 * @param tilt - A tilt.
 * @returns The tilt, with each angle between minus and plus {@link MAX_TILT_DEG}.
 *
 * @example
 * ```ts
 * limitTilt({ rotateX: 30, rotateY: -3.04 }) // => { rotateX: 12, rotateY: -3 }
 * ```
 */
export function limitTilt(tilt: Tilt): Tilt {
  return {
    rotateX: tenths(between(tilt.rotateX, -MAX_TILT_DEG, MAX_TILT_DEG)),
    rotateY: tenths(between(tilt.rotateY, -MAX_TILT_DEG, MAX_TILT_DEG)),
  }
}

/**
 * Turns the place of a pointer on the card into a tilt that faces the pointer: the edge nearest the pointer goes away from
 * the viewer, so the card's face turns toward it. The middle gives no tilt and a corner gives the most.
 *
 * The specimen's reducer calls it for each move of a pointer or a finger, with the box of the untilted stage (a tilted card's
 * own box moves with the tilt, and a pointer measured against it would shake the card).
 *
 * @param x - The pointer's distance from the left edge, in pixels.
 * @param y - The pointer's distance from the top edge, in pixels.
 * @param width - The stage's width.
 * @param height - The stage's height.
 * @returns The tilt, limited to {@link MAX_TILT_DEG}; flat for a stage with no size.
 *
 * @example
 * ```ts
 * tiltFromPoint(300, 100, 300, 200) // => { rotateX: 0, rotateY: 12 }
 * tiltFromPoint(150, 0, 300, 200) // => { rotateX: 12, rotateY: 0 }
 * ```
 */
export function tiltFromPoint(
  x: number,
  y: number,
  width: number,
  height: number,
): Tilt {
  // A stage with no size has no place to point at
  if (width <= 0 || height <= 0) {
    return FLAT
  }
  const across = between((x / width - 0.5) * 2, -1, 1)
  const down = between((y / height - 0.5) * 2, -1, 1)
  return limitTilt({
    rotateX: -down * MAX_TILT_DEG,
    rotateY: across * MAX_TILT_DEG,
  })
}

/**
 * Turns the card one step, as an arrow key or a button does: the card faces the way of the arrow, so Right sends the right
 * edge away. Escape lays the card flat.
 *
 * @param tilt - The tilt before.
 * @param key - The key.
 * @returns The tilt after, limited to {@link MAX_TILT_DEG}.
 *
 * @example
 * ```ts
 * stepTilt({ rotateX: 0, rotateY: 0 }, 'ArrowRight') // => { rotateX: 0, rotateY: 4 }
 * stepTilt({ rotateX: 12, rotateY: 8 }, 'Escape') // => { rotateX: 0, rotateY: 0 }
 * ```
 */
export function stepTilt(tilt: Tilt, key: TiltKey): Tilt {
  // Each arrow key turns the card its own way
  switch (key) {
    case 'ArrowRight':
      return limitTilt({ ...tilt, rotateY: tilt.rotateY + KEY_STEP_DEG })
    case 'ArrowLeft':
      return limitTilt({ ...tilt, rotateY: tilt.rotateY - KEY_STEP_DEG })
    case 'ArrowUp':
      return limitTilt({ ...tilt, rotateX: tilt.rotateX + KEY_STEP_DEG })
    case 'ArrowDown':
      return limitTilt({ ...tilt, rotateX: tilt.rotateX - KEY_STEP_DEG })
    case 'Escape':
      return FLAT
  }
}

/**
 * Tells whether a key would turn the card: it has not reached the limit that way.
 *
 * The buttons ask it to dash and dim a button that has nothing to do.
 *
 * @param tilt - The tilt now.
 * @param key - The key.
 * @returns Whether {@link stepTilt} would give another tilt.
 *
 * @example
 * ```ts
 * canStep({ rotateX: 0, rotateY: 12 }, 'ArrowRight') // => false
 * ```
 */
export function canStep(tilt: Tilt, key: TiltKey): boolean {
  const next = stepTilt(tilt, key)
  return next.rotateX !== tilt.rotateX || next.rotateY !== tilt.rotateY
}

/**
 * Tells whether the card is at the limit on either axis.
 *
 * @param tilt - The tilt.
 * @returns Whether an angle is at minus or plus {@link MAX_TILT_DEG}.
 *
 * @example
 * ```ts
 * isAtMax({ rotateX: 0, rotateY: -12 }) // => true
 * ```
 */
export function isAtMax(tilt: Tilt): boolean {
  return (
    Math.abs(tilt.rotateX) >= MAX_TILT_DEG ||
    Math.abs(tilt.rotateY) >= MAX_TILT_DEG
  )
}

/**
 * Writes a tilt as the CSS transform of the card. The perspective is on the parent, so the transform holds only the two
 * turns.
 *
 * @param tilt - The tilt.
 * @returns A `transform` value.
 *
 * @example
 * ```ts
 * cardTransform({ rotateX: 4, rotateY: -8 }) // => 'rotateX(4deg) rotateY(-8deg)'
 * ```
 */
export function cardTransform(tilt: Tilt): string {
  return `rotateX(${String(tilt.rotateX)}deg) rotateY(${String(tilt.rotateY)}deg)`
}

/**
 * Finds where the glare sits on the card: the point the card's face is turned toward, as a percentage of its width and of
 * its height. A flat card has its glare in the middle.
 *
 * @param tilt - The tilt.
 * @returns The glare's place, `x` and `y` from 0 to 100.
 *
 * @example
 * ```ts
 * glareOf({ rotateX: 12, rotateY: 12 }) // => { x: 100, y: 0 }
 * ```
 */
export function glareOf(tilt: Tilt): {
  readonly x: number
  readonly y: number
} {
  return {
    x: 50 + (tilt.rotateY / MAX_TILT_DEG) * 50,
    y: 50 - (tilt.rotateX / MAX_TILT_DEG) * 50,
  }
}

/**
 * Writes a signed angle for a readout, with its degree sign and one decimal.
 *
 * @param degrees - The angle.
 * @returns The angle as text, with a true minus sign.
 *
 * @example
 * ```ts
 * describeAngle(-8) // => '−8.0°'
 * describeAngle(4.25) // => '4.3°'
 * ```
 */
export function describeAngle(degrees: number): string {
  const text = Math.abs(degrees).toFixed(1)
  return `${degrees < 0 ? '−' : ''}${text}°`
}

/**
 * Names the state of the specimen for the status panel.
 *
 * @param state - The specimen's state.
 * @param isMotionReduced - Whether the reader's system asks for less motion.
 * @returns `reduced` whenever less motion is asked for; else `max` at the limit, `tilting` while a pointer or a finger is on
 * the card, `keyboard` for a card a key turned, and `rest` for a flat card.
 *
 * @example
 * ```ts
 * phaseOf(initialTiltState(), false) // => 'rest'
 * ```
 */
export function phaseOf(state: TiltState, isMotionReduced: boolean): Phase {
  // Less motion asked for: the card never tilts, whatever the reader does
  if (isMotionReduced) {
    return 'reduced'
  }
  // The limit outranks how the card got there
  if (isAtMax(state.tilt)) {
    return 'max'
  }
  // A pointer or finger on the card means it is tilting
  if (state.isTracking) {
    return 'tilting'
  }
  return state.source === 'keyboard' && !isFlat(state.tilt)
    ? 'keyboard'
    : 'rest'
}

/**
 * The rules of the specimen: a pointer or a finger over the card turns it toward the place, a release lays it flat, a key
 * turns it a step, and Reset lays it flat.
 *
 * The specimen runs it with `useReducer`.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * tiltReducer(initialTiltState(), { type: 'key', key: 'ArrowRight' }).tilt // => { rotateX: 0, rotateY: 4 }
 * ```
 */
export function tiltReducer(state: TiltState, action: TiltAction): TiltState {
  // Each action moves the tilt its own way
  switch (action.type) {
    case 'point':
      return {
        tilt: tiltFromPoint(action.x, action.y, action.width, action.height),
        source: action.source,
        isTracking: true,
        // The sentence is set when the pointer arrives, not at every move: a screen reader hears it once
        message: state.isTracking
          ? state.message
          : `${action.source === 'touch' ? 'Dragging a finger' : 'Pointing'} turns the card toward the ${action.source === 'touch' ? 'finger' : 'pointer'}, up to ${String(MAX_TILT_DEG)}°.`,
      }
    case 'release':
      // A card nobody was holding stays as it is: a key's tilt does not go when the pointer leaves
      if (!state.isTracking) {
        return state
      }
      return {
        tilt: FLAT,
        source: 'none',
        isTracking: false,
        message: 'Let go: the card went back to flat.',
      }
    case 'key': {
      const tilt = stepTilt(state.tilt, action.key)
      return {
        tilt,
        source: isFlat(tilt) ? 'none' : 'keyboard',
        isTracking: false,
        message:
          action.key === 'Escape'
            ? 'The card is flat.'
            : `Turned to rotateX ${describeAngle(tilt.rotateX)}, rotateY ${describeAngle(tilt.rotateY)}.`,
      }
    }
    case 'reset':
      return { ...initialTiltState(), message: 'The card is flat.' }
  }
}
