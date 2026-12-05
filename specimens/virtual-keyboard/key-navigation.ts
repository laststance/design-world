import type { Layout } from './keyboard-layouts.ts'

/** The place of one key in a layout: its row and its column in that row. */
export interface KeyPosition {
  /** The row's index, from the top. */
  readonly row: number
  /** The key's index in its row, from the left. */
  readonly column: number
}

/** A way the arrow keys, Home and End move between keys. */
export type KeyDirection = 'left' | 'right' | 'up' | 'down' | 'home' | 'end'

/** The share of a row's width that one key covers: where it starts and where it ends, from 0 to 1. */
interface KeySpan {
  readonly start: number
  readonly end: number
}

/**
 * Measures where each key of a row stands as a share of the row's width, from the keys' weights, so that a key in one row
 * can be matched to the key above or below it however the rows are cut.
 *
 * @param layout - The layout.
 * @param row - The row's index.
 * @returns One span for each key of the row; none for a row that is not there.
 */
function spansOf(layout: Layout, row: number): readonly KeySpan[] {
  const keys = layout[row] ?? []
  const total = keys.reduce((sum, key) => sum + key.weight, 0)
  let start = 0
  // Each key starts where the one before it ends
  return keys.map((key) => {
    const span = { start: start / total, end: (start + key.weight) / total }
    start += key.weight
    return span
  })
}

/**
 * Finds the first key that can be pressed, from the top left.
 *
 * It is the stop that the Tab key reaches when no key has been visited yet, and the place the focus falls back to when
 * the key it was on is gone or off.
 *
 * @param layout - The layout.
 * @returns The first key that is not disabled, or the first key when every one is off.
 *
 * @example
 * ```ts
 * firstEnabledPosition(layout) // => { row: 0, column: 0 }
 * ```
 */
export function firstEnabledPosition(layout: Layout): KeyPosition {
  // Rows from the top, keys from the left
  for (const [row, keys] of layout.entries()) {
    const column = keys.findIndex((key) => !key.isDisabled)
    // The first row that has a key that is on gives the place
    if (column >= 0) {
      return { row, column }
    }
  }
  return { row: 0, column: 0 }
}

/**
 * Gives the key that holds the one Tab stop of the keyboard: the key the reader was last on, or the first key that can
 * be pressed when that key is not in this layout any more (the layers have rows of different lengths) or is off.
 *
 * @param layout - The layout on show.
 * @param remembered - The place of the key the reader was last on.
 * @returns A place that holds a key that can be pressed.
 *
 * @example
 * ```ts
 * stopOf(layout, { row: 9, column: 9 }) // => { row: 0, column: 0 }
 * ```
 */
export function stopOf(layout: Layout, remembered: KeyPosition): KeyPosition {
  const key = layout[remembered.row]?.[remembered.column]
  // The remembered key still stands in this layout and can be pressed
  if (key !== undefined && !key.isDisabled) {
    return remembered
  }
  return firstEnabledPosition(layout)
}

/**
 * Finds the key in a row that stands nearest to a point of the row's width, among the keys that can be pressed.
 *
 * @param layout - The layout.
 * @param row - The row's index.
 * @param point - The place to match, as a share of the width from 0 to 1.
 * @returns The key's place, or `null` when no key of the row can be pressed.
 */
function nearestInRow(
  layout: Layout,
  row: number,
  point: number,
): KeyPosition | null {
  const spans = spansOf(layout, row)
  let best: KeyPosition | null = null
  let bestDistance = Number.POSITIVE_INFINITY
  // Each key of the row that is on, with its distance from the point
  for (const [column, span] of spans.entries()) {
    const key = layout[row]?.[column]
    // A key that is off cannot take the focus
    if (key === undefined || key.isDisabled) {
      continue
    }
    const distance =
      point >= span.start && point <= span.end
        ? 0
        : Math.min(Math.abs(point - span.start), Math.abs(point - span.end))
    // The nearest key wins
    if (distance < bestDistance) {
      bestDistance = distance
      best = { row, column }
    }
  }
  return best
}

/**
 * Finds the key a step along the row from a key, passing over keys that are off.
 *
 * @param layout - The layout.
 * @param from - The key the focus is on.
 * @param step - `-1` for the left, `1` for the right.
 * @returns The place of the next key that is on in that direction; `from` itself at the edge of the row.
 */
function stepAlongRow(
  layout: Layout,
  from: KeyPosition,
  step: -1 | 1,
): KeyPosition {
  const keys = layout[from.row] ?? []
  // Each key in the direction, until one that is on
  for (
    let column = from.column + step;
    column >= 0 && column < keys.length;
    column += step
  ) {
    // A key that is on takes the focus
    if (keys[column]?.isDisabled === false) {
      return { row: from.row, column }
    }
  }
  return from
}

/**
 * Finds the key that stands above or below a key: the one in the next row nearest the centre of this key.
 *
 * @param layout - The layout.
 * @param from - The key the focus is on.
 * @param step - `-1` for the row above, `1` for the row below.
 * @returns The place of that key; `from` itself when there is no row there or no key that is on in it.
 */
function stepAcrossRows(
  layout: Layout,
  from: KeyPosition,
  step: -1 | 1,
): KeyPosition {
  const target = from.row + step
  const span = spansOf(layout, from.row)[from.column]
  // No row there, or no key to start from: the focus stays
  if (span === undefined || target < 0 || target >= layout.length) {
    return from
  }
  return nearestInRow(layout, target, (span.start + span.end) / 2) ?? from
}

/**
 * Moves the focus between keys the way a keyboard of keys is moved: Left and Right along the row, Up and Down to the key
 * that stands above or below the centre of this one, Home and End to the ends of the row. A key that is off is passed
 * over, and an edge stops the move (no wrap).
 *
 * The keyboard calls it for each arrow key, Home and End pressed on a key.
 *
 * @param layout - The layout on show.
 * @param from - The key the focus is on.
 * @param direction - The way to move.
 * @returns The key to move the focus to; `from` itself when there is nowhere to go.
 *
 * @example
 * ```ts
 * moveFocus(layout, { row: 0, column: 0 }, 'right') // => { row: 0, column: 1 }
 * moveFocus(layout, { row: 0, column: 0 }, 'up') // => { row: 0, column: 0 }
 * ```
 */
export function moveFocus(
  layout: Layout,
  from: KeyPosition,
  direction: KeyDirection,
): KeyPosition {
  // Home and End go to the ends of the row, to the nearest key that is on
  if (direction === 'home' || direction === 'end') {
    return nearestInRow(layout, from.row, direction === 'home' ? 0 : 1) ?? from
  }
  // Left and Right step along the row
  if (direction === 'left' || direction === 'right') {
    return stepAlongRow(layout, from, direction === 'left' ? -1 : 1)
  }
  return stepAcrossRows(layout, from, direction === 'up' ? -1 : 1)
}
