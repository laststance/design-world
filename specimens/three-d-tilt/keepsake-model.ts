import type { Tilt } from './tilt-model.ts'

/** How far the shadow slides for each degree the card turns, in pixels. */
const SHADOW_SHIFT_PX_PER_DEGREE = 1.6

/** How far below the card its shadow lies while the card is flat, in pixels. */
const SHADOW_REST_DROP_PX = 20

/** The place of the card's shadow, in pixels from where it lies while the card is flat. */
interface ShadowOffset {
  /** To the right of the flat place; negative is to the left. */
  readonly x: number
  /** Below the flat place; negative is above it. */
  readonly y: number
}

/**
 * Rounds a length to a tenth of a pixel and drops the sign of zero, so that a style never says `-0`.
 *
 * @param length - A length in pixels.
 * @returns The length in tenths.
 */
function roundToTenth(length: number): number {
  return Math.round(length * 10) / 10 + 0
}

/**
 * Works out where the shadow of a leaning card lies: it slides the other way from the lean. The edge that goes away from
 * the viewer is the one that drops toward the table, so the shadow under it shrinks back, and the shadow of the edge that
 * comes forward spreads out. A flat card has its shadow straight below it.
 *
 * The keepsake card's stage calls it each time the tilt changes, and puts the result on the shadow's transform.
 *
 * @param tilt - How far the card is turned.
 * @returns The shadow's place from the flat card's.
 *
 * @example
 * ```ts
 * shadowOffsetOf({ rotateX: 0, rotateY: 10 }) // => { x: -16, y: 20 }
 * shadowOffsetOf({ rotateX: 0, rotateY: 0 }) // => { x: 0, y: 20 }
 * ```
 */
export function shadowOffsetOf(tilt: Tilt): ShadowOffset {
  return {
    x: roundToTenth(-tilt.rotateY * SHADOW_SHIFT_PX_PER_DEGREE),
    y: roundToTenth(
      SHADOW_REST_DROP_PX + tilt.rotateX * SHADOW_SHIFT_PX_PER_DEGREE,
    ),
  }
}

/**
 * Writes the shadow's place as the CSS transform of its layer. Only a transform moves, so that the shadow costs no layout.
 *
 * @param tilt - How far the card is turned.
 * @returns A `transform` value.
 *
 * @example
 * ```ts
 * shadowTransform({ rotateX: 5, rotateY: -10 }) // => 'translate3d(16px, 28px, 0)'
 * ```
 */
export function shadowTransform(tilt: Tilt): string {
  const offset = shadowOffsetOf(tilt)
  return `translate3d(${String(offset.x)}px, ${String(offset.y)}px, 0)`
}

/** What the reply form says about the name the reader wrote. */
export interface ReplyStatus {
  /** Whether the reply can be sent. */
  readonly isValid: boolean
  /** The sentence the form's live region says. */
  readonly message: string
}

/**
 * Judges the reply form's name: a reply needs a name, and the form says which of the two it has.
 *
 * The reply form calls it when the reader presses "Send reply".
 *
 * @param name - What the reader wrote in the name field.
 * @returns Whether the reply can go, and the sentence to say.
 *
 * @example
 * ```ts
 * replyStatusOf('  Ines ') // => { isValid: true, message: 'Your reply is noted, Ines.' }
 * replyStatusOf('   ') // => { isValid: false, message: 'Add your name first.' }
 * ```
 */
export function replyStatusOf(name: string): ReplyStatus {
  const trimmedName = name.trim()
  // A reply with no name has nobody to thank
  if (trimmedName === '') {
    return { isValid: false, message: 'Add your name first.' }
  }
  return { isValid: true, message: `Your reply is noted, ${trimmedName}.` }
}
