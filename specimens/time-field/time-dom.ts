import type { SegmentName } from './time-model.ts'

/**
 * Puts focus on one segment of a field, which a key does when it moves on (a full segment, a separator, ArrowLeft and
 * ArrowRight).
 *
 * The field calls it with the element that holds its segments.
 *
 * @param field - The element that holds the segments; `null` before it is mounted.
 * @param segment - The segment to focus.
 *
 * @example
 * ```ts
 * focusSegment(fieldRef.current, 'minute')
 * ```
 */
export function focusSegment(
  field: HTMLElement | null,
  segment: SegmentName,
): void {
  field?.querySelector<HTMLElement>(`[data-segment="${segment}"]`)?.focus()
}
