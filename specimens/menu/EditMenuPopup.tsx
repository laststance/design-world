import { Menu } from '@base-ui/react/menu'
import type { Dispatch, ReactElement } from 'react'

import {
  MENU_GROUP_LABEL_CLASS,
  MENU_SEPARATOR_CLASS,
  MENU_TRIGGER_CLASS,
  MENU_TRIGGER_ICON_LAST_CLASS,
} from '../shared/popup-class-names.ts'
import { ChevronDownIcon } from '../shared/popup-icons.tsx'

import { EDIT_MENU_POPUP_CLASS, SUBMENU_TRIGGER_CLASS } from './class-names.ts'
import { CommandItem } from './CommandItem.tsx'
import { ChevronRightIcon } from './icons.tsx'
import { CheckChoice, RadioChoice } from './MarkedItems.tsx'
import { availabilityOf, isTextSize, SIZE_CHOICES } from './menu-model.ts'
import type { EditorEvent, EditorState } from './menu-model.ts'

/** The gap between the button and its menu, in pixels. */
const MENU_GAP_PX = 6

/** The gap between a submenu and the edge of the menu it opens from, in pixels: a little less than the popup's padding, so that the rows line up. */
const SUBMENU_ALIGN_OFFSET_PX = -4

/** What {@link EditMenuPopup} draws. */
interface EditMenuPopupProps {
  /** The element the menus are drawn into: inside the page's `main`, so that an open menu stays within a landmark. */
  readonly host: HTMLElement
  /** Whether the menu is open when it first appears (the open state). */
  readonly isStartOpen: boolean
  /** What the menu's commands remember, which decides what is off and what is ticked. */
  readonly state: EditorState
  /** Receives what the reader chooses. */
  readonly dispatch: Dispatch<EditorEvent>
}

/**
 * The Edit button and its menu: the Base UI menu with every part a menu is made of. Undo, Redo, Cut, Copy, Paste and
 * Clear note are commands (each off while the note cannot take it, the last one in rose), Word wrap is a checkbox item, and
 * Find and Text size open submenus. The menu and its submenus are drawn into the page's own `main` rather than the end of
 * the document, so that an open menu is never content outside a landmark.
 *
 * The Edit menu specimen draws it in the title bar of the note.
 *
 * @param props - The host element, whether it starts open, the state and the dispatcher.
 * @returns The button with its menu.
 *
 * @example
 * ```tsx
 * <EditMenuPopup dispatch={dispatch} host={main} isStartOpen={false} state={state} />
 * ```
 */
