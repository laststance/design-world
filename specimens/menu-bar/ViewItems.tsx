import { Menu } from '@base-ui/react/menu'
import type { ReactElement } from 'react'

import {
  MENU_GROUP_LABEL_CLASS,
  MENU_MARK_CLASS,
  MENU_SEPARATOR_CLASS,
} from '../shared/popup-class-names.ts'
import { CheckIcon } from '../shared/popup-icons.tsx'

import { BAR_ITEM_CLASS } from './class-names.ts'
import { TEXT_SIZES, isTextSize } from './menu-bar-model.ts'
import type { MenuBarEvent, MenuBarState } from './menu-bar-model.ts'

/** What {@link ViewItems} draws. */
interface ViewItemsProps {
  /** The window's settings, which the ticked items show. */
  readonly state: MenuBarState
  /** Told each change of a setting, as the window's reducer takes it. */
  readonly onEvent: (event: MenuBarEvent) => void
}

/**
 * One mark of a setting item: a box that holds the tick when the item is on, and stays empty and as wide otherwise, so
 * that the words of ticked and unticked items line up.
 *
 * @param props - Nothing but the tick, which Base UI shows or hides.
 * @returns The box.
 */
function TickBox({
  children,
}: {
  readonly children: ReactElement
}): ReactElement {
  return <span className={MENU_MARK_CLASS}>{children}</span>
}

/**
 * The items of the View menu: a checkbox item that shows the ruler, a separator, and a group of three radio items for the
 * text size. Both kinds keep the menu open, and tell the specimen what changed.
 *
 * The menu bar draws it inside the View word's menu.
 *
 * @param props - The window's settings and what a change does.
 * @returns The items.
 *
 * @example
 * ```tsx
 * <ViewItems onEvent={dispatch} state={state} />
 * ```
 */
export function ViewItems({ state, onEvent }: ViewItemsProps): ReactElement {
  return (
    <>
      <Menu.CheckboxItem
        checked={state.showRuler}
        className={BAR_ITEM_CLASS}
        onCheckedChange={(checked) => {
          onEvent({ type: 'ruler', checked })
        }}
      >
        <TickBox>
          <Menu.CheckboxItemIndicator>
            <CheckIcon />
          </Menu.CheckboxItemIndicator>
        </TickBox>
        Show ruler
      </Menu.CheckboxItem>
      <Menu.Separator className={MENU_SEPARATOR_CLASS} />
      <Menu.Group>
        <Menu.GroupLabel className={MENU_GROUP_LABEL_CLASS}>
          Text size
        </Menu.GroupLabel>
        <Menu.RadioGroup
          onValueChange={(value) => {
            // The group reports its value untyped, so a value that is no text size is ignored
            if (isTextSize(value)) {
              onEvent({ type: 'size', textSize: value })
            }
          }}
          value={state.textSize}
        >
          {TEXT_SIZES.map(({ value, label }) => (
            <Menu.RadioItem
              className={BAR_ITEM_CLASS}
              key={value}
              value={value}
            >
              <TickBox>
                <Menu.RadioItemIndicator>
                  <CheckIcon />
                </Menu.RadioItemIndicator>
              </TickBox>
              {label}
            </Menu.RadioItem>
          ))}
        </Menu.RadioGroup>
      </Menu.Group>
    </>
  )
}
