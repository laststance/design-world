import type { ReactElement } from 'react'

import {
  MENU_GROUP_LABEL_CLASS,
  MENU_MARK_CLASS,
  MENU_SEPARATOR_CLASS,
  MENU_SHORTCUT_CLASS,
  MENU_TRIGGER_ICON_LAST_CLASS,
  MENU_TRIGGER_SHAPE_CLASS,
  PINNED_MENU_TRIGGER_CLASS,
} from '../shared/popup-class-names.ts'
import { CheckIcon, ChevronDownIcon } from '../shared/popup-icons.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  SAMPLE_POPUP_CLASS,
  SAMPLE_ROW_CLASS,
  SAMPLE_ROW_LOOK_CLASS,
} from './class-names.ts'
import { ChevronRightIcon } from './icons.tsx'

/** One row of a sample menu: an item in one of its looks, a group label or a separator. */
type SampleRow =
  | {
      readonly look: keyof typeof SAMPLE_ROW_LOOK_CLASS
      readonly label: string
      /** The shortcut hint at the end of the row. */
      readonly shortcut?: string
      /** `check` draws a check in the mark place, `blank` keeps the place empty so that the words line up. */
      readonly mark?: 'check' | 'blank'
      /** Whether the row opens a submenu, which a chevron says. */
      readonly isSubmenu?: boolean
    }
  | { readonly look: 'group'; readonly label: string }
  | { readonly look: 'separator' }

/** What {@link MenuSample} draws. */
interface MenuSampleProps {
  /** The button above the menu, pinned in one of its states, or none. */
  readonly button?: keyof typeof PINNED_MENU_TRIGGER_CLASS
  /** The rows of the menu, from the top. */
  readonly rows: readonly SampleRow[]
}

/**
 * A menu held still in the state key: the optional button above it in one state, and the popup with its rows, each a real
 * item's shape with its state held on by plain classes instead of by the pointer, the keyboard or Base UI's attributes.
 *
 * @param props - The button's state and the rows.
 * @returns The sample.
 */
