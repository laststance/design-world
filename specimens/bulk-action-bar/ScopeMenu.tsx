import { Menu } from '@base-ui/react/menu'
import type { ReactElement } from 'react'

import {
  MENU_GROUP_LABEL_CLASS,
  MENU_ITEM_CLASS,
  MENU_POPUP_CLASS,
  MENU_SEPARATOR_CLASS,
  MENU_SHORTCUT_CLASS,
  MENU_TRIGGER_CLASS,
} from '../shared/popup-class-names.ts'
import { ChevronDownIcon } from '../shared/popup-icons.tsx'

import { countInScope, isScopeOff, SCOPE_GROUPS } from './pack-model.ts'
import type { PackState } from './pack-model.ts'
import type { PackDispatch } from './PackParts.tsx'

/** What {@link ScopeMenu} draws. */
interface ScopeMenuProps {
  /** The list's state, which the counts beside the items are read from. */
  readonly state: PackState
  /** Moves the list on. */
  readonly dispatch: PackDispatch
  /** The element inside the main area that the menu is drawn into; the menu waits until there is one. */
  readonly host: HTMLElement | null
}

/**
 * The menu beside the master check box that says what "select" means: all the shown packs, none, the packs of one state
 * or the packs of one shelf, with the number of packs beside each. An item whose scope holds no pack is off. Choosing a
 * scope that reaches past what the search shows clears the search, so that every ticked pack has a row.
 *
 * The smart select draws it between the master check box and the search.
 *
 * @param props - The list's state, its dispatcher and the element the menu is drawn into.
 * @returns The trigger and its menu.
 *
 * @example
 * ```tsx
 * <ScopeMenu dispatch={dispatch} host={main} state={state} />
 * ```
 */
export function ScopeMenu({
  state,
  dispatch,
  host,
}: ScopeMenuProps): ReactElement {
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label="Choose what to select"
        className={`${MENU_TRIGGER_CLASS} min-w-11 px-2`}
      >
        <ChevronDownIcon />
      </Menu.Trigger>
      <Menu.Portal container={host}>
        <Menu.Positioner align="start" sideOffset={6}>
          <Menu.Popup className={MENU_POPUP_CLASS} data-specimen-overlay="">
            {SCOPE_GROUPS.map((group, place) => (
              <Menu.Group key={group.label}>
                {place === 0 ? null : (
                  <Menu.Separator className={MENU_SEPARATOR_CLASS} />
                )}
                <Menu.GroupLabel className={MENU_GROUP_LABEL_CLASS}>
                  {group.label}
                </Menu.GroupLabel>
                {group.items.map((item) => (
                  <Menu.Item
                    className={MENU_ITEM_CLASS}
                    disabled={isScopeOff(state, item.scope)}
                    key={item.label}
                    onClick={() => {
                      dispatch({ type: 'scope', scope: item.scope })
                    }}
                  >
                    {item.label}
                    <span className={MENU_SHORTCUT_CLASS}>
                      {item.scope.kind === 'none'
                        ? item.hint
                        : `${String(countInScope(state, item.scope))}${item.hint === undefined ? '' : ` · ${item.hint}`}`}
                    </span>
                  </Menu.Item>
                ))}
              </Menu.Group>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
