import type { ReactElement, ReactNode } from 'react'

import {
  MENU_DESTRUCTIVE_ITEM_CLASS,
  MENU_MARK_CLASS,
  MENU_SEPARATOR_CLASS,
  MENU_SHORTCUT_CLASS,
  PINNED_MENU_POPUP_CLASS,
} from '../shared/popup-class-names.ts'
import { CheckIcon, NextLevelIcon } from '../shared/popup-icons.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  CONTEXT_ITEM_CLASS,
  PINNED_WORD_CLASS,
  REASON_CLASS,
  ROW_FACTS_CLASS,
  ROW_FACT_CLASS,
  SAMPLE_HINT_CLASS,
  SAMPLE_MENU_CLASS,
  SAMPLE_ROW_CLASS,
  SAMPLE_ROW_OPEN_CLASS,
  SAMPLE_SPACE_CLASS,
} from './class-names.ts'
import {
  DELETE_COMMAND,
  FILE_COMMANDS,
  SAMPLE_FILE,
  SPACE_COMMANDS,
  SPACE_NAME,
} from './menu-model.ts'

/** What {@link SampleMenu} draws. */
interface SampleMenuProps {
  /** The entries of the menu, each a real entry's classes with its state held on by the same attribute. */
  readonly children: ReactNode
}

/**
 * A menu's popup held still in the key, a little in from the left edge of the row above it, where the pointer pressed.
 *
 * @param props - The entries.
 * @returns The sample.
 */
function SampleMenu({ children }: SampleMenuProps): ReactElement {
  // The surface is 14px round so that its 8px entries, 5px in, stay inside its corners; the `!` outranks the shared 12px
  return (
    <div
      className={`${PINNED_MENU_POPUP_CLASS} ${SAMPLE_MENU_CLASS} rounded-[14px]!`}
    >
      {children}
    </div>
  )
}

/** What {@link SampleEntry} draws. */
interface SampleEntryProps {
  /** The entry's words. */
  readonly label: string
  /** The keys written at its end, if it has any. */
  readonly shortcut?: string
}

/**
 * An entry of a sample menu at rest: its name and its keys.
 *
 * @param props - The words and the keys.
 * @returns The entry.
 */
function SampleEntry({ label, shortcut }: SampleEntryProps): ReactElement {
  return (
    <div className={CONTEXT_ITEM_CLASS}>
      {label}
      {shortcut === undefined ? null : (
        <span className={MENU_SHORTCUT_CLASS}>{shortcut}</span>
      )}
    </div>
  )
}

/**
 * The file's row as a sample draws it: its name and its size, in the look of the row at rest or lit while its menu is open.
 *
 * @param props - Whether the row's menu is open.
 * @param props.isOpen - Whether the menu of the row is open.
 * @returns The row.
 */
function SampleFile({ isOpen }: { readonly isOpen: boolean }): ReactElement {
  return (
    <div className={isOpen ? SAMPLE_ROW_OPEN_CLASS : SAMPLE_ROW_CLASS}>
      {SAMPLE_FILE.name}
      <span className={ROW_FACTS_CLASS}>
        <span className={ROW_FACT_CLASS}>{SAMPLE_FILE.size}</span>
      </span>
    </div>
  )
}

/**
 * The states of the context menu, named. The folder above shows each of them as it is used; the key under it holds each
 * still beside its name and a sentence. A look that Base UI marks with a data attribute is held on by the same attribute
 * here, so that a sample and a real entry cannot drift apart.
 */
