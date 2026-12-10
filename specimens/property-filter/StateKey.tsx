import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { Cross } from './AppliedFilters.tsx'
import {
  ACTION_BASE_CLASS,
  ACTION_CLASS,
  CHIP_CLASS,
  CHIP_REMOVE_CLASS,
  CHIP_WORDS_CLASS,
  CHIPS_CLASS,
  ERROR_CLASS,
  FIELD_BASE_CLASS,
  PINNED_ACTION_CLASS,
  PINNED_FIELD_CLASS,
} from './class-names.ts'
import { FIELDS } from './filter-fields.ts'
import { LoadingRows, NO_RESULTS_TEXT, Notice } from './SearchResults.tsx'

/** What {@link SampleField} draws. */
interface SampleFieldProps {
  /** The id the sample carries as `data-sample`, which the end-to-end spec finds it by. */
  readonly id: string
  /** The state the field is pinned in: a key of {@link PINNED_FIELD_CLASS}. */
  readonly pinned: keyof typeof PINNED_FIELD_CLASS
  /** What the field holds; the first field's hint in grey when it is empty. */
  readonly value: string
}

/**
 * A field pinned in one state, for the state key: the field's shape with the state held on by plain classes instead of
 * by the pointer or the keyboard. It is a box of text, not an input, so that it takes no focus.
 *
 * @param props - The sample's id, its pinned state and its text.
 * @returns The sample field.
 */
function SampleField({ id, pinned, value }: SampleFieldProps): ReactElement {
  return (
    <span
      className={`${FIELD_BASE_CLASS} ${PINNED_FIELD_CLASS[pinned]} flex items-center`}
      data-invalid={pinned === 'invalid' ? '' : undefined}
      data-sample={id}
    >
      {/* The hint of an empty field is grey, as the browser draws a placeholder, and the field's own text colour stays */}
      <span className={value === '' ? 'text-neutral-400' : undefined}>
        {value === '' ? FIELDS[0].example : value}
      </span>
    </span>
  )
}

/** What {@link SampleAction} draws. */
interface SampleActionProps {
  /** The id the sample carries as `data-sample`. */
  readonly id: string
  /** The state the button is pinned in: a key of {@link PINNED_ACTION_CLASS}; none for the disabled one. */
  readonly pinned?: keyof typeof PINNED_ACTION_CLASS
}

/**
 * The Clear all button pinned in one state, for the state key. The disabled one carries the same `data-disabled`
 * attribute as the real button, so that the same rule dims it.
 *
 * @param props - The sample's id and its pinned state.
 * @returns The sample button.
 */
function SampleAction({ id, pinned }: SampleActionProps): ReactElement {
  // A pinned state has its own plain classes; a disabled one has the real button's attribute
  const look = pinned === undefined ? ACTION_CLASS : PINNED_ACTION_CLASS[pinned]
  return (
    <span
      className={`${ACTION_BASE_CLASS} ${look}`}
      data-disabled={pinned === undefined ? '' : undefined}
      data-sample={id}
    >
      Clear all
    </span>
  )
}

/**
 * The states of the specimen, named. The form and the results above show each of them as it is used; here each is held
 * still beside its name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'rest',
    name: 'Rest',
    description:
      'A field with nothing in it shows a hint in grey, an example after "e.g.", so that it never reads as a value. With every field empty the results rest and say how to start.',
    sample: <SampleField id="rest" pinned="rest" value="" />,
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over a field: its border gets brighter. A touch screen has no hover.',
    sample: <SampleField id="hover" pinned="hover" value="" />,
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'The keyboard is in a field: a white outline stands off it. Tab and Shift and Tab move from field to field.',
    sample: <SampleField id="focus" pinned="focus" value="" />,
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'A mouse button or a finger is down on a button such as Clear all: its surface turns darker and its border white.',
    sample: <SampleAction id="press" pinned="press" />,
  },
  {
    id: 'disabled',
    name: 'Disabled',
    description:
      'Clear all while nothing is filled in: its look is dimmed, a press does nothing and it leaves the tab order.',
    sample: <SampleAction id="disabled" />,
  },
  {
    id: 'filled',
    name: 'Filled',
    description:
      'A field that holds a value has a brighter border, and what it asks for shows as a chip under the query line.',
    sample: <SampleField id="filled" pinned="filled" value="design system" />,
  },
  {
    id: 'invalid',
    name: 'Invalid',
    description:
      'A field whose text cannot be applied has a red border and says why in words next to it. It is left out of the search.',
    sample: (
      <span className="flex flex-col gap-1">
        <SampleField id="invalid" pinned="invalid" value="-4" />
        <span className={ERROR_CLASS}>
          A count cannot be negative. Use 0 or more.
        </span>
      </span>
    ),
  },
  {
    id: 'empty-results',
    name: 'Empty results',
    description:
      'No post matches the filters: a dashed box says so and what to do, and the live region says the same.',
    sample: (
      <span data-sample="empty-results">
        <Notice text={NO_RESULTS_TEXT} />
      </span>
    ),
  },
  {
    id: 'loading',
    name: 'Loading',
    description:
      'A search is on its way: pale bars pulse for a reader who allows motion, and the live region stays quiet until it settles.',
    sample: (
      <span data-sample="loading">
        <LoadingRows isStill />
      </span>
    ),
  },
  {
    id: 'applied-chips',
    name: 'Applied chips',
    description:
      'Each filter the search uses is a chip with a Remove button. The words of an OR bracket are one chip.',
    sample: (
      <ul className={CHIPS_CLASS} data-sample="applied-chips">
        {['from @ana', 'not modal'].map((label) => (
          <li className={CHIP_CLASS} key={label}>
            <span className={CHIP_WORDS_CLASS}>{label}</span>
            <span className={CHIP_REMOVE_CLASS}>
              <Cross />
            </span>
          </li>
        ))}
      </ul>
    ),
  },
]

/**
 * The key of the specimen's states: a list with a pinned sample of each state beside its name and a sentence. The
 * form and the results above it are the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: every keystroke re-renders the form and leaves the key
 * alone. The specimen draws it under the results.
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
      intro="Every state of the form and of the results, held still and named. Use the form above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
