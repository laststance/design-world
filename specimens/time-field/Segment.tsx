import { useState } from 'react'
import type { Dispatch, ReactElement, SetStateAction } from 'react'

import { SEGMENT_CLASS } from './class-names.ts'
import { segmentAttributesOf } from './segment-attributes.ts'
import { endTyping, spinValueOf, textOf } from './time-model.ts'
import type { SegmentName, TimeState } from './time-model.ts'
import { useSegmentInput } from './use-segment-input.ts'

/** The words of each segment in its accessible name, after the field's label. */
const SEGMENT_NAMES: Readonly<Record<SegmentName, string>> = {
  hour: 'hour',
  minute: 'minute',
  period: 'AM/PM',
}

/** What {@link Segment} draws. */
interface SegmentProps {
  /** Which part of the time it is. */
  readonly segment: SegmentName
  /** The field it belongs to. */
  readonly state: TimeState
  /** The field's label, which starts the segment's accessible name ("Visit time hour"). */
  readonly label: string
  /** Whether the field takes edits: not read-only and not disabled. */
  readonly isEditable: boolean
  /** Whether the field is disabled: its segments take no focus. */
  readonly isDisabled: boolean
  /** Whether the time is outside the range, which marks the segment invalid. */
  readonly isInvalid: boolean
  /** The ids of the sentences the segment points to (the error and the hint); none when there are none. */
  readonly describedBy: string | undefined
  /** Updates the field: takes the new state or a function of the latest one. */
  readonly onChange: Dispatch<SetStateAction<TimeState>>
  /** Called with the segment that focus moves to. */
  readonly onMoveFocus: (segment: SegmentName) => void
  /** Whether this is where the reader's work starts (`data-specimen-start`): the stage focuses it when it lets the reader in. */
  readonly isStart: boolean
}

/**
 * One segment of a time field: the hour, the minute or the AM or PM, a `spinbutton` named after the field and the part
 * ("Visit time hour"). It is an editable element, so that a phone shows its number keyboard, but nothing is ever typed into
 * it: each key and each piece of text the keyboard sends goes through the field's keys ({@link useSegmentInput}), and the
 * element only shows what the field holds. Its range, its number and the words for it are `aria-valuemin`,
 * `aria-valuemax`, `aria-valuenow` and `aria-valuetext`; an empty segment says Empty.
 *
 * The press is drawn from the segment's own `data-pressed`, set while a pointer is down on it, and not from `:active`:
 * Firefox never gives an editable element that state, so a press would show nothing there.
 *
 * A time field draws one for each part of the time.
 *
 * @param props - The part, the field, the label, the modes, the sentences it points to and the handlers.
 * @returns The segment.
 *
 * @example
 * ```tsx
 * <Segment describedBy={undefined} isDisabled={false} isEditable isInvalid={false} isStart={false} label="Visit time" onChange={setState} onMoveFocus={focus} segment="hour" state={state} />
 * ```
 */
export function Segment({
  segment,
  state,
  label,
  isEditable,
  isDisabled,
  isInvalid,
  describedBy,
  onChange,
  onMoveFocus,
  isStart,
}: SegmentProps): ReactElement {
  const spin = spinValueOf(state, segment)
  // Whether a pointer is down on the segment
  const [isPressed, setPressed] = useState(false)
  const { elementRef, onKeyDown } = useSegmentInput({
    state,
    segment,
    isEditable,
    onChange,
    onMoveFocus,
  })
  return (
    <span
      {...segmentAttributesOf({
        segment,
        spin,
        isEditable,
        isDisabled,
        isStart,
      })}
      aria-describedby={describedBy}
      aria-invalid={isInvalid}
      aria-label={`${label} ${SEGMENT_NAMES[segment]}`}
      aria-valuemax={spin.max}
      aria-valuemin={spin.min}
      aria-valuenow={spin.now}
      aria-valuetext={spin.text}
      autoCapitalize="off"
      className={SEGMENT_CLASS}
      data-pressed={isPressed ? '' : undefined}
      data-segment={segment}
      enterKeyHint="next"
      onBlur={() => {
        // Digits typed and not finished are given up when focus leaves
        onChange((previous) => endTyping(previous))
      }}
      onKeyDown={onKeyDown}
      onPointerCancel={() => {
        setPressed(false)
      }}
      onPointerDown={() => {
        setPressed(true)
      }}
      onPointerLeave={() => {
        setPressed(false)
      }}
      onPointerUp={() => {
        setPressed(false)
      }}
      ref={elementRef}
      role="spinbutton"
      spellCheck={false}
      suppressContentEditableWarning
    >
      {textOf(state, segment)}
    </span>
  )
}
