import { useRef } from 'react'
import type { Dispatch, ReactElement, SetStateAction } from 'react'

import {
  COLON_CLASS,
  ERROR_CLASS,
  FIELD_CLASS,
  HINT_CLASS,
  LABEL_CLASS,
} from './class-names.ts'
import { fieldMarksOf } from './segment-attributes.ts'
import { Segment } from './Segment.tsx'
import { focusSegment } from './time-dom.ts'
import { rangeProblemOf, segmentsOf } from './time-model.ts'
import type { SegmentName, TimeRange, TimeState } from './time-model.ts'

/** What {@link TimeInput} draws. */
interface TimeInputProps {
  /** The field's id, unique on the page: the ids of its label, its hint and its error come from it. */
  readonly id: string
  /** The field's visible label. */
  readonly label: string
  /** The sentence under the field that says what it is for, or `undefined` for none. */
  readonly hint?: string
  /** What the field holds. */
  readonly state: TimeState
  /** Updates the field: takes the new state or a function of the latest one. */
  readonly onChange: Dispatch<SetStateAction<TimeState>>
  /** The earliest and the latest time the field allows, or `undefined` for any time. */
  readonly range?: TimeRange
  /** Whether the field is disabled: nothing can be edited and no segment takes focus. */
  readonly isDisabled?: boolean
  /** Whether the field is read-only: its segments take focus but not edits. */
  readonly isReadOnly?: boolean
  /** Whether the field's hour is where the reader's work starts (`data-specimen-start`); not by default. */
  readonly isStart?: boolean
}

/** What {@link FieldNotes} draws. */
interface FieldNotesProps {
  /** The field's id, from which the ids of the two sentences come. */
  readonly id: string
  /** The sentence that says what the field is for, or `undefined` for none. */
  readonly hint: string | undefined
  /** The sentence that says why the time cannot be used, or `null` while it can. */
  readonly problem: string | null
  /** Whether the field validates a range, so its error line keeps room from arrival. */
  readonly hasRange: boolean
}

/**
 * The sentences under a field: what it is for, and, while the time is outside the range, why it cannot be used. The
 * segments point to both.
 *
 * {@link TimeInput} draws it under the box of segments.
 *
 * @param props - The field's id, its hint, its problem and whether it validates a range.
 * @returns The sentences that there are.
 */
function FieldNotes({
  id,
  hint,
  problem,
  hasRange,
}: FieldNotesProps): ReactElement {
  return (
    <>
      {hint === undefined ? null : (
        <p className={HINT_CLASS} id={`${id}-hint`}>
          {hint}
        </p>
      )}
      {hasRange ? (
        <div className="grid">
          <span
            aria-hidden="true"
            className={`${ERROR_CLASS} invisible col-start-1 row-start-1 before:content-[attr(data-sentence)]`}
            data-sentence="Choose a time from 9:00 AM to 5:30 PM."
          />
          {problem === null ? null : (
            <p
              className={`${ERROR_CLASS} col-start-1 row-start-1`}
              data-time-error=""
              id={`${id}-error`}
            >
              {problem}
            </p>
          )}
        </div>
      ) : problem === null ? null : (
        <p className={ERROR_CLASS} data-time-error="" id={`${id}-error`}>
          {problem}
        </p>
      )}
    </>
  )
}

/**
 * Lists the ids of the sentences a segment points to: the error first, then the hint.
 *
 * {@link TimeInput} gives it to every segment as `aria-describedby`.
 *
 * @param id - The field's id.
 * @param hint - The hint, or `undefined` for none.
 * @param problem - The error, or `null` for none.
 * @returns The ids, separated by spaces, or `undefined` when there is no sentence.
 */
function describedByOf(
  id: string,
  hint: string | undefined,
  problem: string | null,
): string | undefined {
  const ids = [
    ...(problem === null ? [] : [`${id}-error`]),
    ...(hint === undefined ? [] : [`${id}-hint`]),
  ]
  return ids.length === 0 ? undefined : ids.join(' ')
}

/**
 * A time field: a label, a box of segments (hour, minute and, on a 12-hour clock, AM or PM) and the sentences under it. The
 * segments take digits, step with the arrows, move with ArrowLeft, ArrowRight and Tab, and empty with Backspace. A time
 * outside the allowed range marks every segment invalid and says the range in a sentence that each segment points to,
 * together with the hint. The group is named by its label.
 *
 * The specimen draws one for each state it shows live: the editable field, the read-only one and the disabled one.
 *
 * @param props - The id, the label, the hint, the state, the change handler, the range and the modes.
 * @returns The field.
 *
 * @example
 * ```tsx
 * <TimeInput id="visit" label="Visit time" onChange={setTime} state={time} />
 * ```
 */
export function TimeInput({
  id,
  label,
  hint,
  state,
  onChange,
  range,
  isDisabled = false,
  isReadOnly = false,
  isStart = false,
}: TimeInputProps): ReactElement {
  const fieldRef = useRef<HTMLDivElement>(null)
  const problem = range === undefined ? null : rangeProblemOf(state, range)
  const describedBy = describedByOf(id, hint, problem)
  return (
    <div aria-labelledby={`${id}-label`} data-time-field={id} role="group">
      <span className={LABEL_CLASS} id={`${id}-label`}>
        {label}
      </span>
      <div
        className={FIELD_CLASS}
        {...fieldMarksOf({
          isDisabled,
          isReadOnly,
          hasProblem: problem !== null,
        })}
        ref={fieldRef}
      >
        {segmentsOf(state.cycle).map((segment) => (
          <SegmentWithSeparator
            describedBy={describedBy}
            isDisabled={isDisabled}
            isEditable={!isDisabled && !isReadOnly}
            isInvalid={problem !== null}
            isStart={isStart && segment === 'hour'}
            key={segment}
            label={label}
            onChange={onChange}
            onMoveFocus={(target) => {
              focusSegment(fieldRef.current, target)
            }}
            segment={segment}
            state={state}
          />
        ))}
      </div>
      <FieldNotes
        hasRange={range !== undefined}
        hint={hint}
        id={id}
        problem={problem}
      />
    </div>
  )
}

/** What {@link SegmentWithSeparator} draws: a segment's props. */
type SegmentWithSeparatorProps = Parameters<typeof Segment>[0]

/**
 * A segment and, after the hour, the colon that stands between the hour and the minute. The colon is a decoration, hidden
 * from assistive technology.
 *
 * {@link TimeInput} draws one for each segment.
 *
 * @param props - The segment's props.
 * @returns The segment, with the colon after the hour.
 */
function SegmentWithSeparator(props: SegmentWithSeparatorProps): ReactElement {
  const name: SegmentName = props.segment
  return (
    <>
      <Segment {...props} />
      {name === 'hour' ? (
        <span aria-hidden="true" className={COLON_CLASS}>
          :
        </span>
      ) : null}
    </>
  )
}
