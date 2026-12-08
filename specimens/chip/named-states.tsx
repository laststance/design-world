import type { ReactElement } from 'react'

import { CheckIcon } from '../shared/popup-icons.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  ACTION_CHIP_CLASS,
  CHIP_SHAPE_CLASS,
  FIELD_EMPTY_CLASS,
  FILTER_RING_CLASS,
  INPUT_CHIP_CLASS,
  PINNED_FILTER_CHIP_CLASS,
  REMOVE_BUTTON_CLASS,
} from './class-names.ts'

/** What {@link FilterSample} draws. */
interface FilterSampleProps {
  /** The pinned look of the chip: a key of {@link PINNED_FILTER_CHIP_CLASS}. */
  readonly pinned: keyof typeof PINNED_FILTER_CHIP_CLASS
  /** The words of the chip. */
  readonly label: string
  /** Whether the sample is a filter chip with a leading ring/check mark; false for action chips such as Share list. */
  readonly hasMark?: boolean
}

/**
 * A filter chip pinned in one state: the same shape and words as the real chip, with the state held on by plain
 * classes instead of by the pointer, the keyboard or the selection. Every filter chip carries its mark slot: an empty
 * ring at rest and a check mark when selected.
 *
 * @param props - The pinned look, the words and whether it carries the filter mark.
 * @returns The sample.
 */
function FilterSample({
  pinned,
  label,
  hasMark = true,
}: FilterSampleProps): ReactElement {
  return (
    <span
      className={`${CHIP_SHAPE_CLASS} ${hasMark ? 'ps-2.5 ' : ''}${PINNED_FILTER_CHIP_CLASS[pinned]}`}
    >
      {pinned === 'selected' ? (
        <CheckIcon className="size-3.5 shrink-0" />
      ) : hasMark ? (
        <span aria-hidden="true" className={FILTER_RING_CLASS} />
      ) : null}
      {label}
    </span>
  )
}

/**
 * The states of the chip, named. The chips above show each of them as they are used; the key under them holds each
 * still beside its name and a sentence.
 */
export const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'rest',
    name: 'Rest',
    description:
      'A pill with a short word that is not selected: a faint surface and a thin edge.',
    sample: <FilterSample label="Spicy" pinned="rest" />,
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over the chip: its surface gets lighter. A touch screen has no hover.',
    sample: <FilterSample label="Spicy" pinned="hover" />,
  },
  {
    id: 'focus',
    name: 'Keyboard focus',
    description:
      'Tab onto the chip: a white outline stands off its edge. Space or Enter presses it.',
    sample: <FilterSample label="Spicy" pinned="focus" />,
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'A mouse button or a finger is down on the chip: its surface is at its lightest until it is let go.',
    sample: <FilterSample label="Spicy" pinned="press" />,
  },
  {
    id: 'selected',
    name: 'Selected',
    description:
      'A filter chip that is on fills with a light surface and shows a check mark, so that colour is not the only sign. It says aria-pressed.',
    sample: <FilterSample label="Spicy" pinned="selected" />,
  },
  {
    id: 'disabled',
    name: 'Disabled',
    description:
      'A chip that cannot be used now is dim with a dashed edge and takes no focus. Share list is off until the list has an ingredient.',
    sample: (
      <FilterSample hasMark={false} label="Share list" pinned="disabled" />
    ),
  },
  {
    id: 'removable',
    name: 'Removable',
    description:
      'An input chip holds a value and a remove button named after it. The button is small but its target is 44 px square.',
    sample: (
      <span className={INPUT_CHIP_CLASS}>
        Garlic
        <span className={REMOVE_BUTTON_CLASS}>
          <svg
            aria-hidden="true"
            className="size-3"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeWidth="2.5"
            viewBox="0 0 24 24"
          >
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </span>
      </span>
    ),
  },
  {
    id: 'removed',
    name: 'Removed',
    description:
      'Removing a chip says so in a live region, with how many are left, and the focus goes to the text box.',
    sample: (
      <p className="text-sm text-neutral-200">
        Garlic removed. 1 ingredient left.
      </p>
    ),
  },
  {
    id: 'empty',
    name: 'Empty field',
    description:
      'With no input chip the field says so in words and keeps its room, so that nothing jumps when the first one is added.',
    sample: <p className={FIELD_EMPTY_CLASS}>No ingredients yet.</p>,
  },
  {
    id: 'suggestion',
    name: 'Suggestion',
    description:
      'An outlined chip with no fill offers a value: pressing it adds that value to the field and the chip goes away.',
    sample: <span className={ACTION_CHIP_CLASS}>Add Basil</span>,
  },
  {
    id: 'touch',
    name: 'Touch',
    description:
      'On a touch screen every chip is at least 44 px tall and so is the target of every remove button.',
    sample: (
      <span
        className={`${CHIP_SHAPE_CLASS} h-11 ps-2.5 ${PINNED_FILTER_CHIP_CLASS.rest}`}
      >
        <span aria-hidden="true" className={FILTER_RING_CLASS} />
        Spicy
      </span>
    ),
  },
]

/** The sentence under the States heading: what the key is of, and where the live thing is. */
export const STATES_INTRO =
  'Every state of the chip, held still and named. Use the chips above to see each one as it happens.'
