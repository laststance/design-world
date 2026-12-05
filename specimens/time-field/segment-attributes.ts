import type { SegmentName, SpinValue } from './time-model.ts'

/** The attributes of a segment that depend on what the field is and where the segment stands. */
interface SegmentAttributes {
  /** `true` for a disabled field, else left out. */
  readonly 'aria-disabled': true | undefined
  /** `true` for a read-only field that is not disabled, else left out. */
  readonly 'aria-readonly': true | undefined
  /** Whether the element takes edits: only an editable field's segments do, so that a phone shows its number keyboard. */
  readonly contentEditable: boolean
  /** The attribute that marks an empty segment, which the stylesheet dims. */
  readonly 'data-empty': '' | undefined
  /** The attribute that marks where the reader's work starts, which the stage focuses. */
  readonly 'data-specimen-start': '' | undefined
  /** The keyboard a phone shows: numbers for the hour and the minute, letters for AM and PM. */
  readonly inputMode: 'numeric' | 'text'
  /** 0 for a segment that takes focus, left out for one that does not (a disabled field's). */
  readonly tabIndex: 0 | undefined
}

/** The attributes of the box of segments that follow from its mode and from whether its time can be used. */
interface FieldMarks {
  /** The attribute that marks a disabled field, which the stylesheet draws dashed and dim. */
  readonly 'data-disabled': '' | undefined
  /** The attribute that marks a time outside the range, which the stylesheet draws rose. */
  readonly 'data-invalid': '' | undefined
  /** The attribute that marks a read-only field that is not disabled, which the stylesheet draws quiet. */
  readonly 'data-readonly': '' | undefined
}

/**
 * Works out the marks of the box of segments from the modes of its field and from whether its time is outside the range.
 *
 * {@link TimeInput} spreads them on the box.
 *
 * @param facts - Whether the field is disabled, whether it is read-only and whether its time cannot be used.
 * @returns The marks.
 *
 * @example
 * ```ts
 * fieldMarksOf({ isDisabled: false, isReadOnly: true, hasProblem: false })['data-readonly'] // => ''
 * ```
 */
export function fieldMarksOf({
  isDisabled,
  isReadOnly,
  hasProblem,
}: {
  readonly isDisabled: boolean
  readonly isReadOnly: boolean
  readonly hasProblem: boolean
}): FieldMarks {
  return {
    'data-disabled': isDisabled ? '' : undefined,
    'data-invalid': hasProblem ? '' : undefined,
    'data-readonly': isReadOnly && !isDisabled ? '' : undefined,
  }
}

/** What {@link segmentAttributesOf} reads about a segment. */
interface SegmentFacts {
  /** Which part of the time it is. */
  readonly segment: SegmentName
  /** What the segment reports to assistive technology. */
  readonly spin: SpinValue
  /** Whether the field takes edits. */
  readonly isEditable: boolean
  /** Whether the field is disabled. */
  readonly isDisabled: boolean
  /** Whether the segment is where the reader's work starts. */
  readonly isStart: boolean
}

/**
 * Works out the attributes of a segment that follow from the mode of its field: focusable or not, editable or read-only,
 * empty, where the reader starts, and which keyboard a phone shows.
 *
 * {@link Segment} spreads them on its element.
 *
 * @param facts - The part, what it reports, the modes of the field and whether the reader starts here.
 * @returns The attributes.
 *
 * @example
 * ```ts
 * segmentAttributesOf({ segment: 'hour', spin, isEditable: false, isDisabled: true, isStart: false })['aria-disabled'] // => true
 * ```
 */
export function segmentAttributesOf({
  segment,
  spin,
  isEditable,
  isDisabled,
  isStart,
}: SegmentFacts): SegmentAttributes {
  return {
    'aria-disabled': isDisabled ? true : undefined,
    'aria-readonly': !isEditable && !isDisabled ? true : undefined,
    contentEditable: isEditable,
    'data-empty': spin.now === undefined ? '' : undefined,
    'data-specimen-start': isStart ? '' : undefined,
    inputMode: segment === 'period' ? 'text' : 'numeric',
    tabIndex: isDisabled ? undefined : 0,
  }
}
