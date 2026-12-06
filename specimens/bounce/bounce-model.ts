/**
 * The numbers of the bounce specimen, written once: how high the balls start, how high each rebound goes and how long
 * each ball takes. The keyframes, the marks and the captions all read them, so what a caption says is what the balls
 * do. It holds no React, so that a test reads it without a screen.
 */

import { durationOf } from '../replay/replay-model.ts'
import type { ReplayState } from '../replay/replay-model.ts'

/** How high each ball is held above the line it lands on, in pixels. The stage keeps room for it inside its frame. */
export const DROP_PX = 100

/** How much of the height each rebound keeps: a quarter, so that a fall of 100 pixels rebounds to 25 and then 6.25. */
const REBOUND_SHARE = 0.25

/** How high above the stage's bottom edge the line stands (the ball's bottom edge), and how tall a ball is, in pixels. */
const LINE_PX = 24
const BALL_PX = 36

/** How many times the bounce rebounds. */
const REBOUNDS = 2

/** How long the bounce ball takes at normal speed, in milliseconds. */
export const BOUNCE_MS = 600

/** How long the elastic ball takes at normal speed, in milliseconds. */
export const ELASTIC_MS = 700

/** How long the ease-out ball takes at normal speed, in milliseconds. */
export const EASE_MS = 300

/** How far the elastic ball sinks past the line on its first swing, in pixels. */
export const OVERSHOOT_PX = 14

/** The timing curve of the ease-out ball, which its caption names. */
export const EASE_CURVE = 'cubic-bezier(0, 0, 0.2, 1)'

/** A fall speeds up as it goes: the curve of a ball dropping. */
const FALL_CURVE = 'cubic-bezier(0.55, 0, 1, 0.45)'

/** A rise slows as it goes: the curve of a ball thrown up. */
const RISE_CURVE = 'cubic-bezier(0, 0.55, 0.45, 1)'

/** One point of the bounce: how far through its time the ball is, and how high above the line. */
interface BounceStop {
  /** The share of the whole time that has passed, in percent. */
  readonly percent: number
  /** The height above the line, in pixels. */
  readonly lift: number
}

/**
 * Works out the points of the bounce from the physics of a fall: a ball that falls from a height takes a time that
 * grows with the square root of it, so a rebound a quarter as high takes half as long each way. The ball starts held,
 * lands, rises to a quarter of the height, lands, rises to a quarter of that, and lands.
 *
 * @returns The points, from the start to the last landing, as shares of the whole time and heights.
 *
 * @example
 * ```ts
 * bounceStops() // => [{ percent: 0, lift: 100 }, { percent: 40, lift: 0 }, { percent: 60, lift: 25 }, ...]
 * ```
 */
export function bounceStops(): BounceStop[] {
  // The first fall takes one unit of time, and each way of the kth rebound takes the square root of its share of the height
  const stops: { time: number; lift: number }[] = [
    { time: 0, lift: DROP_PX },
    { time: 1, lift: 0 },
  ]
  let time = 1
  // Each rebound goes up for half the time the one before took and comes down in the same
  for (let rebound = 1; rebound <= REBOUNDS; rebound++) {
    const way = Math.sqrt(REBOUND_SHARE ** rebound)
    stops.push(
      { time: time + way, lift: DROP_PX * REBOUND_SHARE ** rebound },
      { time: time + 2 * way, lift: 0 },
    )
    time += 2 * way
  }
  return stops.map((stop) => ({
    percent: Math.round((stop.time / time) * 10000) / 100,
    lift: stop.lift,
  }))
}

/**
 * Gives the heights of the rebounds above the line: a quarter of the height, then a quarter of that.
 *
 * @returns The first rebound's height, then the second's, in pixels.
 *
 * @example
 * ```ts
 * reboundHeights() // => [25, 6.25]
 * ```
 */
export function reboundHeights(): number[] {
  return Array.from(
    { length: REBOUNDS },
    (_, index) => DROP_PX * REBOUND_SHARE ** (index + 1),
  )
}

