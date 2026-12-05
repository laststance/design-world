import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  BUTTON_CLASS,
  LOCKED_WORD_CLASS,
  MESSAGE_TEXT_CLASS,
  MESSAGE_TITLE_CLASS,
  PINNED_FOCUS_CLASS,
  PINNED_ROW_HOVER_CLASS,
  PINNED_SORT_PRESS_CLASS,
  ROW_NAME_CLASS,
  SAMPLE_FRAME_CLASS,
  SAMPLE_MESSAGE_CLASS,
  SAMPLE_ROW_CLASS,
  SAMPLE_SORT_CLASS,
  SKELETON_STILL_BAR_CLASS,
} from './class-names.ts'
import { SortArrow } from './SortHeader.tsx'
import type { AriaSort } from './table-model.ts'
import { CheckboxBox } from './TableCheckbox.tsx'
import type { CheckboxLook } from './TableCheckbox.tsx'

/** What {@link RowSample} draws. */
interface RowSampleProps {
  /** The id the sample carries as `data-sample`, which the end-to-end spec finds it by. */
  readonly id: string
  /** What the sample's checkbox shows. */
  readonly look: CheckboxLook
  /** Whether the row is selected, which the real row holds in `data-selected` too. */
  readonly isSelected?: boolean
  /** Whether the row is locked, which the real row holds in `data-locked` too. */
  readonly isLocked?: boolean
  /** Plain classes that hold the state of a pointer on the sample, for a state a real row reaches with the pointer. */
  readonly pinned?: string
}

/**
 * A row of the table pinned in one state, for the state key: the pieces of a real row laid out in a line, with the
 * state held on by an attribute the real row carries too, or by plain classes for a state only the pointer reaches.
 *
 * @param props - The sample's id, its checkbox, its attributes and its pinned classes.
 * @returns The sample row.
 */
function RowSample({
  id,
  look,
  isSelected = false,
  isLocked = false,
  pinned = '',
}: RowSampleProps): ReactElement {
  return (
    <div
      className={`${SAMPLE_ROW_CLASS} ${pinned}`}
      data-locked={isLocked ? '' : undefined}
      data-sample={id}
      data-selected={isSelected ? '' : undefined}
    >
      <CheckboxBox look={look} />
      <span className={ROW_NAME_CLASS}>Budget</span>
      {isLocked ? <span className={LOCKED_WORD_CLASS}>Locked</span> : null}
    </div>
  )
}

/**
 * A sort button pinned in one state: the column's name and its arrow, with the sort in `data-sort` and the state of the
 * pointer or the keyboard in plain classes.
 *
 * @param props - The sample's id, its sort and its pinned classes.
 * @returns The sample button.
 */
function SortSample({
  id,
  sort,
  pinned = '',
}: {
  readonly id: string
  readonly sort: AriaSort
  readonly pinned?: string
}): ReactElement {
  return (
    <div className="w-full px-2">
      <div
        className={`${SAMPLE_SORT_CLASS} ${pinned}`}
        data-sample={id}
        data-sort={sort}
      >
        <span>Size</span>
        <SortArrow sort={sort} />
      </div>
    </div>
  )
}

/**
 * The states of the table, named. The table above shows each of them as it is used; here each is held still beside its
 * name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'rest',
    name: 'Rest',
    description: 'A row nobody is touching: an empty box and plain words.',
    sample: <RowSample id="rest" look="unchecked" />,
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over a row: its surface turns lighter. A touch screen has no hover.',
    sample: (
      <RowSample id="hover" look="unchecked" pinned={PINNED_ROW_HOVER_CLASS} />
    ),
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'The keyboard is on a control, here a column button: a white outline stands off its edge.',
    sample: <SortSample id="focus" pinned={PINNED_FOCUS_CLASS} sort="none" />,
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'A mouse button or a finger is down on a control: its face turns darker for as long as it is held.',
    sample: (
      <SortSample id="press" pinned={PINNED_SORT_PRESS_CLASS} sort="none" />
    ),
  },
  {
    id: 'sorted-ascending',
    name: 'Sorted ascending',
    description:
      'The column the rows are sorted by shows an upward triangle and an underline, and its header says aria-sort ascending.',
    sample: <SortSample id="sorted-ascending" sort="ascending" />,
  },
  {
    id: 'sorted-descending',
    name: 'Sorted descending',
    description:
      'A second press turns the triangle down and sorts from high to low. A third press takes the sort off.',
    sample: <SortSample id="sorted-descending" sort="descending" />,
  },
  {
    id: 'selected',
    name: 'Selected',
    description:
      'A ticked row has a stronger face and a white bar at its left edge, and the count of selected rows shows above the table.',
    sample: <RowSample id="selected" isSelected look="checked" />,
  },
  {
    id: 'indeterminate',
    name: 'Indeterminate',
    description:
      'The box in the header shows a dash while some rows of the page are selected and not all of them.',
    sample: (
      <div className={SAMPLE_ROW_CLASS} data-sample="indeterminate">
        <CheckboxBox look="indeterminate" />
        <span className={ROW_NAME_CLASS}>Select all</span>
      </div>
    ),
  },
  {
    id: 'disabled-row',
    name: 'Disabled row',
    description:
      'A locked row says Locked in words. Its box is dashed and cannot be ticked.',
    sample: <RowSample id="disabled-row" isLocked look="disabled" />,
  },
  {
    id: 'loading',
    name: 'Loading',
    description:
      'While the files load, grey bars stand where the words will be. On the table they pulse slowly, and stand still for a reader who asked for less motion.',
    sample: (
      <div className="flex w-full flex-col gap-2 px-3" data-sample="loading">
        <span className={`${SKELETON_STILL_BAR_CLASS} w-3/4`} />
        <span className={`${SKELETON_STILL_BAR_CLASS} w-1/2`} />
        <span className={`${SKELETON_STILL_BAR_CLASS} w-2/3`} />
      </div>
    ),
  },
  {
    id: 'empty',
    name: 'Empty',
    description:
      'When no file matches the filters, the table says so and offers Clear filters.',
    sample: (
      <div className={SAMPLE_MESSAGE_CLASS} data-sample="empty">
        <span className={MESSAGE_TITLE_CLASS}>No files match</span>
        <span className={MESSAGE_TEXT_CLASS}>Nothing fits these filters.</span>
        <span className={BUTTON_CLASS}>Clear filters</span>
      </div>
    ),
  },
  {
    id: 'error',
    name: 'Error',
    description:
      'When the files fail to load, the table says so and offers Try again.',
    sample: (
      <div className={SAMPLE_MESSAGE_CLASS} data-sample="error">
        <span className={MESSAGE_TITLE_CLASS}>Could not load the files</span>
        <span className={MESSAGE_TEXT_CLASS}>The list did not arrive.</span>
        <span className={BUTTON_CLASS}>Try again</span>
      </div>
    ),
  },
]

/**
 * The same states with each sample in a frame: a box of fixed height with its own surface, so that the samples line up
 * in the key and a pinned row reads as a row.
 */
const FRAMED_STATES: readonly NamedState[] = NAMED_STATES.map((state) => ({
  ...state,
  sample: <div className={SAMPLE_FRAME_CLASS}>{state.sample}</div>,
}))

/**
 * The key of the table's states: a list with a pinned sample of each state beside its name and a sentence. The table
 * above it is the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: a keystroke in the search box re-renders the table and
 * leaves the key alone. The specimen draws it under the table.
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
      intro="Every state of the table, held still and named. Use the table above to see each one as it happens."
      states={FRAMED_STATES}
    />
  )
})
