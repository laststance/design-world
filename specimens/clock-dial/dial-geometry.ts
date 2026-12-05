/** A point on the screen, in CSS px. */
interface Point {
  readonly x: number
  readonly y: number
}

/** The degrees of a full turn. */
const FULL_TURN = 360

/** The degrees between two hours on the face: twelve hours make a turn. */
const DEGREES_PER_HOUR = 30

/** The degrees between two minutes on the face: sixty minutes make a turn. */
const DEGREES_PER_MINUTE = 6

/**
 * Finds the angle of a point round the centre of the face, clockwise from twelve o'clock.
 *
 * The dial calls it on every pointer press and move, with the centre of its own box.
 *
 * @param centre - The middle of the face.
 * @param point - Where the pointer is.
 * @returns The angle in degrees, from 0 up to but not including 360; 0 is straight up and 90 is to the right.
 *
 * @example
 * ```ts
 * angleOfPoint({ x: 100, y: 100 }, { x: 150, y: 100 }) // => 90
 * ```
 */
export function angleOfPoint(centre: Point, point: Point): number {
  const degrees =
    (Math.atan2(point.x - centre.x, centre.y - point.y) * 180) / Math.PI
  return (degrees + FULL_TURN) % FULL_TURN
}

/**
 * Finds the hour the hand points at: the nearest of the twelve numbers.
 *
 * @param angle - The hand's angle in degrees, as {@link angleOfPoint} gives it.
 * @returns The hour, from 1 to 12; straight up is 12.
 *
 * @example
 * ```ts
 * hourOfAngle(95) // => 3
 * ```
 */
export function hourOfAngle(angle: number): number {
  const hour = Math.round(angle / DEGREES_PER_HOUR) % 12
  return hour === 0 ? 12 : hour
}

/**
 * Finds the minute the hand points at: the nearest of the sixty marks.
 *
 * @param angle - The hand's angle in degrees, as {@link angleOfPoint} gives it.
 * @returns The minute, from 0 to 59; straight up is 0.
 *
 * @example
 * ```ts
 * minuteOfAngle(359) // => 0
 * ```
 */
export function minuteOfAngle(angle: number): number {
  return Math.round(angle / DEGREES_PER_MINUTE) % 60
}

/**
 * Gives the angle of an hour on the face.
 *
 * @param hour - The hour, from 1 to 12.
 * @returns The angle in degrees, from 0 up to but not including 360.
 *
 * @example
 * ```ts
 * angleOfHour(12) // => 0
 * ```
 */
export function angleOfHour(hour: number): number {
  return (hour % 12) * DEGREES_PER_HOUR
}

/**
 * Gives the angle of a minute on the face.
 *
 * @param minute - The minute, from 0 to 59.
 * @returns The angle in degrees, from 0 up to but not including 360.
 *
 * @example
 * ```ts
 * angleOfMinute(15) // => 90
 * ```
 */
export function angleOfMinute(minute: number): number {
  return minute * DEGREES_PER_MINUTE
}

/**
 * Chooses which turn of the face the hand goes to, so that it takes the short way round.
 *
 * The hand is drawn at an angle that is not wrapped into one turn (it may be 370 or -10), so that a style transition
 * between two angles runs the short way: from 11 to 1 it crosses 12 by 60 degrees, and does not go back round by 300.
 * The picker calls it each time the value changes.
 *
 * @param current - The angle the hand is drawn at now, in degrees, of any size.
 * @param target - The angle of the new value, from 0 up to but not including 360.
 * @returns The angle equal to `target` over a full turn that is nearest to `current`.
 *
 * @example
 * ```ts
 * nearestEquivalentAngle(330, 30) // => 390
 * ```
 */
export function nearestEquivalentAngle(
  current: number,
  target: number,
): number {
  return target + FULL_TURN * Math.round((current - target) / FULL_TURN)
}

/**
 * Gives the place of a number on the face, as a share of the face's width and height.
 *
 * @param angle - The number's angle in degrees.
 * @param radius - How far from the middle, as a share of the face's width (50 is the edge).
 * @returns The `left` and `top` of the number's middle, in percent.
 *
 * @example
 * ```ts
 * placeOnFace(90, 40) // => { left: 90, top: 50 }
 * ```
 */
export function placeOnFace(
  angle: number,
  radius: number,
): { readonly left: number; readonly top: number } {
  const radians = (angle * Math.PI) / 180
  return {
    left: Math.round((50 + radius * Math.sin(radians)) * 100) / 100,
    top: Math.round((50 - radius * Math.cos(radians)) * 100) / 100,
  }
}
