import type { ReactElement } from 'react'

import { MENU_ITEM_CLASS } from '../shared/popup-class-names.ts'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { IconFace, QuickActionFace } from './AppIcon.tsx'
import {
  CARD_LABEL_CLASS,
  CARD_SCREEN_CLASS,
  PINNED_ICON_CLASS,
  PINNED_ICON_SHAPE_CLASS,
  QUICK_ACTION_CLASS,
  SAMPLE_POPUP_CLASS,
  SCREEN_CARD_CLASS,
} from './class-names.ts'
import { NOTES_APP, PLAIN_APP, UPDATING_APP } from './home-screen-model.ts'
import type { HomeApp, QuickAction } from './home-screen-model.ts'

/** What {@link IconSample} draws. */
interface IconSampleProps {
  /** The pinned look of the icon: a key of {@link PINNED_ICON_CLASS}. */
  readonly pinned: keyof typeof PINNED_ICON_CLASS
  /** The app whose icon it is. */
  readonly app: HomeApp
}

/**
 * One icon held still in a state: the real icon's shape and face, with the state held on by plain classes instead of by
 * the pointer, the keyboard or the open menu.
 *
 * @param props - The pinned look and the app.
 * @returns The sample.
 */
function IconSample({ pinned, app }: IconSampleProps): ReactElement {
  return (
    <div className="w-24">
      <div
        className={`${PINNED_ICON_SHAPE_CLASS} ${PINNED_ICON_CLASS[pinned]}`}
      >
        <IconFace app={app} />
      </div>
    </div>
  )
}

/** What {@link MenuSample} draws. */
interface MenuSampleProps {
  /** The shortcuts of the menu, from the top. */
  readonly actions: readonly QuickAction[]
  /** The id of the shortcut that is highlighted, or none. */
  readonly highlightedId?: string
}

/**
 * A quick-action menu held still in the state key: the menu's surface with its shortcuts, one of them highlighted when
 * asked, each drawn as the real shortcut is.
 *
 * @param props - The shortcuts and the highlighted one.
 * @returns The sample.
 */
function MenuSample({ actions, highlightedId }: MenuSampleProps): ReactElement {
  return (
    <div className={SAMPLE_POPUP_CLASS}>
      {actions.map((action) => (
        <div
          className={`${QUICK_ACTION_CLASS} ${action.id === highlightedId ? 'bg-white/10 text-white outline-2 -outline-offset-2 outline-white/70' : ''}`}
          key={action.id}
        >
          <QuickActionFace action={action} />
        </div>
      ))}
    </div>
  )
}

/** The shortcuts of the first app, as the samples list them. */
const NOTES_ACTIONS = NOTES_APP.actions

/**
 * The states of the app shortcut, named. The home screen above shows each of them as it is used; the key under it holds
 * each still beside its name and a sentence.
 */
export const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'closed',
    name: 'Icon at rest',
    description:
      'The icon sits on the home screen with its name under it. The shortcuts are not on the screen until they are asked for.',
    sample: <IconSample app={NOTES_APP} pinned="rest" />,
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over the icon: a lighter surface stands behind it. A touch screen has no hover.',
    sample: <IconSample app={NOTES_APP} pinned="hover" />,
  },
  {
    id: 'focus',
    name: 'Keyboard focus',
    description:
      'Tab onto the icon: a white outline stands off its edge. Enter opens the app; Shift+F10 or the Menu key opens its shortcuts.',
    sample: <IconSample app={NOTES_APP} pinned="focus" />,
  },
  {
    id: 'press',
    name: 'Press and hold',
    description:
      'While a finger or a mouse button is down the icon shrinks a little and its surface darkens. Held for half a second without moving, the press becomes a long press and the menu opens.',
    sample: <IconSample app={NOTES_APP} pinned="press" />,
  },
  {
    id: 'open',
    name: 'Shortcuts open',
    description:
      'The menu stands beside the pointer with three or four shortcuts, and the icon it belongs to stays lit. The first shortcut takes the focus when the keyboard opened it.',
    sample: (
      <div className="flex flex-col gap-2">
        <IconSample app={NOTES_APP} pinned="open" />
        <MenuSample actions={NOTES_ACTIONS.slice(0, 3)} />
      </div>
    ),
  },
  {
    id: 'highlighted',
    name: 'Shortcut highlighted',
    description:
      'The arrow keys, a typed letter or the pointer move the highlight: the row lightens and an outline stands inside it.',
    sample: (
      <MenuSample
        actions={NOTES_ACTIONS.slice(0, 2)}
        highlightedId="new-checklist"
      />
    ),
  },
  {
    id: 'subtitle',
    name: 'Shortcut with a line under it',
    description:
      'A shortcut may carry a quiet line that says where it will land: the last note, the days left.',
    sample: <MenuSample actions={NOTES_ACTIONS.slice(3)} />,
  },
  {
    id: 'after',
    name: 'After a shortcut',
    description:
      'The app opens already inside the action, and the card beside the home screen names that screen. The start screen of the app was skipped.',
    sample: (
      <div className={SCREEN_CARD_CLASS}>
        <p className={CARD_LABEL_CLASS}>Screen now</p>
        <p className={CARD_SCREEN_CLASS}>Sorrelnib: New note</p>
      </div>
    ),
  },
  {
    id: 'none',
    name: 'App with no shortcuts',
    description:
      'An app that offers none has an icon and no menu: a right click or a long press opens nothing, and Enter still opens the app.',
    sample: <IconSample app={PLAIN_APP} pinned="rest" />,
  },
  {
    id: 'disabled',
    name: 'App updating',
    description:
      'An app that is still updating is dim and says Updating. It takes the focus and says aria-disabled, but it opens nothing and offers no shortcuts.',
    sample: <IconSample app={UPDATING_APP} pinned="updating" />,
  },
  {
    id: 'touch',
    name: 'Touch',
    description:
      'Every shortcut is at least 44 px tall on a touch screen, and a tap outside the menu closes it.',
    sample: (
      <div className={SAMPLE_POPUP_CLASS}>
        <div className={`${MENU_ITEM_CLASS} h-11`}>New note</div>
      </div>
    ),
  },
]

/** The sentence under the States heading: what the key is of, and where the live home screen is. */
export const STATES_INTRO =
  'Every state of the app shortcut, held still and named. Use the home screen above to see each one as it happens.'
