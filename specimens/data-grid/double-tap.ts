/**
 * Tells a double tap of a finger from two taps that happen to be near each other. A touch screen has no double click for
 * a page to listen to (the browser keeps the double tap for zooming), so the grid reads the taps itself.
 */

/** The longest gap between two taps that make a double tap, in milliseconds. */
const DOUBLE_TAP_MS = 400

/** One tap of a finger: the cell it landed on and when its finger lifted. */
export interface Tap {
  /** What names the cell, such as `PT-0001/quantity`. */
  readonly cell: string
  /** The event's `timeStamp`, in milliseconds. */
  readonly time: number
}

/**
 * Tells whether a tap completes a double tap: it lands on the same cell as the tap before it, within the gap.
 *
 * The grid's pointer handler calls it at every lift of a finger.
 *
 * @param previous - The tap before, or `null` when there was none.
 * @param next - The tap that has just lifted.
 * @returns Whether the two are a double tap.
 *
 * @example
 * ```ts
 * isDoubleTap({ cell: 'PT-0001/quantity', time: 1000 }, { cell: 'PT-0001/quantity', time: 1250 }) // => true
 * isDoubleTap({ cell: 'PT-0001/quantity', time: 1000 }, { cell: 'PT-0002/quantity', time: 1250 }) // => false
 * ```
 */
export function isDoubleTap(previous: Tap | null, next: Tap): boolean {
  return (
    previous !== null &&
    previous.cell === next.cell &&
    next.time - previous.time <= DOUBLE_TAP_MS
  )
}
