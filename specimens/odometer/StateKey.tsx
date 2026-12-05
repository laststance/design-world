import { memo } from 'react'
import type { ReactElement } from 'react'

import { ArrowIcon } from '../shared/popup-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  CONTROL_BUTTON_CLASS,
  PINNED_BUTTON_CLASS,
  SAMPLE_BUTTON_BASE_CLASS,
  SAMPLE_HALFWAY_CLASS,
  SAMPLE_PAIR_CLASS,
  SAMPLE_REELS_CLASS,
  SAMPLE_REELS_SMALL_CLASS,
} from './class-names.ts'
import { planColumns } from './odometer-model.ts'
import { ColumnView } from './Reels.tsx'

/** What {@link SampleNumber} draws. */
interface SampleNumberProps {
  /** The id the sample carries as `data-sample`, which the end-to-end spec finds it by. */
  readonly id: string
  /** The value the reels showed before. */
  readonly from: number
  /** The value they show now, or roll to. */
  readonly to: number
  /** Whether the sample is held in the middle of a roll from `from` to `to`. */
  readonly isRolling?: boolean
  /** Whether the number has so many digits that the sample draws it small, to fit the key's narrow cell. */
  readonly isSmall?: boolean
}

/**
 * A number pinned in one state, for the state key: the same columns as the real reels, with each column that moves held
 * half way between its first and its last cell, and a column that comes or goes held half see-through. It is a picture, so
 * it holds nothing that takes focus.
 *
 * @param props - The sample's id, the two values and whether it is held in a roll.
 * @returns The sample number.
 */
function SampleNumber({
  id,
  from,
  to,
  isRolling = false,
  isSmall = false,
}: SampleNumberProps): ReactElement {
  return (
    <span
      className={isSmall ? SAMPLE_REELS_SMALL_CLASS : SAMPLE_REELS_CLASS}
      data-sample={id}
    >
      {planColumns(from, to, isRolling).map((column) => (
        <ColumnView
          column={column}
          extraClass={
            column.isNew || column.isLeaving ? SAMPLE_HALFWAY_CLASS : ''
          }
          heldIndex={(column.startIndex + column.endIndex) / 2}
          key={column.key}
        />
      ))}
    </span>
  )
}

/**
 * A number at rest beside a disabled button, for the two ends of the range: the button that has nothing to do is dashed
 * and dim.
 *
 * @param props - The sample's id, the value at the end and the disabled button's name.
 * @returns The sample.
 */
function SampleEnd({
  id,
  value,
  buttonName,
}: {
  readonly id: string
  readonly value: number
  readonly buttonName: string
}): ReactElement {
  return (
    <span className="flex flex-col items-start gap-2" data-sample={id}>
      <SampleNumber
        from={value}
        id={`${id}-number`}
        isSmall={value > 9999}
        to={value}
      />
      <span className={CONTROL_BUTTON_CLASS} data-disabled="">
        {buttonName}
      </span>
    </span>
  )
}

/**
 * A button pinned in one state the pointer or the keyboard gives it, for the state key.
 *
 * @param props - The sample's id and the pinned look: a key of {@link PINNED_BUTTON_CLASS}.
 * @returns The sample button.
 */
function SampleButton({
  id,
  pinned,
}: {
  readonly id: string
  readonly pinned: keyof typeof PINNED_BUTTON_CLASS
}): ReactElement {
  return (
    <span
      className={`${SAMPLE_BUTTON_BASE_CLASS} ${PINNED_BUTTON_CLASS[pinned]}`}
      data-sample={id}
    >
      +1
    </span>
  )
}

/**
 * The states of the odometer, named. The number above shows each of them as it happens; here each is held still beside its
 * name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'idle',
    name: 'Idle',
    description:
      'The reels are at rest and show the value. Every digit has the same width, so the number does not shift when it changes.',
    sample: <SampleNumber from={1248} id="idle" to={1248} />,
  },
  {
    id: 'rolling-up',
    name: 'Rolling up',
    description:
      'The value rose: each digit that changes rolls up to the next one, the ones first, and the digits turn green while they do.',
    sample: <SampleNumber from={1248} id="rolling-up" isRolling to={1249} />,
  },
  {
    id: 'rolling-down',
    name: 'Rolling down',
    description:
      'The value fell: each digit that changes rolls down, so the new digit comes in from above, and the digits turn rose while they do.',
    sample: <SampleNumber from={1248} id="rolling-down" isRolling to={1245} />,
  },
  {
    id: 'digit-added',
    name: 'Digit added',
    description:
      'The number grew a place, as 999 does at 1,000: a new reel opens at the left, rolling in from a blank cell, and the others roll with it.',
    sample: <SampleNumber from={999} id="digit-added" isRolling to={1000} />,
  },
  {
    id: 'digit-removed',
    name: 'Digit removed',
    description:
      'The number shrank a place: the leftmost reel rolls out to a blank cell and closes, and the number gets narrower.',
    sample: <SampleNumber from={1000} id="digit-removed" isRolling to={999} />,
  },
  {
    id: 'at-zero',
    name: 'At zero',
    description:
      'The lowest value is 0. Minus one has nothing to do: it turns dashed and dim and keeps its place in the tab order.',
    sample: <SampleEnd buttonName="−1" id="at-zero" value={0} />,
  },
  {
    id: 'at-maximum',
    name: 'At the maximum',
    description:
      'The highest value is 9,999,999, seven digits. Plus one and plus ten turn dashed and dim, and a field that asks for more stops here.',
    sample: <SampleEnd buttonName="+1" id="at-maximum" value={9_999_999} />,
  },
  {
    id: 'reduced-motion',
    name: 'Reduced motion',
    description:
      'With less motion asked for, the digits change at once, from one value to the next, and nothing rolls.',
    sample: (
      <span className={SAMPLE_PAIR_CLASS} data-sample="reduced-motion">
        <SampleNumber from={7} id="reduced-motion-before" to={7} />
        <ArrowIcon className="size-5" direction="right" />
        <SampleNumber from={8} id="reduced-motion-after" to={8} />
      </span>
    ),
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over a button: its border and its surface get lighter. A touch screen has no hover.',
    sample: <SampleButton id="hover" pinned="hover" />,
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'The keyboard is on a button or on the field: a white outline stands off its edge.',
    sample: <SampleButton id="focus" pinned="focus" />,
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'A mouse button or a finger is down on a button: it turns darker and its border brighter.',
    sample: <SampleButton id="press" pinned="press" />,
  },
]

/**
 * The key of the odometer's states: a list with a pinned sample of each state beside its name and a sentence. The number
 * above it is the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: a roll re-renders the page on its own and leaves the
 * key alone. The specimen draws it under the controls.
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
      intro="Every state of the odometer, held still and named. Use the buttons above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
