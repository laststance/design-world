import type { ReactElement, ReactNode } from 'react'

import { OptionMark } from '../shared/OptionMark.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import type { ActionItem } from './action-list-model.ts'
import {
  GROUP_CLASS,
  GROUP_LABEL_CLASS,
  LIST_CLASS,
  PINNED_ITEM_CLASS,
  PINNED_ITEM_SHAPE_CLASS,
} from './class-names.ts'
import { ItemFace } from './ItemFace.tsx'

/** The command the samples show: a picture, a label, a description and a shortcut. */
const RENAME: ActionItem = {
  id: 'rename',
  label: 'Rename',
  icon: 'pencil',
  description: 'Changes the name',
  trailing: 'F2',
}

/** What {@link ItemSample} draws. */
interface ItemSampleProps {
  /** The pinned look of the item: a key of {@link PINNED_ITEM_CLASS}. */
  readonly pinned: keyof typeof PINNED_ITEM_CLASS
  /** The item to draw. */
  readonly item: ActionItem
  /** What stands before the picture. */
  readonly mark?: ReactNode
}

/**
 * One item held still in a state: the real item's shape and face, with the state held on by plain classes instead of by
 * the pointer, the keyboard or the item's attributes.
 *
 * @param props - The pinned look, the item and the mark.
 * @returns The sample.
 */
function ItemSample({ pinned, item, mark }: ItemSampleProps): ReactElement {
  return (
    <div className={`${PINNED_ITEM_SHAPE_CLASS} ${PINNED_ITEM_CLASS[pinned]}`}>
      <ItemFace item={item} mark={mark} />
    </div>
  )
}

/** What {@link ListSample} draws. */
interface ListSampleProps {
  /** The items and groups of the sample. */
  readonly children: ReactNode
}

/**
 * A few items on the action list's surface, held still in the state key.
 *
 * @param props - The items.
 * @returns The sample.
 */
function ListSample({ children }: ListSampleProps): ReactElement {
  return <div className={LIST_CLASS}>{children}</div>
}

/**
 * The states of the action list, named. The list above shows each of them as it is used; the key under it holds each still
 * beside its name and a sentence.
 */
export const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'rest',
    name: 'Command at rest',
    description:
      'A picture leads, the label follows with a line of description under it, and a shortcut or a note stands at the end.',
    sample: (
      <ListSample>
        <ItemSample item={RENAME} pinned="rest" />
      </ListSample>
    ),
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over an item: its surface gets lighter. A touch screen has no hover.',
    sample: (
      <ListSample>
        <ItemSample item={RENAME} pinned="hover" />
      </ListSample>
    ),
  },
  {
    id: 'focus',
    name: 'Keyboard focus',
    description:
      'In the commands every item is a button with its own Tab stop; in the choice lists one Tab stop and the arrows move. A white outline stands inside the item.',
    sample: (
      <ListSample>
        <ItemSample item={RENAME} pinned="focus" />
      </ListSample>
    ),
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'While a finger or a mouse button is down on an item, its surface is a step lighter still.',
    sample: (
      <ListSample>
        <ItemSample item={RENAME} pinned="press" />
      </ListSample>
    ),
  },
  {
    id: 'chosen',
    name: 'Chosen: one choice',
    description:
      'In the one-choice list the chosen item has a lighter surface and a check, and says aria-selected. Pressing another moves the choice.',
    sample: (
      <ListSample>
        <ItemSample
          item={{
            id: 'board',
            label: 'Board',
            icon: 'board',
            description: 'By status',
          }}
          mark={<OptionMark isSelected kind="check" />}
          pinned="selected"
        />
      </ListSample>
    ),
  },
  {
    id: 'several',
    name: 'Chosen: several choices',
    description:
      'In the several-choices list every item has a box, filled when chosen, and a press flips one without touching the others.',
    sample: (
      <ListSample>
        <ItemSample
          item={{ id: 'owner', label: 'Owner', icon: 'owner' }}
          mark={<OptionMark isSelected kind="box" />}
          pinned="selected"
        />
        <ItemSample
          item={{ id: 'labels', label: 'Labels', icon: 'labels' }}
          mark={<OptionMark isSelected={false} kind="box" />}
          pinned="rest"
        />
      </ListSample>
    ),
  },
  {
    id: 'disabled',
    name: 'Item off',
    description:
      'An item that cannot run is dim and says aria-disabled, with the reason in its description. The keyboard still reaches it, and pressing it says why it is off.',
    sample: (
      <ListSample>
        <ItemSample
          item={{
            id: 'export',
            label: 'Export',
            icon: 'export',
            description: 'Team plan only',
          }}
          pinned="disabled"
        />
      </ListSample>
    ),
  },
  {
    id: 'loading',
    name: 'Item at work',
    description:
      'Sync now swaps its picture for a spinner and says it is syncing. It stays in place and takes no second press until it is done.',
    sample: (
      <ListSample>
        <ItemSample
          item={{
            id: 'sync',
            label: 'Syncing…',
            icon: 'refresh',
            description: 'This takes a moment',
            isLoading: true,
          }}
          pinned="rest"
        />
      </ListSample>
    ),
  },
  {
    id: 'danger',
    name: 'Item that destroys',
    description:
      'The command that cannot be undone is written in rose and sits last, in a group of its own under a line.',
    sample: (
      <ListSample>
        <ItemSample
          item={{
            id: 'delete',
            label: 'Delete',
            icon: 'trash',
            description: 'Cannot be undone',
            isDanger: true,
          }}
          pinned="danger"
        />
      </ListSample>
    ),
  },
  {
    id: 'groups',
    name: 'Groups and a divider',
    description:
      'A heading names each group and a line sets one group off from the next, so a long list reads in parts.',
    sample: (
      <ListSample>
        <div className={GROUP_CLASS}>
          <div className={GROUP_LABEL_CLASS}>Project</div>
          <ItemSample
            item={{ id: 'copy', label: 'Duplicate', icon: 'copy' }}
            pinned="rest"
          />
        </div>
        <div className={GROUP_CLASS}>
          <div className={GROUP_LABEL_CLASS}>Danger zone</div>
          <ItemSample
            item={{ id: 'archive', label: 'Archive', icon: 'archive' }}
            pinned="rest"
          />
        </div>
      </ListSample>
    ),
  },
]

/** The sentence under the States heading: what the key is of, and where the live list is. */
export const STATES_INTRO =
  'Every state of the action list, held still and named. Use the list above to see each one as it happens.'
