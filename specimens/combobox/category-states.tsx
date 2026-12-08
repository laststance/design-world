import type { ReactElement, ReactNode } from 'react'

import { CheckIcon, ChevronDownIcon } from '../shared/popup-icons.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  CATEGORY_FIELD_CLASS,
  COMBOBOX_HINT_CLASS,
  CREATE_OPTION_CLASS,
  OPTION_CLASS,
} from './category-class-names.ts'
import {
  Dot,
  SampleDeleteRow,
  SampleManager,
  SampleRenameRow,
  SampleViewRow,
} from './manager-samples.tsx'

/** The sentence under the States heading of the two category variants. */
export const CATEGORY_STATES_INTRO =
  'Every state of the category control, held still and named. Use the control above to see each one as it happens.'

/** What {@link FieldSample} draws. */
interface FieldSampleProps {
  /** The classes that carry the state: the border and the outline. */
  readonly look: string
  /** The words in the field. */
  readonly children: ReactNode
}

/**
 * The category field pinned in one state, for the state key.
 *
 * @param props - The classes of the state and the words.
 * @returns The sample field.
 */
function FieldSample({ look, children }: FieldSampleProps): ReactElement {
  return (
    <div className={`${CATEGORY_FIELD_CLASS} w-full justify-between ${look}`}>
      <span className="flex items-center gap-2">
        <Dot color="orange" />
        {children}
      </span>
      <ChevronDownIcon className="size-3.5" />
    </div>
  )
}

/** The sample list of rows, held open. */
function SampleList({
  children,
}: {
  readonly children: ReactNode
}): ReactElement {
  return (
    <div className="flex w-full flex-col rounded-[13px] border border-white/10 bg-neutral-900 p-1">
      {children}
    </div>
  )
}

/** The states both variants share: the field at rest, hover and focus, the chosen row and the line that says why a name is refused. */
const SHARED_STATES: readonly NamedState[] = [
  {
    id: 'field-rest',
    name: 'Control at rest',
    description:
      "A bordered field with the active category's dot and name, and a small arrow that says it opens a list.",
    sample: <FieldSample look="border-white/20">Studio</FieldSample>,
  },
  {
    id: 'field-hover',
    name: 'Control hover',
    description:
      'The pointer is over the control: its border turns lighter. A touch screen has no hover.',
    sample: <FieldSample look="border-white/50">Studio</FieldSample>,
  },
  {
    id: 'field-focus',
    name: 'Control focus',
    description:
      'The keyboard is on the control: a white outline stands off it. Enter, Space or the Down arrow opens the list.',
    sample: (
      <FieldSample look="outline-2 outline-offset-2 outline-white">
        Studio
      </FieldSample>
    ),
  },
  {
    id: 'row-chosen',
    name: 'Row of the active category',
    description:
      'The category in use carries a check mark in its row, so that it is known by more than its colour.',
    sample: (
      <SampleList>
        <div className={OPTION_CLASS}>
          <Dot color="orange" />
          Studio
          <CheckIcon className="ml-auto size-4" />
        </div>
      </SampleList>
    ),
  },
  {
    id: 'row-highlight',
    name: 'Highlighted row',
    description:
      "The row the pointer or the arrow keys are on is lighter and has an inset outline; the keyboard's focus stays where it was.",
    sample: (
      <SampleList>
        <div
          className={`${OPTION_CLASS} bg-white/10 outline-2 -outline-offset-2 outline-white/70`}
        >
          <Dot color="blue" />
          General
        </div>
      </SampleList>
    ),
  },
]

/** The states of the create-inline variant: the shared ones, the list with its create row, and the cases that offer none. */
export const CREATE_INLINE_STATES: readonly NamedState[] = [
  {
    id: 'list-open',
    name: 'List open',
    description:
      'Pressing the field or the Down arrow opens the list under it; typing narrows the rows to the names that hold the words.',
    sample: (
      <SampleList>
        <div className={OPTION_CLASS}>
          <Dot color="blue" />
          General
        </div>
        <div className={OPTION_CLASS}>
          <Dot color="orange" />
          Studio
        </div>
        <div className={OPTION_CLASS}>
          <Dot color="purple" />
          Errands
        </div>
      </SampleList>
    ),
  },
  {
    id: 'create-row',
    name: 'Create row',
    description:
      'A name that is no category\'s yet adds a last row, Create "Health"; Enter or a press makes it and switches to it in one step.',
    sample: (
      <SampleList>
        <div className={CREATE_OPTION_CLASS}>
          <span>+</span>Create "Health"
        </div>
      </SampleList>
    ),
  },
  {
    id: 'create-beside-matches',
    name: 'Create row beside matches',
    description:
      'The row is offered while other names match too, so that a short name such as Work never stands in the way of a longer one.',
    sample: (
      <SampleList>
        <div className={OPTION_CLASS}>
          <Dot color="purple" />
          Errands
        </div>
        <div className={CREATE_OPTION_CLASS}>
          <span>+</span>Create "Err"
        </div>
      </SampleList>
    ),
  },
  {
    id: 'no-create-for-existing',
    name: 'No Create row for an existing name',
    description:
      'Typing a name that exists, in any case, shows that category and no Create row, so a duplicate cannot be made.',
    sample: (
      <SampleList>
        <div className={OPTION_CLASS}>
          <Dot color="orange" />
          Studio
        </div>
      </SampleList>
    ),
  },
  {
    id: 'name-too-long',
    name: 'Name over the limit',
    description:
      'A name over 30 characters is no row at all, and a line under the field says the limit in words.',
    sample: (
      <p className={COMBOBOX_HINT_CLASS}>A name has at most 30 characters.</p>
    ),
  },
  ...SHARED_STATES,
]

/** The states of the picker footer: the shared ones, the footer row, the manager and its rows. */
export const PICKER_FOOTER_STATES: readonly NamedState[] = [
  {
    id: 'footer-row',
    name: 'Footer row',
    description:
      'After the categories, a thin line and a last row, Manage categories…, which opens the manager and is never the picked value.',
    sample: (
      <SampleList>
        <div className={OPTION_CLASS}>
          <Dot color="orange" />
          Studio
          <CheckIcon className="ml-auto size-4" />
        </div>
        <div className="mx-1 my-1 h-px bg-white/10" />
        <div className="flex min-h-11 items-center gap-2 rounded-md px-3 text-sm text-neutral-200">
          Manage categories…
        </div>
      </SampleList>
    ),
  },
  {
    id: 'manager-open',
    name: 'Manager open',
    description:
      'A modal dialog with a field and Add, and a row for each category with its entry count, Rename and Delete; Escape closes it and the focus returns to the picker.',
    sample: <SampleManager />,
  },
  {
    id: 'row-default',
    name: 'Default row',
    description:
      "The default category has a Rename button and no Delete button, since a deleted category's entries need somewhere to go.",
    sample: <SampleViewRow color="blue" count={7} isDefault name="General" />,
  },
  {
    id: 'row-rename',
    name: 'Row being renamed',
    description:
      'Rename turns the row into a field with five colour buttons, each named by its colour, and Save and Cancel; Enter saves and Escape cancels.',
    sample: <SampleRenameRow />,
  },
  {
    id: 'row-delete',
    name: 'Delete asks first',
    description:
      'Delete turns the row into a question that leads with what survives: the category is removed and its entries move to General. The focus is on Cancel.',
    sample: <SampleDeleteRow />,
  },
  ...SHARED_STATES,
]
