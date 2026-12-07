import type { ReactElement, ReactNode } from 'react'

import {
  MENU_DESTRUCTIVE_ITEM_CLASS,
  MENU_ITEM_CLASS,
  MENU_MARK_CLASS,
  MENU_SEPARATOR_CLASS,
  MENU_TRIGGER_ICON_LAST_CLASS,
  MENU_TRIGGER_SHAPE_CLASS,
  PINNED_MENU_POPUP_CLASS,
  PINNED_MENU_TRIGGER_CLASS,
} from '../shared/popup-class-names.ts'
import { CheckIcon, ChevronDownIcon } from '../shared/popup-icons.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

/** What {@link TriggerSample} draws. */
interface TriggerSampleProps {
  /** The pinned look of the button: a key of {@link PINNED_MENU_TRIGGER_CLASS}. */
  readonly pinned: keyof typeof PINNED_MENU_TRIGGER_CLASS
}

/**
 * The menu's button pinned in one state: the same shape and words as the real button, with the state held on by plain
 * classes instead of by the pointer, the keyboard or the open menu.
 *
 * @param props - The pinned look.
 * @returns The sample.
 */
function TriggerSample({ pinned }: TriggerSampleProps): ReactElement {
  return (
    <span
      className={`${MENU_TRIGGER_SHAPE_CLASS} ${MENU_TRIGGER_ICON_LAST_CLASS} ${PINNED_MENU_TRIGGER_CLASS[pinned]}`}
    >
      Options
      <ChevronDownIcon />
    </span>
  )
}

/** What {@link PopupSample} draws. */
interface PopupSampleProps {
  /** The items of the popup, each a real item's classes with its state held on by the same attribute. */
  readonly children: ReactNode
}

/**
 * A menu's popup held still in the state key: its surface around the items it is given.
 *
 * @param props - The items.
 * @returns The sample.
 */
function PopupSample({ children }: PopupSampleProps): ReactElement {
  // The sample's surface is 14px round so that its 8px items, 5px in, stay inside its corners; the `!` outranks the shared 12px
  return (
    <div className={`${PINNED_MENU_POPUP_CLASS} rounded-[14px]!`}>
      {children}
    </div>
  )
}

/**
 * The states of the dropdown menu, named. The menu above shows each of them as it is used; the key under it holds each
 * still beside its name and a sentence. A look that a Base UI part marks with a data attribute is held on by the same
 * attribute here, so the sample and the real item cannot drift apart.
 */
export const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'closed',
    name: 'Closed',
    description:
      'Only the button shows, with a chevron that says it opens something. The choices are not in the page yet.',
    sample: <TriggerSample pinned="rest" />,
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over the button: its surface gets lighter. A touch screen has no hover.',
    sample: <TriggerSample pinned="hover" />,
  },
  {
    id: 'focus',
    name: 'Keyboard focus',
    description:
      'Tab onto the button: a white outline stands off its edge. Enter, Space or the Down arrow opens the menu.',
    sample: <TriggerSample pinned="focus" />,
  },
  {
    id: 'open',
    name: 'Open',
    description:
      'The button stays lit while its menu is open and says aria-expanded. The first item has the focus.',
    sample: <TriggerSample pinned="open" />,
  },
  {
    id: 'highlighted',
    name: 'Item highlighted',
    description:
      'The arrow keys, a typed letter or the pointer move the highlight. It lightens the row and draws an outline inside it.',
    sample: (
      <PopupSample>
        <div className={MENU_ITEM_CLASS} data-highlighted="">
          Rename
        </div>
        <div className={MENU_ITEM_CLASS}>Duplicate</div>
      </PopupSample>
    ),
  },
  {
    id: 'disabled',
    name: 'Item disabled',
    description:
      'An item that cannot be used yet is dim and cannot be chosen. The arrow keys still stop on it, so a keyboard reader learns that it exists and is off.',
    sample: (
      <PopupSample>
        <div className={MENU_ITEM_CLASS}>Duplicate</div>
        <div aria-disabled="true" className={MENU_ITEM_CLASS} data-disabled="">
          Move to
        </div>
      </PopupSample>
    ),
  },
  {
    id: 'checked',
    name: 'Item ticked',
    description:
      'A checkbox or a radio item shows a mark and keeps the menu open, so that several settings can be changed in one visit.',
    sample: (
      <PopupSample>
        <div className={MENU_ITEM_CLASS} data-checked="">
          <span className={MENU_MARK_CLASS}>
            <CheckIcon />
          </span>
          Hidden files
        </div>
        <div className={MENU_ITEM_CLASS}>
          <span className={MENU_MARK_CLASS} />
          Sort by name
        </div>
      </PopupSample>
    ),
  },
  {
    id: 'destructive',
    name: 'Item that destroys',
    description:
      'The one choice that cannot be undone is written in rose, comes last and sits under a separator.',
    sample: (
      <PopupSample>
        <div className={MENU_SEPARATOR_CLASS} />
        <div className={MENU_DESTRUCTIVE_ITEM_CLASS}>Delete</div>
      </PopupSample>
    ),
  },
  {
    id: 'after-choice',
    name: 'After a choice',
    description:
      'The menu closes and the focus returns to the button. The status line under the menu says what was chosen.',
    sample: <TriggerSample pinned="focus" />,
  },
  {
    id: 'touch',
    name: 'Touch',
    description:
      'On a touch screen every item is at least 44 px tall, and a tap outside the menu closes it.',
    sample: (
      <PopupSample>
        <div className={`${MENU_ITEM_CLASS} h-11`}>Rename</div>
      </PopupSample>
    ),
  },
]

/** The sentence under the States heading: what the key is of, and where the live thing is. */
export const STATES_INTRO =
  'Every state of the menu, held still and named. Use the menu above to see each one as it happens.'
