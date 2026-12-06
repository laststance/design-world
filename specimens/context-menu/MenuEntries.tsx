import { ContextMenu } from '@base-ui/react/context-menu'
import type { Dispatch, ReactElement } from 'react'

import {
  MENU_DESTRUCTIVE_ITEM_CLASS,
  MENU_MARK_CLASS,
  MENU_SEPARATOR_CLASS,
  MENU_SHORTCUT_CLASS,
} from '../shared/popup-class-names.ts'
import { CheckIcon, NextLevelIcon } from '../shared/popup-icons.tsx'

import {
  CONTEXT_ITEM_CLASS,
  CONTEXT_POPUP_CLASS,
  REASON_CLASS,
  SUBMENU_TRIGGER_CLASS,
} from './class-names.ts'
import {
  DELETE_COMMAND,
  FILE_COMMANDS,
  MOVE_PLACES,
  SPACE_COMMANDS,
} from './menu-model.ts'
import type { MenuAction } from './menu-model.ts'

/** The gap between the Move to entry and its submenu, in pixels. */
const SUBMENU_GAP_PX = 6

/** What every list of entries takes: where the choice is told, which target it is about, and where a submenu is drawn. */
interface EntriesProps {
  /** The page's dispatch, which the choices tell. */
  readonly dispatch: Dispatch<MenuAction>
  /** What the menu is for: the name of a file, or of the empty space. */
  readonly target: string
}

/** What {@link FileEntries} takes. */
interface FileEntriesProps extends EntriesProps {
  /** The element the submenu is drawn into: inside the page's `main`. */
  readonly host: HTMLElement
  /** Whether the file is pinned, which the checked entry shows. */
  readonly isPinned: boolean
}

/** What {@link Command} takes. */
interface CommandProps extends EntriesProps {
  /** The entry's words. */
  readonly label: string
  /** The keys that do the same without the menu, written at the end of the entry. */
  readonly shortcut: string
  /** Whether the entry is the one that destroys: rose words, set apart by a separator above it. */
  readonly isDanger?: boolean
}

/**
 * One entry that does something: its name, the keys that do the same without the menu at its end, and a choice that the
 * status line answers. A destructive one is written in rose.
 *
 * The two lists of entries draw it for each of their commands.
 *
 * @param props - The entry's words, its shortcut, whether it destroys, and the page's dispatch and target.
 * @returns The entry.
 *
 * @example
 * ```tsx
 * <Command dispatch={dispatch} label="Rename" shortcut="F2" target="Invoice-1041.pdf" />
 * ```
 */
function Command({
  dispatch,
  label,
  shortcut,
  target,
  isDanger = false,
}: CommandProps): ReactElement {
  return (
    <ContextMenu.Item
      className={isDanger ? MENU_DESTRUCTIVE_ITEM_CLASS : CONTEXT_ITEM_CLASS}
      onClick={() => {
        dispatch({ type: 'choose', label, target })
      }}
    >
      {label}
      <span className={MENU_SHORTCUT_CLASS}>{shortcut}</span>
    </ContextMenu.Item>
  )
}

/**
 * The entries of the menu of a file: Open, Rename and Duplicate with their keys, a pin that is ticked while the file is
 * pinned, Move to with a submenu of two places, and Delete last under a separator. The pin keeps the menu open and moves
 * the file to the top of the list; the others close the menu and the status line says what they would have done.
 *
 * The row of each file draws it inside its menu.
 *
 * @param props - The page's dispatch, the file's name, whether it is pinned and where a submenu is drawn.
 * @returns The entries.
 *
 * @example
 * ```tsx
 * <FileEntries dispatch={dispatch} host={host} isPinned={false} target="Invoice-1041.pdf" />
 * ```
 */
export function FileEntries({
  dispatch,
  host,
  isPinned,
  target,
}: FileEntriesProps): ReactElement {
  return (
    <>
      {FILE_COMMANDS.map((command) => (
        <Command
          dispatch={dispatch}
          key={command.label}
          label={command.label}
          shortcut={command.shortcut}
          target={target}
        />
      ))}
      <ContextMenu.Separator className={MENU_SEPARATOR_CLASS} />
      <ContextMenu.CheckboxItem
        checked={isPinned}
        className={CONTEXT_ITEM_CLASS}
        onCheckedChange={(checked) => {
          dispatch({ type: 'pin', target, isPinned: checked })
        }}
      >
        <span className={MENU_MARK_CLASS}>
          <ContextMenu.CheckboxItemIndicator>
            <CheckIcon />
          </ContextMenu.CheckboxItemIndicator>
        </span>
        Pin to top
      </ContextMenu.CheckboxItem>
      <ContextMenu.SubmenuRoot>
        <ContextMenu.SubmenuTrigger className={SUBMENU_TRIGGER_CLASS}>
          Move to
          <NextLevelIcon className="ms-auto size-3.5" />
        </ContextMenu.SubmenuTrigger>
        <ContextMenu.Portal container={host}>
          <ContextMenu.Positioner sideOffset={SUBMENU_GAP_PX}>
            <ContextMenu.Popup
              className={CONTEXT_POPUP_CLASS}
              data-specimen-overlay=""
            >
              {MOVE_PLACES.map((place) => (
                <ContextMenu.Item
                  className={CONTEXT_ITEM_CLASS}
                  key={place}
                  onClick={() => {
                    dispatch({
                      type: 'choose',
                      label: `Move to ${place}`,
                      target,
                    })
                  }}
                >
                  {place}
                </ContextMenu.Item>
              ))}
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.SubmenuRoot>
      <ContextMenu.Separator className={MENU_SEPARATOR_CLASS} />
      <Command
        dispatch={dispatch}
        isDanger
        label={DELETE_COMMAND.label}
        shortcut={DELETE_COMMAND.shortcut}
        target={target}
      />
    </>
  )
}

/**
 * The entries of the menu of the empty space: New folder and Select all with their keys, and Paste, which is unavailable
 * and says why on a line of its own, because a dim entry with no reason is a question. The keys still stop on it.
 *
 * The empty space of the folder draws it inside its menu.
 *
 * @param props - The page's dispatch and the name of the empty space.
 * @returns The entries.
 *
 * @example
 * ```tsx
 * <SpaceEntries dispatch={dispatch} target="Empty space in Invoices" />
 * ```
 */
export function SpaceEntries({ dispatch, target }: EntriesProps): ReactElement {
  return (
    <>
      {SPACE_COMMANDS.map((command) => (
        <Command
          dispatch={dispatch}
          key={command.label}
          label={command.label}
          shortcut={command.shortcut}
          target={target}
        />
      ))}
      <ContextMenu.Item className={`${CONTEXT_ITEM_CLASS} flex-wrap`} disabled>
        Paste
        <span className={MENU_SHORTCUT_CLASS}>Ctrl+V</span>
        <span className={REASON_CLASS}>Nothing copied yet</span>
      </ContextMenu.Item>
    </>
  )
}