/**
 * Gives where the dashed marks of the rebounds stand: each at the height its rebound lifts the ball's top to.
 *
 * @returns The distance of each mark from the stage's bottom edge, in pixels: the first rebound's, then the second's.
 *
 * @example
 * ```ts
 * reboundMarks() // => [85, 66.25]
 * ```
 */
export function reboundMarks(): number[] {
  return reboundHeights().map((height) => LINE_PX + BALL_PX + height)
}

/**
 * Says what the last press did, for the status line a screen reader hears (the stages are pictures).
 *
 * @param state - Where the balls stand and how fast they play.
 * @param isMotionReduced - Whether the reader asked for less motion, so that the balls are on the line at once.
 * @returns One sentence.
 *
 * @example
 * ```ts
 * statusOf({ phase: 'moved', run: 1, speed: 'normal' }, false) // => 'The balls fall: 600, 700 and 300 ms.'
 * ```
 */
export function statusOf(state: ReplayState, isMotionReduced: boolean): string {
  // Held up, nothing has fallen
  if (state.phase === 'rest') {
    return 'The balls are held up.'
  }
  // Under reduced motion they are on the line the moment they are asked to drop
  if (isMotionReduced) {
    return 'The balls are on the line.'
  }
  const lengths = [BOUNCE_MS, ELASTIC_MS, EASE_MS].map((ms) =>
    durationOf(ms, state.speed),
  )
  return `The balls fall: ${lengths[0]}, ${lengths[1]} and ${lengths[2]} ms.`
}

/**
 * Writes the keyframes of the bounce: each fall speeds up and each rise slows down, so that every rebound comes back
 * from above the line and never crosses it.
 *
 * @returns The `@keyframes` rule's text.
 */
function bounceKeyframes(): string {
  const stops = bounceStops()
  const lines = stops.map((stop, index) => {
    // A ball that is up falls next, and a ball on the line rises next; the last stop has no next
    const next = stops[index + 1]
    const curve =
      next === undefined
        ? ''
        : ` animation-timing-function: ${stop.lift > 0 ? FALL_CURVE : RISE_CURVE};`
    return `  ${stop.percent}% { transform: translateY(${-stop.lift}px);${curve} }`
  })
  return `@keyframes bn-bounce {\n${lines.join('\n')}\n}`
}

/**
 * Writes the style that drops the balls. A ball stands held up before the drop and on the line after it, with or
 * without motion; the animation that gets it there stands under `no-preference` only, so that a reader who asked for
 * less motion sees the end at once. `--bn-bounce`, `--bn-elastic` and `--bn-ease` on the page's root are the length of
 * each ball's fall at the speed chosen.
 *
 * The specimen puts it in the page as a style element.
 *
 * @returns The style text.
 *
 * @example
 * ```ts
 * bounceCss().includes('animation: bn-ease var(--bn-ease) cubic-bezier(0, 0, 0.2, 1) both') // => true
 * ```
 */
export function bounceCss(): string {
  return `
${bounceKeyframes()}
@keyframes bn-elastic {
  0% { transform: translateY(-${DROP_PX}px); animation-timing-function: ${FALL_CURVE}; }
  30% { transform: translateY(0); animation-timing-function: ease-out; }
  45% { transform: translateY(${OVERSHOOT_PX}px); animation-timing-function: ease-in-out; }
  62% { transform: translateY(-8px); animation-timing-function: ease-in-out; }
  80% { transform: translateY(4px); animation-timing-function: ease-in-out; }
  100% { transform: translateY(0); }
}
@keyframes bn-ease {
  from { transform: translateY(-${DROP_PX}px); }
  to { transform: translateY(0); }
}
.bn-ball { transform: translateY(-${DROP_PX}px); }
[data-bn-phase='moved'] .bn-ball { transform: none; }
@media (prefers-reduced-motion: no-preference) {
  [data-bn-phase='moved'] .bn-bounce { animation: bn-bounce var(--bn-bounce) linear both; }
  [data-bn-phase='moved'] .bn-elastic { animation: bn-elastic var(--bn-elastic) linear both; }
  [data-bn-phase='moved'] .bn-ease { animation: bn-ease var(--bn-ease) ${EASE_CURVE} both; }
}
`
}
