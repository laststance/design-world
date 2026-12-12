/**
 * The data and the rules of the meter specimen: a made-up drive that is some percent full, the two limits that cut its
 * range in three parts, and which part counts as good. It holds no React, so that a test reads it without a screen.
 */

/** Whether a low or a high value is good: a drive is better when it is emptier, a battery when it is fuller. */
export type MeterDirection = 'lower' | 'higher'

/** The three regions a meter's range is cut into, named as the HTML specification names them. */
export type MeterRegion = 'optimum' | 'suboptimal' | 'even-less-good'

/** The smallest value of the meter. */
export const METER_MIN = 0

/** The largest value of the meter. */
export const METER_MAX = 100

/** The upper limit of the low part of the range: a value at or under it is in the low part. */
export const METER_LOW = 40

/** The lower limit of the high part of the range: a value at or over it is in the high part. */
export const METER_HIGH = 80

/** The value the specimen starts on. */
export const STARTING_VALUE = 62

/** What the report says about a meter's value. */
interface MeterReport {
  /** The value, as `aria-valuenow` gives it. */
  readonly valueNow: number
  /** The words `aria-valuetext` gives for the value. */
  readonly valueText: string
  /** The region the value is in. */
  readonly region: MeterRegion
  /** The region's name as the page shows it. */
  readonly regionName: string
  /** One sentence that says what the region means for this value. */
  readonly regionSentence: string
}

/** The name the page shows for each region. */
const REGION_NAMES: Readonly<Record<MeterRegion, string>> = {
  optimum: 'Optimum',
  suboptimal: 'Sub-optimal',
  'even-less-good': 'Even less good',
}

/** What each region means, in one sentence. */
const SENTENCES: Readonly<Record<MeterRegion, string>> = {
  optimum: 'The value is in the good part of the range.',
  suboptimal: 'The value is in the middle part: not good, not yet bad.',
  'even-less-good': 'The value is in the bad part of the range.',
}

/**
 * Finds the region a value is in, given whether a low or a high value counts as good.
 *
 * The range is cut at {@link METER_LOW} and {@link METER_HIGH}: the low part, the middle and the high part. The part at the
 * good end is the optimum, the middle is sub-optimal, and the part at the other end is even less good.
 *
 * The specimen calls it each time the value or the direction changes.
 *
 * @param value - The meter's value.
 * @param direction - Whether a low or a high value counts as good.
 * @returns The region.
 *
 * @example
 * ```ts
 * regionOf(30, 'lower') // => 'optimum'
 * regionOf(62, 'lower') // => 'suboptimal'
 * regionOf(90, 'lower') // => 'even-less-good'
 * regionOf(90, 'higher') // => 'optimum'
 * ```
 */
export function regionOf(
  value: number,
  direction: MeterDirection,
): MeterRegion {
  // The middle of the range is never the good end or the bad end
  if (value > METER_LOW && value < METER_HIGH) {
    return 'suboptimal'
  }
  const isInLowPart = value <= METER_LOW
  // The low part is the optimum when a lower value is the better one, and the worst when it is not
  if (isInLowPart === (direction === 'lower')) {
    return 'optimum'
  }
  return 'even-less-good'
}

/**
 * Names the thing the meter measures, for its label.
 *
 * @param direction - Whether a low or a high value counts as good.
 * @returns `Drive used` for a meter where lower is better, `Battery charge` where higher is better.
 *
 * @example
 * ```ts
 * labelOf('lower') // => 'Drive used'
 * ```
 */
export function labelOf(direction: MeterDirection): string {
  // A drive is better when it is emptier; a battery is better when it is fuller
  return direction === 'lower' ? 'Drive used' : 'Battery charge'
}

/**
 * Says a value in words, for the meter's `aria-valuetext`.
 *
 * @param value - The meter's value.
 * @param direction - Whether a low or a high value counts as good.
 * @returns A phrase such as `62 percent of the drive is used`.
 *
 * @example
 * ```ts
 * valueTextOf(62, 'lower') // => '62 percent of the drive is used'
 * valueTextOf(62, 'higher') // => '62 percent charged'
 * ```
 */
export function valueTextOf(value: number, direction: MeterDirection): string {
  // The same number reads differently for a drive and for a battery
  return direction === 'lower'
    ? `${value} percent of the drive is used`
    : `${value} percent charged`
}

/**
 * Builds what the report under the meter says about a value.
 *
 * @param value - The meter's value.
 * @param direction - Whether a low or a high value counts as good.
 * @returns The value, its words, its region and a sentence about the region.
 *
 * @example
 * ```ts
 * reportOf(62, 'lower').regionName // => 'Sub-optimal'
 * ```
 */
export function reportOf(
  value: number,
  direction: MeterDirection,
): MeterReport {
  const region = regionOf(value, direction)
  return {
    valueNow: value,
    valueText: valueTextOf(value, direction),
    region,
    regionName: REGION_NAMES[region],
    regionSentence: SENTENCES[region],
  }
}

/**
 * Sets the value one step up or down, kept inside the range.
 *
 * The step buttons call it; the slider changes the value by itself.
 *
 * @param value - The meter's value now.
 * @param step - How far to move: a positive number goes up, a negative one goes down.
 * @returns The new value, never under {@link METER_MIN} or over {@link METER_MAX}.
 *
 * @example
 * ```ts
 * steppedValue(98, 5) // => 100
 * steppedValue(3, -5) // => 0
 * ```
 */
export function steppedValue(value: number, step: number): number {
  return Math.min(METER_MAX, Math.max(METER_MIN, value + step))
}

/** What moved the value: the slider the reader holds, or one of the buttons that jump it. */
export type ValueSource = 'slider' | 'button'

/**
 * Says whether the fill eases to a new value or stands on it at once.
 *
 * A value that follows a control the reader is holding must never lag behind it: a transition would restart at every
 * input event of a drag and leave the fill where it was until the pointer stopped. A jump of a button has no such
 * control to follow, so the fill may ease to it.
 *
 * The specimen asks it each time the value changes, and writes the answer on the fill.
 *
 * @param source - What moved the value.
 * @returns `true` for a button's jump, `false` while the slider drives the value.
 *
 * @example
 * ```ts
 * easesFill('button') // => true
 * easesFill('slider') // => false
 * ```
 */
export function easesFill(source: ValueSource): boolean {
  return source === 'button'
}
