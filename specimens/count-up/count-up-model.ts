/** How long the count takes from zero to the total: two seconds, enough to read the movement and short enough to wait for. */
export const DURATION_MS = 2000

/** One statistic of the specimen: a label and the total its number counts up to. */
export interface Statistic {
  /** The id, unique in the list; the tests find the card by it. */
  readonly id: string
  /** What the number counts, which names the figure for a screen reader. */
  readonly label: string
  /** The total the count ends on. */
  readonly end: number
  /** How many digits follow the decimal point, in the count and in the total. */
  readonly decimals: number
}

/**
 * The statistics the specimen counts, made up for this site: a whole number, a short one, a number with a decimal and
 * a number long enough to need grouping separators at 390 px.
 */
export const STATISTICS: readonly Statistic[] = [
  { id: 'seedlings', label: 'Seedlings planted', end: 1248, decimals: 0 },
  { id: 'volunteers', label: 'Volunteers', end: 38, decimals: 0 },
  { id: 'rating', label: 'Average rating', end: 4.8, decimals: 1 },
  { id: 'seeds', label: 'Seeds shared', end: 1284903, decimals: 0 },
]

/**
 * Keeps a number between 0 and 1, the two ends of a progress.
 *
 * @param value - Any number.
 * @returns The number, or the end of the range it lies beyond.
 */
function clampProgress(value: number): number {
  return Math.min(1, Math.max(0, value))
}

/**
 * Tells how far along the count is after some time: 0 at the start, 1 at the end and for ever after.
 *
 * The count's hook calls it on every frame with the time since the count began.
 *
 * @param elapsedMs - Milliseconds since the count began; a frame can report a moment just before it.
 * @param durationMs - How long the whole count takes.
 * @returns The share of the count that is done, from 0 to 1.
 *
 * @example
 * ```ts
 * progressAt(500, 2000) // => 0.25
 * progressAt(9000, 2000) // => 1
 * ```
 */
export function progressAt(
  elapsedMs: number,
  durationMs: number = DURATION_MS,
): number {
  return clampProgress(elapsedMs / durationMs)
}

/**
 * Eases a progress out: fast at first, slowing as it lands, the way a count that "settles" on its total reads.
 *
 * @param progress - The share of the count that is done, from 0 to 1.
 * @returns The share of the total that is shown, from 0 to 1.
 *
 * @example
 * ```ts
 * easeOutCubic(0.5) // => 0.875
 * easeOutCubic(1) // => 1
 * ```
 */
export function easeOutCubic(progress: number): number {
  return 1 - (1 - clampProgress(progress)) ** 3
}

/**
 * Gives the number to show at a progress: the eased share of the total.
 *
 * @param progress - The share of the count that is done, from 0 to 1.
 * @param end - The total.
 * @returns The number on the way to the total; exactly the total at progress 1.
 *
 * @example
 * ```ts
 * valueAt(0.5, 1248) // => 1092
 * valueAt(1, 1248) // => 1248
 * ```
 */
export function valueAt(progress: number, end: number): number {
  return end * easeOutCubic(progress)
}

/**
 * Writes a number the way the page shows it: grouped by thousands, with a fixed number of decimals, so that a count in
 * progress and the total both keep their shape.
 *
 * @param value - The number.
 * @param decimals - How many digits follow the decimal point.
 * @returns The text, such as `1,284,903` or `4.8`.
 *
 * @example
 * ```ts
 * formatCount(1284903, 0) // => '1,284,903'
 * formatCount(3.7, 1) // => '3.7'
 * ```
 */
export function formatCount(value: number, decimals: number): string {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}