export function EditMenuPopup({
  host,
  isStartOpen,
  state,
  dispatch,
}: EditMenuPopupProps): ReactElement {
  const available = availabilityOf(state)
  return (
    <Menu.Root defaultOpen={isStartOpen}>
      <Menu.Trigger
        className={`${MENU_TRIGGER_CLASS} ${MENU_TRIGGER_ICON_LAST_CLASS} data-popup-open:z-10`}
        data-specimen-start=""
      >
        Edit
        <ChevronDownIcon />
      </Menu.Trigger>
      <Menu.Portal container={host}>
        {/* The menu is modal: the page behind it takes no press and an outside press closes it, which the backdrop (clear,
            over the whole window) says in the markup, and which a checker that looks for the layer that shuts the page
            off (axe, for the focus guards that Base UI puts round a popup) finds in a window of any shape */}
        <Menu.Backdrop className="fixed inset-0" />
        {/* Fixed to the window: a box that is absolute still stands where the wider window put it for one frame after the
            window narrows, and a phone's browser zooms the page out to hold it (2px past the 342px window) */}
        <Menu.Positioner
          align="end"
          className="z-20"
          positionMethod="fixed"
          sideOffset={MENU_GAP_PX}
        >
          <Menu.Popup
            className={EDIT_MENU_POPUP_CLASS}
            data-covers-by-design="the entry is the menu itself, and its open list lies over the note it edits"
            data-specimen-overlay=""
          >
            <CommandItem
              isOff={!available.undo}
              label="Undo"
              onChoose={() => {
                dispatch({ type: 'undo' })
              }}
              shortcut="Ctrl+Z"
            />
            <CommandItem
              isOff={!available.redo}
              label="Redo"
              onChoose={() => {
                dispatch({ type: 'redo' })
              }}
              shortcut="Ctrl+Shift+Z"
            />
            <Menu.Separator className={MENU_SEPARATOR_CLASS} />
            <Menu.Group>
              <Menu.GroupLabel className={MENU_GROUP_LABEL_CLASS}>
                Clipboard
              </Menu.GroupLabel>
              <CommandItem
                isOff={!available.cut}
                label="Cut"
                onChoose={() => {
                  dispatch({ type: 'cut' })
                }}
                shortcut="Ctrl+X"
              />
              <CommandItem
                isOff={!available.copy}
                label="Copy"
                onChoose={() => {
                  dispatch({ type: 'copy' })
                }}
                shortcut="Ctrl+C"
              />
              <CommandItem
                isOff={!available.paste}
                label="Paste"
                onChoose={() => {
                  dispatch({ type: 'paste' })
                }}
                shortcut="Ctrl+V"
              />
            </Menu.Group>
            <Menu.Separator className={MENU_SEPARATOR_CLASS} />
            <Menu.SubmenuRoot>
              <Menu.SubmenuTrigger className={SUBMENU_TRIGGER_CLASS}>
                Find
                <ChevronRightIcon />
              </Menu.SubmenuTrigger>
              <Menu.Portal container={host}>
                <Menu.Positioner
                  alignOffset={SUBMENU_ALIGN_OFFSET_PX}
                  className="z-20"
                  sideOffset={MENU_GAP_PX}
                >
                  <Menu.Popup
                    className={EDIT_MENU_POPUP_CLASS}
                    data-specimen-overlay=""
                  >
                    <CommandItem
                      label="Find…"
                      onChoose={() => {
                        dispatch({ type: 'find', label: 'Find' })
                      }}
                      shortcut="Ctrl+F"
                    />
                    <CommandItem
                      label="Find next"
                      onChoose={() => {
                        dispatch({ type: 'find', label: 'Find next' })
                      }}
                      shortcut="Ctrl+G"
                    />
                    <CommandItem
                      label="Find previous"
                      onChoose={() => {
                        dispatch({
                          type: 'find',
                          label: 'Find previous',
                        })
                      }}
                      shortcut="Ctrl+Shift+G"
                    />
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.SubmenuRoot>
            <Menu.SubmenuRoot>
              <Menu.SubmenuTrigger className={SUBMENU_TRIGGER_CLASS}>
                Text size
                <ChevronRightIcon />
              </Menu.SubmenuTrigger>
              <Menu.Portal container={host}>
                <Menu.Positioner
                  alignOffset={SUBMENU_ALIGN_OFFSET_PX}
                  className="z-20"
                  sideOffset={MENU_GAP_PX}
                >
                  <Menu.Popup
                    className={EDIT_MENU_POPUP_CLASS}
                    data-specimen-overlay=""
                  >
                    <Menu.RadioGroup
                      onValueChange={(value) => {
                        // The group reports its value untyped, so a value that is no size is ignored
                        if (isTextSize(value)) {
                          dispatch({ type: 'size', size: value })
                        }
                      }}
                      value={state.size}
                    >
                      {SIZE_CHOICES.map((choice) => (
                        <RadioChoice
                          key={choice.value}
                          label={choice.label}
                          value={choice.value}
                        />
                      ))}
                    </Menu.RadioGroup>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.SubmenuRoot>
            <Menu.Separator className={MENU_SEPARATOR_CLASS} />
            <Menu.Group>
              <Menu.GroupLabel className={MENU_GROUP_LABEL_CLASS}>
                View
              </Menu.GroupLabel>
              <CheckChoice
                checked={state.isWrapped}
                label="Word wrap"
                onCheckedChange={(checked) => {
                  dispatch({ type: 'wrap', checked })
                }}
              />
            </Menu.Group>
            <Menu.Separator className={MENU_SEPARATOR_CLASS} />
            <CommandItem
              isDanger
              isOff={!available.clear}
              label="Clear note"
              onChoose={() => {
                dispatch({ type: 'clear' })
              }}
            />
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
