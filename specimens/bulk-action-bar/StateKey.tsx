import { memo } from 'react'
import type { ReactElement } from 'react'

import { CheckIcon } from '../shared/popup-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  BAR_NOTE_CLASS,
  COUNT_CLASS,
  DANGER_CLASS,
  EMPTY_CLASS,
  MARK_CLASS,
  PINNED_ACTION_CLASS,
  PINNED_CHECKBOX_CLASS,
  SAMPLE_ACTION_CLASS,
  SAMPLE_BAR_CLASS,
  SAMPLE_CHECKBOX_CLASS,
  SAMPLE_QUIET_OFF_CLASS,
} from './class-names.ts'
import { DashIcon } from './pack-icons.tsx'

/** What {@link SampleCheckbox} draws. */
interface SampleCheckboxProps {
  /** The pinned look: a key of {@link PINNED_CHECKBOX_CLASS}. */
  readonly pinned: keyof typeof PINNED_CHECKBOX_CLASS
  /** The mark inside: a tick, a dash for a mixed selection, or nothing for an empty box. */
  readonly mark?: 'tick' | 'dash'
}

/**
 * A check box pinned in one state, for the state key: the same face as a real one, with the state held on by plain
 * classes instead of by the pointer, the keyboard or the selection.
 *
 * @param props - The pinned look and the mark.
 * @returns The sample check box.
 *
 * @example
 * ```tsx
 * <SampleCheckbox mark="tick" pinned="checked" />
 * ```
 */
export function SampleCheckbox({
  pinned,
  mark,
}: SampleCheckboxProps): ReactElement {
  return (
    <span
      className={`${SAMPLE_CHECKBOX_CLASS} ${PINNED_CHECKBOX_CLASS[pinned]}`}
    >
      {mark === undefined ? null : (
        <span className={MARK_CLASS}>
          {mark === 'dash' ? <DashIcon /> : <CheckIcon className="size-3.5" />}
        </span>
      )}
    </span>
  )
}

/** What {@link SampleAction} draws. */
interface SampleActionProps {
  /** The words of the action. */
  readonly label: string
  /** The pinned look: a key of {@link PINNED_ACTION_CLASS}. */
  readonly pinned: keyof typeof PINNED_ACTION_CLASS
  /** Whether the action is the destructive one, which has a red border. */
  readonly isDanger?: boolean
}

/**
 * An action of the bar pinned in one state, for the state key.
 *
 * @param props - The words, the pinned look and whether it is the destructive action.
 * @returns The sample action.
 *
 * @example
 * ```tsx
 * <SampleAction label="Archive" pinned="rest" />
 * ```
 */
export function SampleAction({
  label,
  pinned,
  isDanger = false,
}: SampleActionProps): ReactElement {
  return (
    <span
      className={`${SAMPLE_ACTION_CLASS} ${PINNED_ACTION_CLASS[pinned]} ${isDanger ? DANGER_CLASS : ''}`}
    >
      {label}
    </span>
  )
}

/**
 * The states of the bulk action bar and its list, named. The list above is the real thing; here each state is held
 * still beside its name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'checkbox-rest',
    name: 'Check box at rest',
    description:
      'An empty box: the parcel is not ticked, and no bar is showing.',
    sample: <SampleCheckbox pinned="rest" />,
  },
  {
    id: 'checkbox-hover',
    name: 'Hover',
    description:
      'The pointer is over the check box: its border turns white. A touch screen has no hover.',
    sample: <SampleCheckbox pinned="hover" />,
  },
  {
    id: 'checkbox-focus',
    name: 'Focus',
    description:
      'The keyboard is on the check box: a white outline stands off it, and Space ticks it.',
    sample: <SampleCheckbox pinned="focus" />,
  },
  {
    id: 'checkbox-checked',
    name: 'Ticked row',
    description:
      'A ticked box is white with a tick, and its row turns lighter. The bar says how many rows are ticked.',
    sample: <SampleCheckbox mark="tick" pinned="checked" />,
  },
  {
    id: 'checkbox-mixed',
    name: 'Mixed header box',
    description:
      'The check box of the header shows a dash while only some rows are ticked, and ticks every row when it is pressed.',
    sample: <SampleCheckbox mark="dash" pinned="checked" />,
  },
  {
    id: 'bar-actions',
    name: 'Bar with actions',
    description:
      'The count, the actions that apply to every ticked row and a Clear button that unticks them all.',
    sample: (
      <div className={SAMPLE_BAR_CLASS}>
        <p className={COUNT_CLASS}>2 selected</p>
        <SampleAction label="Archive" pinned="rest" />
        <SampleAction label="Clear" pinned="rest" />
      </div>
    ),
  },
  {
    id: 'action-hover',
    name: 'Action hover',
    description: 'The pointer is over an action of the bar: it turns lighter.',
    sample: <SampleAction label="Archive" pinned="hover" />,
  },
  {
    id: 'action-focus',
    name: 'Action focus',
    description:
      'The keyboard is on an action: a white outline stands off it. Tab goes from the table to the bar and back.',
    sample: <SampleAction label="Archive" pinned="focus" />,
  },
  {
    id: 'action-press',
    name: 'Action press',
    description:
      'A mouse button or a finger is down on an action: it turns a little darker.',
    sample: <SampleAction label="Archive" pinned="press" />,
  },
  {
    id: 'action-off',
    name: 'Action that is off',
    description:
      'Move has a dashed border while a held parcel is ticked, and a sentence in the bar says why. The keyboard can still reach it.',
    sample: (
      <div className="flex flex-col gap-1">
        <SampleAction label="Move" pinned="off" />
        <p className={BAR_NOTE_CLASS}>Move is off. Held parcels cannot move.</p>
      </div>
    ),
  },
  {
    id: 'bar-confirm',
    name: 'Delete asks again',
    description:
      'Delete turns the bar into a question with Cancel and Delete. The focus goes to Cancel, the safe answer.',
    sample: (
      <div className={SAMPLE_BAR_CLASS}>
        <p className={COUNT_CLASS}>Delete 2 parcels?</p>
        <SampleAction label="Cancel" pinned="rest" />
        <SampleAction isDanger label="Delete 2" pinned="rest" />
      </div>
    ),
  },
  {
    id: 'row-action-off',
    name: 'Row action while the bar shows',
    description:
      'Each row has its own Details button, which is off while the bar is showing, so that one row is not acted on by mistake.',
    sample: <span className={SAMPLE_QUIET_OFF_CLASS}>Details</span>,
  },
  {
    id: 'empty-list',
    name: 'Empty list',
    description:
      'After every parcel is deleted the table gives way to a dashed box that says so, and the Reset the list button brings them back.',
    sample: <p className={EMPTY_CLASS}>No parcels left.</p>,
  },
]

/**
 * The key of the list's states: a list with a pinned sample of each state beside its name and a sentence. The list
 * above it is the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: the list re-renders on every tick and leaves the key
 * alone.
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
      intro="Every state of the list and its bar, held still and named. Use the list above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
