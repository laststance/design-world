import type { ReactElement, ReactNode } from 'react'

import { ChevronDownIcon } from '../shared/popup-icons.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  PINNED_PULL_DOWN_CLASS,
  PINNED_PULL_DOWN_POPUP_CLASS,
  PULL_DOWN_CLASS,
  PULL_DOWN_ITEM_CLASS,
  PULL_DOWN_SHAPE_CLASS,
} from './class-names.ts'

/** What {@link ButtonSample} draws. */
interface ButtonSampleProps {
  /** The pinned look of the button: a key of {@link PINNED_PULL_DOWN_CLASS}; none for the disabled look an attribute holds. */
  readonly pinned?: keyof typeof PINNED_PULL_DOWN_CLASS
}

/**
 * The pull-down button pinned in one state: the same shape, label and chevron as the real button, with the state held
 * on by plain classes, or by the same attribute for the disabled look, instead of by the pointer, the keyboard or the
 * open menu. The label is always New: it never changes, which is what makes the button a pull-down button.
 *
 * @param props - The pinned look.
 * @returns The sample.
 */
function ButtonSample({ pinned }: ButtonSampleProps): ReactElement {
  return (
    <span
      className={
        pinned === undefined
          ? PULL_DOWN_CLASS
          : `${PULL_DOWN_SHAPE_CLASS} ${PINNED_PULL_DOWN_CLASS[pinned]}`
      }
      data-disabled={pinned === undefined ? '' : undefined}
    >
      New
      <ChevronDownIcon className="size-3" />
    </span>
  )
}

/**
 * A menu popup held still in the state key: its surface around the commands it is given.
 *
 * @param props - The commands.
 * @returns The sample.
 */
function PopupSample({
  children,
}: {
  readonly children: ReactNode
}): ReactElement {
  return <div className={PINNED_PULL_DOWN_POPUP_CLASS}>{children}</div>
}

/**
 * The states of the pull-down button, named. The window above shows each of them as it is used; the key under it holds
 * each still beside its name and a sentence.
 */
export const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'rest',
    name: 'Rest',
    description:
      'A button with a fixed label and a small arrow. The label says what the commands are for, not which one ran last.',
    sample: <ButtonSample pinned="rest" />,
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over the button: its surface gets lighter. A touch screen has no hover.',
    sample: <ButtonSample pinned="hover" />,
  },
  {
    id: 'focus',
    name: 'Keyboard focus',
    description:
      'Tab onto the button: a white outline stands off its edge. Enter, Space or the Down arrow opens the menu.',
    sample: <ButtonSample pinned="focus" />,
  },
  {
    id: 'open',
    name: 'Menu open',
    description:
      'The button stays lit while its menu is open, and the menu hangs under it with its first command highlighted.',
    sample: <ButtonSample pinned="open" />,
  },
  {
    id: 'highlighted',
    name: 'Command highlighted',
    description:
      'The arrow keys, a typed letter or the pointer fill one command with the accent colour and draw an outline inside it.',
    sample: (
      <PopupSample>
        <div className={PULL_DOWN_ITEM_CLASS} data-highlighted="">
          New File
        </div>
        <div className={PULL_DOWN_ITEM_CLASS}>New Folder</div>
      </PopupSample>
    ),
  },
  {
    id: 'command-off',
    name: 'Command off',
    description:
      'A command that cannot run now is dim and cannot be chosen. The arrow keys still stop on it, so people know it exists and is off.',
    sample: (
      <PopupSample>
        <div
          aria-disabled="true"
          className={PULL_DOWN_ITEM_CLASS}
          data-disabled=""
        >
          Import
        </div>
      </PopupSample>
    ),
  },
  {
    id: 'after-command',
    name: 'After a command',
    description:
      'The menu closes, the command runs and the button says New just as before. A pop-up button would now show the choice; a pull-down button never does.',
    sample: <ButtonSample pinned="rest" />,
  },
  {
    id: 'disabled',
    name: 'Button off',
    description:
      'While the folder is locked the button is dim with a dashed edge and takes no focus. Unlock the folder to use it again.',
    sample: <ButtonSample />,
  },
  {
    id: 'empty',
    name: 'Empty folder',
    description:
      'Before any command has run the list shows a dashed box that says where to start.',
    sample: (
      <p className="rounded-lg border border-dashed border-white/25 px-3 py-4 text-center text-[13px] text-neutral-300">
        This folder is empty.
      </p>
    ),
  },
  {
    id: 'touch',
    name: 'Touch',
    description:
      'On a touch screen the button and every command are at least 44 px tall, and a tap outside the menu closes it.',
    sample: (
      <PopupSample>
        <div className={`${PULL_DOWN_ITEM_CLASS} h-11`}>New File</div>
      </PopupSample>
    ),
  },
]

/** The sentence under the States heading: what the key is of, and where the live thing is. */
export const STATES_INTRO =
  'Every state of the pull-down button, held still and named. Use the window above to see each one as it happens.'
