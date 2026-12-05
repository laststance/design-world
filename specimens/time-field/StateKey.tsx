import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  PINNED_FIELD_CLASS,
  PINNED_SEGMENT_CLASS,
  SAMPLE_COLON_CLASS,
  SAMPLE_FIELD_CLASS,
  SAMPLE_SEGMENT_CLASS,
} from './class-names.ts'

/** One segment of a sample: its text, how it looks and, for the samples the end-to-end spec reads, an id. */
interface SampleCell {
  /** What the segment shows. */
  readonly text: string
  /** The look it is pinned in: a key of {@link PINNED_SEGMENT_CLASS}. */
  readonly look: keyof typeof PINNED_SEGMENT_CLASS
  /** The id the sample carries as `data-sample`, which the end-to-end spec finds it by. */
  readonly id?: string
}

/** What {@link SampleField} draws. */
interface SampleFieldProps {
  /** The look of the whole field: at rest, invalid, read-only or disabled. */
  readonly tone: keyof typeof PINNED_FIELD_CLASS
  /** The segments, in order; the colon stands after the first. */
  readonly cells: readonly SampleCell[]
  /** The id the field carries as `data-sample`; none by default. */
  readonly id?: string
}

/**
 * A time field drawn as a small picture for the key: the frame in the look of its state and its segments each in the look
 * they are pinned in, held on by plain classes instead of by the pointer, the keyboard or the field. It holds nothing that
 * takes focus.
 *
 * The samples of the key draw one each.
 *
 * @param props - The frame's look, the segments and an id.
 * @returns The picture of a field.
 */
function SampleField({ tone, cells, id }: SampleFieldProps): ReactElement {
  return (
    <span
      className={`${SAMPLE_FIELD_CLASS} ${PINNED_FIELD_CLASS[tone]}`}
      data-sample={id}
    >
      {cells.map((cell, index) => (
        <span className="contents" key={`${String(index)}-${cell.text}`}>
          <span
            className={`${SAMPLE_SEGMENT_CLASS} ${PINNED_SEGMENT_CLASS[cell.look]}`}
            data-sample={cell.id}
          >
            {cell.text}
          </span>
          {index === 0 ? <span className={SAMPLE_COLON_CLASS}>:</span> : null}
        </span>
      ))}
    </span>
  )
}

/**
 * The states of the time field, named. The fields above show each of them as it is used (the buttons fill the editable
 * one); here each is held still beside its name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'empty',
    name: 'Empty',
    description:
      'Nothing is entered: each segment shows two dashes in a quieter colour.',
    sample: (
      <SampleField
        cells={[
          { text: '--', look: 'empty' },
          { text: '--', look: 'empty' },
          { text: '--', look: 'empty' },
        ]}
        id="empty"
        tone="rest"
      />
    ),
  },
  {
    id: 'partly-filled',
    name: 'Partly filled',
    description:
      'Some segments are entered and some are not: the page says which are still empty and the value is not complete.',
    sample: (
      <SampleField
        cells={[
          { text: '09', look: 'rest' },
          { text: '--', look: 'empty' },
          { text: '--', look: 'empty' },
        ]}
        id="partly-filled"
        tone="rest"
      />
    ),
  },
  {
    id: 'filled',
    name: 'Filled',
    description:
      'Every segment is entered: the value is written below the field as 24-hour text.',
    sample: (
      <SampleField
        cells={[
          { text: '09', look: 'rest' },
          { text: '30', look: 'rest' },
          { text: 'AM', look: 'rest' },
        ]}
        id="filled"
        tone="rest"
      />
    ),
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over a segment: its surface gets lighter. A touch screen has no hover.',
    sample: (
      <SampleField
        cells={[
          { text: '09', look: 'rest' },
          { text: '30', look: 'hover', id: 'hover' },
          { text: 'AM', look: 'rest' },
        ]}
        tone="rest"
      />
    ),
  },
  {
    id: 'focus',
    name: 'Focus on a segment',
    description:
      'The keyboard is in a segment: it turns white with dark text and a white outline stands off it. The arrows change only that segment.',
    sample: (
      <SampleField
        cells={[
          { text: '09', look: 'rest' },
          { text: '30', look: 'focus', id: 'focus' },
          { text: 'AM', look: 'rest' },
        ]}
        tone="rest"
      />
    ),
  },
  {
    id: 'press',
    name: 'Pressed',
    description:
      'A mouse button or a finger is down on a segment: its surface gets lighter still, and it takes focus on release.',
    sample: (
      <SampleField
        cells={[
          { text: '09', look: 'rest' },
          { text: '30', look: 'press', id: 'press' },
          { text: 'AM', look: 'rest' },
        ]}
        tone="rest"
      />
    ),
  },
  {
    id: 'invalid',
    name: 'Invalid',
    description:
      'The time is outside the allowed range: the frame and the numbers turn rose and a sentence under the field gives the range.',
    sample: (
      <SampleField
        cells={[
          { text: '08', look: 'invalid' },
          { text: '15', look: 'invalid' },
          { text: 'AM', look: 'invalid' },
        ]}
        id="invalid"
        tone="invalid"
      />
    ),
  },
  {
    id: 'read-only',
    name: 'Read-only',
    description:
      'The time can be focused and read but not changed: the frame is quiet and no segment answers a key or the pointer.',
    sample: (
      <SampleField
        cells={[
          { text: '08', look: 'rest' },
          { text: '30', look: 'rest' },
          { text: 'AM', look: 'rest' },
        ]}
        id="read-only"
        tone="readonly"
      />
    ),
  },
  {
    id: 'disabled',
    name: 'Disabled',
    description:
      'Nothing can be changed and no segment takes focus: the frame is dashed and the numbers are dim.',
    sample: (
      <SampleField
        cells={[
          { text: '05', look: 'disabled' },
          { text: '00', look: 'disabled' },
          { text: 'PM', look: 'disabled' },
        ]}
        id="disabled"
        tone="disabled"
      />
    ),
  },
  {
    id: 'twenty-four-hour',
    name: '24-hour clock',
    description:
      'The switch turns the period away: only the hour, from 0 to 23, and the minute are left.',
    sample: (
      <SampleField
        cells={[
          { text: '14', look: 'rest' },
          { text: '30', look: 'rest' },
        ]}
        id="twenty-four-hour"
        tone="rest"
      />
    ),
  },
]

/**
 * The key of the time field's states: a list with a small picture of each state beside its name and a sentence. The fields
 * above it are the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: a keystroke re-renders the fields and leaves the key alone.
 * The specimen draws it under the fields.
 *
 * @returns The key.
 *
 * @example
 * ```tsx
 * <StateKey />
 * ```
 */
export const StateKey = memo(function StateKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every state of the time field, held still and named. Use the fields above, and the buttons under them, to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
