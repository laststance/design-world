import { ROLL_MS, ROLL_STAGGER_MS, rollTransforms } from './odometer-model.ts'
import type { ColumnPlan } from './odometer-model.ts'

/** The attribute that carries a column's place on its element, which the roll and the end-to-end spec find it by. */
export const COLUMN_ATTRIBUTE = 'data-column'

/** The attribute that marks a column's strip of cells, the part that rolls. */
export const STRIP_ATTRIBUTE = 'data-strip'

/** The easing of a roll: fast at first and settling softly, like a wheel that is let go. */
const ROLL_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)'

/**
 * Starts the animations of one column: its strip rolls from the cell it shows to the cell it will show, and a column that
 * is new or leaving also opens or closes its width. The animations fill both ways, so that a column that waits for its
 * turn already stands at its start, and one that has ended stands at its end until the page draws the plan of the number
 * at rest.
 *
 * @param element - The column's element.
 * @param column - The column's plan.
 * @returns The animations started, none when the column's strip is not on the page.
 */
function startColumn(element: HTMLElement, column: ColumnPlan): Animation[] {
  const strip = element.querySelector<HTMLElement>(`[${STRIP_ATTRIBUTE}]`)
  // A column whose strip is not drawn has nothing to roll
  if (strip === null) {
    return []
  }
  const timing: KeyframeAnimationOptions = {
    duration: ROLL_MS,
    delay: column.place * ROLL_STAGGER_MS,
    easing: ROLL_EASING,
    fill: 'both',
  }
  const { from, to } = rollTransforms(column)
  const rolls = [
    strip.animate([{ transform: from }, { transform: to }], timing),
  ]
  // A column that comes or goes opens or closes its width as it rolls
  if (column.isNew || column.isLeaving) {
    const natural = `${String(element.getBoundingClientRect().width)}px`
    const widths = column.isNew ? ['0px', natural] : [natural, '0px']
    rolls.push(
      element.animate([{ width: widths[0] }, { width: widths[1] }], timing),
    )
  }
  return rolls
}

/**
 * Starts the roll of every column that moves, and gives back the animations so that the caller can wait for them and
 * cancel them.
 *
 * The roll hook calls it once the plan of a change is on the page, before the browser paints it.
 *
 * @param container - The element that holds the reels.
 * @param columns - The plan of the number, left to right.
 * @returns Every animation started.
 *
 * @example
 * ```ts
 * const animations = startRolls(reelsElement, planColumns(8, 9, true))
 * await Promise.allSettled(animations.map((animation) => animation.finished))
 * ```
 */
export function startRolls(
  container: ParentNode,
  columns: readonly ColumnPlan[],
): Animation[] {
  const animations: Animation[] = []
  // Each column that moves rolls on its own
  for (const column of columns) {
    const element = container.querySelector<HTMLElement>(
      `[${COLUMN_ATTRIBUTE}="${String(column.place)}"]`,
    )
    // A column that does not move, or is not on the page, starts nothing
    if (column.direction !== null && element !== null) {
      animations.push(...startColumn(element, column))
    }
  }
  return animations
}