export const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'closed',
    name: 'Closed',
    description:
      'Nothing shows but the file. A real menu opens on a right click, a long press or the Menu key; here a press on the row stands in for them.',
    sample: (
      <>
        <SampleFile isOpen={false} />
        <div className={SAMPLE_HINT_CLASS}>The menu opens here</div>
      </>
    ),
  },
  {
    id: 'open-on-file',
    name: 'Open on a file',
    description:
      'The menu starts at the pointer. Its entries are for this file: keys at the end, a pin that can be ticked, a submenu arrow, and Delete last.',
    sample: (
      <>
        <SampleFile isOpen />
        <SampleMenu>
          {FILE_COMMANDS.map((command) => (
            <SampleEntry
              key={command.label}
              label={command.label}
              shortcut={command.shortcut}
            />
          ))}
          <div className={MENU_SEPARATOR_CLASS} />
          <div className={CONTEXT_ITEM_CLASS}>
            <span className={MENU_MARK_CLASS} />
            Pin to top
          </div>
          <div className={CONTEXT_ITEM_CLASS}>
            Move to
            <NextLevelIcon className="ms-auto size-3.5" />
          </div>
          <div className={MENU_SEPARATOR_CLASS} />
          <div className={MENU_DESTRUCTIVE_ITEM_CLASS}>
            {DELETE_COMMAND.label}
            <span className={MENU_SHORTCUT_CLASS}>
              {DELETE_COMMAND.shortcut}
            </span>
          </div>
        </SampleMenu>
      </>
    ),
  },
  {
    id: 'open-on-space',
    name: 'Open on empty space',
    description:
      'The same gesture on another target gives other entries. The menu follows what was pointed at.',
    sample: (
      <>
        <div className={SAMPLE_SPACE_CLASS}>{SPACE_NAME}</div>
        <SampleMenu>
          {SPACE_COMMANDS.map((command) => (
            <SampleEntry
              key={command.label}
              label={command.label}
              shortcut={command.shortcut}
            />
          ))}
          <div
            aria-disabled="true"
            className={`${CONTEXT_ITEM_CLASS} flex-wrap`}
            data-disabled=""
          >
            Paste
            <span className={MENU_SHORTCUT_CLASS}>Ctrl+V</span>
            <span className={REASON_CLASS}>Nothing copied yet</span>
          </div>
        </SampleMenu>
      </>
    ),
  },
  {
    id: 'highlighted',
    name: 'Entry highlighted',
    description:
      'The pointer over an entry, or the arrow keys, lighten it and draw an outline inside it. The first entry has the highlight when the keyboard opens the menu.',
    sample: (
      <SampleMenu>
        <SampleEntry label="Open" shortcut="Enter" />
        <div className={CONTEXT_ITEM_CLASS} data-highlighted="">
          Rename
          <span className={MENU_SHORTCUT_CLASS}>F2</span>
        </div>
        <SampleEntry label="Duplicate" shortcut="Ctrl+D" />
      </SampleMenu>
    ),
  },
  {
    id: 'unavailable',
    name: 'Unavailable entry',
    description:
      'Paste stays in the list, dimmed, with its reason on a line under it. The arrow keys still stop on it, so a keyboard reader learns that it exists and is off.',
    sample: (
      <SampleMenu>
        <SampleEntry label="Select all" shortcut="Ctrl+A" />
        <div
          aria-disabled="true"
          className={`${CONTEXT_ITEM_CLASS} flex-wrap`}
          data-disabled=""
        >
          Paste
          <span className={MENU_SHORTCUT_CLASS}>Ctrl+V</span>
          <span className={REASON_CLASS}>Nothing copied yet</span>
        </div>
      </SampleMenu>
    ),
  },
  {
    id: 'checked',
    name: 'Checked entry',
    description:
      'A toggle entry shows a tick while it is on and keeps the menu open. Pinning a file moves it to the top and puts the word Pinned beside it.',
    sample: (
      <>
        <div className={SAMPLE_ROW_OPEN_CLASS}>
          {SAMPLE_FILE.name}
          <span className={ROW_FACTS_CLASS}>
            <span className={PINNED_WORD_CLASS}>Pinned</span>
            <span className={ROW_FACT_CLASS}>{SAMPLE_FILE.size}</span>
          </span>
        </div>
        <SampleMenu>
          <div className={CONTEXT_ITEM_CLASS} data-checked="">
            <span className={MENU_MARK_CLASS}>
              <CheckIcon />
            </span>
            Pin to top
          </div>
        </SampleMenu>
      </>
    ),
  },
]

/** The sentence under the States heading: what the key is of, and where the live thing is. */
export const STATES_INTRO =
  'Every state of the context menu, held still and named. Use the folder above to see each one as it happens.'