function MenuSample({ button, rows }: MenuSampleProps): ReactElement {
  return (
    <div className="flex flex-col items-start gap-1.5">
      {button === undefined ? null : (
        <span
          className={`${MENU_TRIGGER_SHAPE_CLASS} ${MENU_TRIGGER_ICON_LAST_CLASS} ${PINNED_MENU_TRIGGER_CLASS[button]}`}
        >
          Edit
          <ChevronDownIcon />
        </span>
      )}
      {rows.length === 0 ? null : (
        <div className={SAMPLE_POPUP_CLASS}>
          {rows.map((row, index) => {
            // A separator is a thin line, a group label is small quiet text
            if (row.look === 'separator') {
              return <div className={MENU_SEPARATOR_CLASS} key={index} />
            }
            // A group label is small quiet text
            if (row.look === 'group') {
              return (
                <div className={MENU_GROUP_LABEL_CLASS} key={index}>
                  {row.label}
                </div>
              )
            }
            return (
              <div
                className={`${SAMPLE_ROW_CLASS} ${SAMPLE_ROW_LOOK_CLASS[row.look]}`}
                key={index}
              >
                {row.mark === undefined ? null : (
                  <span className={MENU_MARK_CLASS}>
                    {row.mark === 'check' ? <CheckIcon /> : null}
                  </span>
                )}
                {row.label}
                {row.shortcut === undefined ? null : (
                  <span className={MENU_SHORTCUT_CLASS}>{row.shortcut}</span>
                )}
                {row.isSubmenu === true ? <ChevronRightIcon /> : null}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

/**
 * The states of the menu, named. The menu above shows each of them as it is used; the key under it holds each still beside
 * its name and a sentence.
 */
export const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'closed',
    name: 'Closed',
    description:
      'Only the button shows, with a chevron that says it opens something. The commands are not in the page yet.',
    sample: <MenuSample button="rest" rows={[]} />,
  },
  {
    id: 'open',
    name: 'Open',
    description:
      'The button stays lit while its menu is open, and the menu stands under it with its commands in a column. The first item that can be chosen takes the focus.',
    sample: (
      <MenuSample
        button="open"
        rows={[
          { look: 'plain', label: 'Cut', shortcut: 'Ctrl+X' },
          { look: 'plain', label: 'Copy', shortcut: 'Ctrl+C' },
        ]}
      />
    ),
  },
  {
    id: 'highlighted',
    name: 'Item highlighted',
    description:
      'The arrow keys, a typed letter or the pointer move the highlight: the row lightens and an outline stands inside it.',
    sample: (
      <MenuSample
        rows={[
          { look: 'plain', label: 'Cut', shortcut: 'Ctrl+X' },
          { look: 'highlighted', label: 'Copy', shortcut: 'Ctrl+C' },
        ]}
      />
    ),
  },
  {
    id: 'shortcut',
    name: 'Shortcut hint',
    description:
      'The keys that do the same thing without the menu stand at the end of the row. They are a hint: the item is what runs.',
    sample: (
      <MenuSample
        rows={[{ look: 'plain', label: 'Undo', shortcut: 'Ctrl+Z' }]}
      />
    ),
  },
  {
    id: 'off',
    name: 'Item off',
    description:
      'A command the note cannot take yet is dim and says aria-disabled. It stays in the menu, and the arrow keys still stop on it.',
    sample: (
      <MenuSample
        rows={[
          { look: 'plain', label: 'Copy' },
          { look: 'off', label: 'Paste', shortcut: 'Ctrl+V' },
        ]}
      />
    ),
  },
  {
    id: 'submenu',
    name: 'Submenu',
    description:
      'An item with a chevron opens a second menu beside the menu. The Right arrow or a hover opens it, and the Left arrow or Escape closes it and gives the focus back to the item.',
    sample: (
      <MenuSample
        rows={[
          { look: 'highlighted', label: 'Find', isSubmenu: true },
          { look: 'plain', label: 'Text size', isSubmenu: true },
        ]}
      />
    ),
  },
  {
    id: 'ticked',
    name: 'Item ticked',
    description:
      'A checkbox item or a radio item shows a mark and keeps the menu open, so that several settings can be changed in one visit.',
    sample: (
      <MenuSample
        rows={[
          { look: 'plain', label: 'Word wrap', mark: 'check' },
          { look: 'plain', label: 'Small', mark: 'blank' },
          { look: 'plain', label: 'Medium', mark: 'check' },
        ]}
      />
    ),
  },
  {
    id: 'group',
    name: 'Group and separator',
    description:
      'A line splits one group of items from the next, and a small label can name a group. Neither takes the focus.',
    sample: (
      <MenuSample
        rows={[
          { look: 'group', label: 'Text size' },
          { look: 'plain', label: 'Small', mark: 'blank' },
          { look: 'separator' },
          { look: 'plain', label: 'Word wrap', mark: 'check' },
        ]}
      />
    ),
  },
  {
    id: 'danger',
    name: 'Item that destroys',
    description:
      'The one command that wipes something is written in rose, comes last and sits under a separator.',
    sample: (
      <MenuSample
        rows={[{ look: 'separator' }, { look: 'danger', label: 'Clear note' }]}
      />
    ),
  },
  {
    id: 'typeahead',
    name: 'Typed letter',
    description:
      'A letter typed in the open menu moves the highlight to the next item that starts with it. Typing C lands on Cut, and a second C moves on to Copy.',
    sample: (
      <MenuSample
        rows={[
          { look: 'highlighted', label: 'Cut' },
          { look: 'plain', label: 'Copy' },
        ]}
      />
    ),
  },
  {
    id: 'after-choice',
    name: 'After a choice',
    description:
      'The menu closes and the focus returns to the button. The status line under the note says what was chosen.',
    sample: <MenuSample button="focus" rows={[]} />,
  },
]

/** The sentence under the States heading: what the key is of, and where the live menu is. */
export const STATES_INTRO =
  'Every state of the menu, held still and named. Use the menu above to see each one as it happens.'
