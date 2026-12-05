import { MOVE_DURATION_MS } from './additive-model.ts'
import type { LaneMode, Point, Press } from './additive-model.ts'

/**
 * Writes a place as a CSS transform.
 *
 * @param point - The place, in pixels from the field's top-left corner.
 * @returns A `translate()` transform.
 *
 * @example
 * ```ts
 * translateOf({ x: 50, y: 0 }) // => 'translate(50px, 0px)'
 * ```
 */
function translateOf(point: Point): string {
  return `translate(${String(point.x)}px, ${String(point.y)}px)`
}

/**
 * Tells whether an element can run Web Animations.
 *
 * The specimen asks it before each press, so that a browser without `element.animate` gets the plain fallback: the box
 * goes to its end place at once.
 *
 * @param element - A box of the specimen.
 * @returns Whether it has `animate`.
 *
 * @example
 * ```ts
 * canAnimate(document.body) // => true in a browser with Web Animations
 * ```
 */
export function canAnimate(element: Element): boolean {
  return typeof element.animate === 'function'
}

/**
 * Tells whether the browser accepts `composite: 'add'` on a keyframe effect. A browser that lacks the option leaves it
 * unread, so the effect keeps `replace`; one that has it hands `add` back.
 *
 * The specimen asks it before each press, so that the Add lane has a plain fallback where the option is missing.
 *
 * @returns Whether a keyframe effect made with `composite: 'add'` reports `add`.
 *
 * @example
 * ```ts
 * hasCompositeAdd() // => true in a current browser
 * ```
 */
export function hasCompositeAdd(): boolean {
  // A browser without keyframe effects cannot have the option either
  if (typeof KeyframeEffect === 'undefined') {
    return false
  }
  return new KeyframeEffect(null, [], { composite: 'add' }).composite === 'add'
}

/**
 * Starts one press's move on a box, by the lane's mode. Its base style is the place the move ends at, so that the box
 * rests there when no animation is on it.
 *
 * - `replace`: from the place the previous move ended at to the place this one ends at, absolute, so it replaces whatever
 *   else is running on the box.
 * - `add`: only the distance, starting at minus the distance and ending at zero, with `composite: 'add'`, so it is added to
 *   the base style and to every other move that is running.
 * - `cut`: no animation; the box is at its end place.
 *
 * The specimen's hook calls it once for each press and each lane.
 *
 * @param box - The element that moves.
 * @param mode - The lane's mode.
 * @param press - The press.
 * @returns The animation that was started, `null` for a cut.
 *
 * @example
 * ```ts
 * const animation = startMove(boxElement, 'add', press)
 * ```
 */
export function startMove(
  box: HTMLElement,
  mode: LaneMode,
  press: Press,
): Animation | null {
  box.style.transform = translateOf(press.to)
  // A cut has nothing to run
  if (mode === 'cut') {
    return null
  }
  const options = { duration: MOVE_DURATION_MS, easing: 'linear' }
  // Replace runs the box from where it was to where it goes, and starts over on every press
  if (mode === 'replace') {
    return box.animate(
      [
        { transform: translateOf(press.from) },
        { transform: translateOf(press.to) },
      ],
      { ...options, composite: 'replace' },
    )
  }
  return box.animate(
    [
      {
        transform: translateOf({
          x: press.from.x - press.to.x,
          y: press.from.y - press.to.y,
        }),
      },
      { transform: translateOf({ x: 0, y: 0 }) },
    ],
    { ...options, composite: 'add' },
  )
}

/**
 * Puts a box back in the corner: it stops what runs on it and drops its base style.
 *
 * The specimen's hook calls it for each box when Reset is pressed.
 *
 * @param box - The element that moves.
 * @param running - The animations the specimen started on it, which are cancelled.
 *
 * @example
 * ```ts
 * clearBox(boxElement, [animation])
 * ```
 */
export function clearBox(
  box: HTMLElement,
  running: readonly Animation[],
): void {
  // An animation that is still on the box would draw it away from the corner
  for (const animation of running) {
    animation.cancel()
  }
  box.style.transform = ''
}
