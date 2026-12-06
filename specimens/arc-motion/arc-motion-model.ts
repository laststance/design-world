/**
 * The numbers of the arc motion specimen, written once: the three timing curves, the dots that sample them, the lengths
 * of the moves, and the style text that plays them. The captions, the dots and the animations all read the same curves,
 * so what a caption says is what the cards run. It holds no React, so that a test reads it without a screen.
 */

import { durationOf } from '../replay/replay-model.ts'
import type { ReplayState } from '../replay/replay-model.ts'

/** A CSS `cubic-bezier()` curve: the x and y of its first control point, then of its second. */
type Curve = readonly [number, number, number, number]

/** One curve on both axes: the card runs down a ruled line. */
export const STRAIGHT_CURVE: Curve = [0.4, 0, 0.2, 1]

/** The sideways move of the arc: it leaves fast and slows into the goal, so it finishes early. */
export const ACROSS_CURVE: Curve = [0, 0, 0.2, 1]

/** The rise of the arc: it leaves slowly and speeds up, so it finishes late. */
export const RISE_CURVE: Curve = [0.4, 0, 1, 1]

/** How long each card takes at normal speed, in milliseconds. */
export const MOVE_MS = 1000

/** How far a card rises on the two stages that rise, in pixels. */
export const RISE_PX = 110

/** The dots stand after each eighth of a card's time, the first at the start and the last at the goal. */
const DOT_STEPS = 8

/**
 * The length a card travels sideways: the stage's width less the room the start and the goal take (10px each side, and
 * the card's own 44px). It is a style length, since only the browser knows the stage's width.
 */
export const ACROSS_LENGTH = 'calc(100cqw - 64px)'

/**
 * Writes a curve as CSS writes it, which is also how the page's captions write it.
 *
 * @param curve - The curve.
 * @returns The `cubic-bezier()` text, such as `cubic-bezier(0.4, 0, 0.2, 1)`.
 *
 * @example
 * ```ts
 * curveText([0, 0, 0.2, 1]) // => 'cubic-bezier(0, 0, 0.2, 1)'
 * ```
 */
export function curveText(curve: Curve): string {
  return `cubic-bezier(${curve.join(', ')})`
}

/**
 * Evaluates one coordinate of a cubic Bezier whose end points are 0 and 1.
 *
 * @param first - The coordinate of the first control point.
 * @param second - The coordinate of the second control point.
 * @param along - How far along the Bezier, from 0 to 1.
 * @returns The coordinate there.
 */
function coordinateAt(first: number, second: number, along: number): number {
  const rest = 1 - along
  return (
    3 * rest * rest * along * first +
    3 * rest * along * along * second +
    along ** 3
  )
}

/**
 * Gives how far along its path a card is once a share of its time has passed, on a curve: the browser's own rule for a
 * timing function. The curve's x is the time, so the Bezier's parameter is found for that x by halving, and the y there
 * is the progress.
 *
 * @param curve - The timing curve.
 * @param time - The share of the time that has passed, from 0 to 1.
 * @returns The share of the path travelled, from 0 to 1.
 *
 * @example
 * ```ts
 * progressAt([0, 0, 0.2, 1], 0.125) // => 0.359 (rounded), the first dot of the arc's sideways move
 * ```
 */
export function progressAt(curve: Curve, time: number): number {
  const [firstX, firstY, secondX, secondY] = curve
  let low = 0
  let high = 1
  // Halving 60 times pins the parameter far below a thousandth
  for (let step = 0; step < 60; step++) {
    const middle = (low + high) / 2
    // The curve's x never falls as the parameter grows, so the side the time is on says which half to keep
    if (coordinateAt(firstX, secondX, middle) < time) {
      low = middle
    } else {
      high = middle
    }
  }
  return coordinateAt(firstY, secondY, (low + high) / 2)
}

/**
 * Gives where the dots of a curve stand: the share of the path travelled after each eighth of the time, to three
 * decimals, from the start to the goal.
 *
 * @param curve - The timing curve.
 * @returns Nine shares, the first 0 and the last 1.
 *
 * @example
 * ```ts
 * dotsOf([0, 0, 0.2, 1]) // => [0, 0.359, 0.578, 0.73, 0.839, 0.915, 0.964, 0.991, 1]
 * ```
 */
export function dotsOf(curve: Curve): number[] {
  return Array.from(
    { length: DOT_STEPS + 1 },
    (_, step) => Math.round(progressAt(curve, step / DOT_STEPS) * 1000) / 1000,
  )
}

/**
 * Says what the last press did, for the status line a screen reader hears (the stages are pictures).
 *
 * @param state - Where the cards stand and how fast they play.
 * @param isMotionReduced - Whether the reader asked for less motion, so that the cards go to their goals at once.
 * @returns One sentence.
 *
 * @example
 * ```ts
 * statusOf({ phase: 'moved', run: 1, speed: 'slow' }, false) // => 'The cards move for 4000 ms each.'
 * ```
 */
export function statusOf(state: ReplayState, isMotionReduced: boolean): string {
  // At the start nothing has moved
  if (state.phase === 'rest') {
    return 'The cards are at their start.'
  }
  // Under reduced motion they are at the goals the moment they are asked to move
  if (isMotionReduced) {
    return 'The cards are at their goals.'
  }
  return `The cards move for ${durationOf(MOVE_MS, state.speed)} ms each.`
}

/**
 * Writes the style that moves the cards. A card stands at its goal while the page is in the `moved` phase, with or
 * without motion; the animation that gets it there stands under `no-preference` only, so that a reader who asked for
 * less motion sees the end at once. `--am-duration` on the page's root is the length of a move at the speed chosen.
 *
 * The specimen puts it in the page as a style element.
 *
 * @returns The style text.
 *
 * @example
 * ```ts
 * arcMotionCss().includes('animation: am-x var(--am-duration) cubic-bezier(0, 0, 0.2, 1) both') // => true
 * ```
 */
export function arcMotionCss(): string {
  const diagonal = `translate(${ACROSS_LENGTH}, -${RISE_PX}px)`
  return `
@keyframes am-diagonal {
  from { transform: translate(0, 0); }
  to { transform: ${diagonal}; }
}
@keyframes am-across {
  from { transform: translateX(0); }
  to { transform: translateX(${ACROSS_LENGTH}); }
}
@keyframes am-up {
  from { transform: translateY(0); }
  to { transform: translateY(-${RISE_PX}px); }
}
[data-am-phase='moved'] .am-straight { transform: ${diagonal}; }
[data-am-phase='moved'] .am-x { transform: translateX(${ACROSS_LENGTH}); }
[data-am-phase='moved'] .am-y { transform: translateY(-${RISE_PX}px); }
[data-am-phase='moved'] .am-flat { transform: translateX(${ACROSS_LENGTH}); }
@media (prefers-reduced-motion: no-preference) {
  [data-am-phase='moved'] .am-straight { animation: am-diagonal var(--am-duration) ${curveText(STRAIGHT_CURVE)} both; }
  [data-am-phase='moved'] .am-x { animation: am-across var(--am-duration) ${curveText(ACROSS_CURVE)} both; }
  [data-am-phase='moved'] .am-y { animation: am-up var(--am-duration) ${curveText(RISE_CURVE)} both; }
  [data-am-phase='moved'] .am-flat { animation: am-across var(--am-duration) ${curveText(STRAIGHT_CURVE)} both; }
}
`
}
