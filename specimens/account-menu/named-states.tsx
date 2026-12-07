import type { ReactElement, ReactNode } from 'react'

import {
  MENU_ITEM_CLASS,
  MENU_SEPARATOR_CLASS,
  PINNED_MENU_POPUP_CLASS,
} from '../shared/popup-class-names.ts'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { PERSON } from './account-model.ts'
import {
  AVATAR_CLASS,
  AVATAR_SHAPE_CLASS,
  HEADER_CLASS,
  HEADER_EMAIL_CLASS,
  HEADER_NAME_CLASS,
  PINNED_AVATAR_CLASS,
  SIGN_IN_CLASS,
} from './class-names.ts'

/** What {@link AvatarSample} draws. */
interface AvatarSampleProps {
  /** The pinned look of the avatar: a key of {@link PINNED_AVATAR_CLASS}; none for the open look an attribute holds. */
  readonly pinned?: keyof typeof PINNED_AVATAR_CLASS
}

/**
 * The avatar pinned in one state: the same shape and initials as the real button, with the state held on by plain
 * classes, or by the same attribute for the open look, instead of by the pointer, the keyboard or the open menu.
 *
 * @param props - The pinned look.
 * @returns The sample.
 */
function AvatarSample({ pinned }: AvatarSampleProps): ReactElement {
  return (
    <span
      className={
        pinned === undefined
          ? AVATAR_CLASS
          : `${AVATAR_SHAPE_CLASS} ${PINNED_AVATAR_CLASS[pinned]}`
      }
      data-popup-open={pinned === undefined ? '' : undefined}
    >
      {PERSON.initials}
    </span>
  )
}

/**
 * A menu popup held still in the state key: its surface around the parts it is given.
 *
 * @param props - The parts.
 * @returns The sample.
 */
function PopupSample({
  children,
}: {
  readonly children: ReactNode
}): ReactElement {
  // The 8px items stand 5px in, so the sample's corner is 14px: the items' corner plus the room, over the shared 12px
  return (
    <div className={`${PINNED_MENU_POPUP_CLASS} rounded-[14px]!`}>
      {children}
    </div>
  )
}

/**
 * The states of the account menu, named. The sample app above shows each of them as it is used; the key under it holds
 * each still beside its name and a sentence.
 */
export const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'rest',
    name: 'Rest',
    description:
      'A round button with the initials of the signed-in person at the end of the top bar. Its name says whose account it is.',
    sample: <AvatarSample pinned="rest" />,
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over the avatar: its edge gets brighter, and nothing opens. The menu opens on a click, because a finger has no hover.',
    sample: <AvatarSample pinned="hover" />,
  },
  {
    id: 'focus',
    name: 'Keyboard focus',
    description:
      'Tab onto the avatar: a white outline stands off its edge. Enter, Space or the Down arrow opens the menu.',
    sample: <AvatarSample pinned="focus" />,
  },
  {
    id: 'open',
    name: 'Open',
    description:
      "A white ring with a gap rings the avatar while its menu hangs from it, lined up with the avatar's right edge.",
    sample: <AvatarSample />,
  },
  {
    id: 'header',
    name: 'Header',
    description:
      'The first thing in the panel says who is signed in: a name and an address as plain text. It is not an item, so no key stops on it.',
    sample: (
      <PopupSample>
        <div className={HEADER_CLASS}>
          <span className={HEADER_NAME_CLASS}>{PERSON.name}</span>
          <span className={HEADER_EMAIL_CLASS}>{PERSON.email}</span>
        </div>
        <div className={MENU_SEPARATOR_CLASS} />
        <div className={MENU_ITEM_CLASS}>Profile</div>
      </PopupSample>
    ),
  },
  {
    id: 'highlighted',
    name: 'Item highlighted',
    description:
      'The arrow keys, a typed letter or the pointer move the highlight down the items: Profile, Settings, Help centre, and last Sign out.',
    sample: (
      <PopupSample>
        <div className={MENU_ITEM_CLASS} data-highlighted="">
          Settings
        </div>
        <div className={MENU_ITEM_CLASS}>Sign out</div>
      </PopupSample>
    ),
  },
  {
    id: 'signed-out',
    name: 'Signed out',
    description:
      'After Sign out the avatar is gone and a Sign in button stands where it was. Pressing it brings the avatar back.',
    sample: <span className={SIGN_IN_CLASS}>Sign in</span>,
  },
  {
    id: 'touch',
    name: 'Touch',
    description:
      'On a touch screen the avatar and every item are at least 44 px, and a tap outside the panel closes it.',
    sample: (
      <PopupSample>
        <div className={`${MENU_ITEM_CLASS} h-11`}>Profile</div>
      </PopupSample>
    ),
  },
]

/** The sentence under the States heading: what the key is of, and where the live thing is. */
export const STATES_INTRO =
  'Every state of the account menu, held still and named. Use the sample app above to see each one as it happens.'
