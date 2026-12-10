import { Menu } from '@base-ui/react/menu'
import { useEffect, useRef } from 'react'
import type { Dispatch, ReactElement } from 'react'

import {
  MENU_ITEM_CLASS,
  MENU_MARK_CLASS,
  MENU_POPUP_CLASS,
} from '../shared/popup-class-names.ts'
import { ScreenIcon } from '../shared/screen-icons.tsx'
import type { ScreenIconName } from '../shared/screen-icons.tsx'

import {
  BOX_CLASS,
  STATUS_PILL_CLASS,
  STATUS_PILL_SHAPE_CLASS,
  TOOLBAR_BUTTON_CLASS,
} from './tabbed-table-class-names.ts'
import { COLUMNS, STATUS_WORDS } from './tabbed-table-model.ts'
import type {
  ColumnId,
  TableAction,
  Task,
  TaskStatus,
} from './tabbed-table-model.ts'

/** The drawing of each status. */
const STATUS_ICONS: Readonly<Record<TaskStatus, ScreenIconName>> = {
  'in-progress': 'spinner',
  blocked: 'blocked',
  done: 'done',
}

/** What {@link RowCheckbox} draws. */
interface RowCheckboxProps {
  /** The box's accessible name: it says which row, or which rows, it ticks. */
  readonly label: string
  /** Whether the box is ticked. */
  readonly isChecked: boolean
  /** Whether the box shows the dash: some, not all, of what it stands for are ticked. */
  readonly isMixed?: boolean
  /** What a press does. */
  readonly onToggle: () => void
}

/**
 * A native check box with a drawn box over it: the real input fills a 44 px square and is see-through, so that the press
 * lands on a control the browser and assistive technology know, and the box beneath it is drawn at 20 px with a tick or a
 * dash. The label holds the box's name in words that only a screen reader shows, so that the label a reader presses is
 * named as the box is ("Select Cover sheet"). The header's box says "mixed" through the input's `indeterminate` property.
 *
 * Every row and the header of the table draw one.
 *
 * @param props - The name, whether it is ticked or mixed, and the press handler.
 * @returns The 44 px control.
 *
 * @example
 * ```tsx
 * <RowCheckbox isChecked={false} label="Select Cover sheet" onToggle={toggle} />
 * ```
 */
export function RowCheckbox({
  label,
  isChecked,
  isMixed = false,
  onToggle,
}: RowCheckboxProps): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null)
  // The dash is a property of the input, which no attribute sets
  useEffect(() => {
    // The input exists once the box is drawn
    if (inputRef.current !== null) {
      inputRef.current.indeterminate = isMixed
    }
  }, [isMixed])
  return (
    <label className="relative grid size-11 cursor-pointer place-items-center">
      <input
        checked={isChecked}
        // The input stays over the drawn box while the box is pressed (a filter makes the box a layer of its own, which would take the press)
        className="peer absolute inset-0 z-10 size-full cursor-pointer opacity-0"
        onChange={onToggle}
        ref={inputRef}
        type="checkbox"
      />
      <span aria-hidden="true" className={BOX_CLASS}>
        {isMixed ? <ScreenIcon className="size-3.5" name="minus" /> : null}
        {isChecked && !isMixed ? (
          <ScreenIcon className="size-3.5" name="check" />
        ) : null}
      </span>
      <span className="sr-only">{label}</span>
    </label>
  )
}

/**
 * A status pill: the drawing and the words together, so that the status is never colour alone.
 *
 * @param props - The status.
 * @returns The pill.
 *
 * @example
 * ```tsx
 * <StatusPill status="blocked" />
 * ```
 */
export function StatusPill({
  status,
}: {
  readonly status: TaskStatus
}): ReactElement {
  return (
    <span className={`${STATUS_PILL_SHAPE_CLASS} ${STATUS_PILL_CLASS[status]}`}>
      <ScreenIcon className="size-3.5" name={STATUS_ICONS[status]} />
      {STATUS_WORDS[status]}
    </span>
  )
}

/** What {@link RowMenu} draws. */
interface RowMenuProps {
  /** The row the menu acts on. */
  readonly task: Task
  /** Where the menu's popup is drawn: an element of the page's main area. */
  readonly popupHost: HTMLElement | null
  /** What a choice does. */
  readonly dispatch: Dispatch<TableAction>
}

/**
 * The menu at the end of a row: a three-dot button named for its row, with Move up, Move down and Mark as done. The two
 * moves are the way to reorder that needs no drag, for a screen reader and for a finger that does not drag.
 *
 * Every row of the table draws one.
 *
 * @param props - The row, where to draw the popup and the dispatcher.
 * @returns The menu.
 *
 * @example
 * ```tsx
 * <RowMenu dispatch={dispatch} popupHost={host} task={task} />
 * ```
 */
export function RowMenu({
  task,
  popupHost,
  dispatch,
}: RowMenuProps): ReactElement {
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label={`Actions for ${task.title}`}
        className="grid size-11 cursor-pointer place-items-center rounded-lg text-neutral-300 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:brightness-[0.82] data-popup-open:bg-white/10 motion-safe:transition-colors motion-safe:duration-150"
      >
        <ScreenIcon className="size-5" name="kebab" />
      </Menu.Trigger>
      <Menu.Portal container={popupHost}>
        {/* The menu stays inside the window when the table's region scrolls its trigger away sideways: a menu that followed
            the trigger out made a phone's page wider than its window, and the browser then pulled the page up at the next
            tick of a box */}
        <Menu.Positioner align="end" className="z-40" sideOffset={4} sticky>
          <Menu.Popup className={MENU_POPUP_CLASS} data-specimen-overlay="">
            <Menu.Item
              className={MENU_ITEM_CLASS}
              onClick={() => {
                dispatch({ type: 'move-by', id: task.id, delta: -1 })
              }}
            >
              Move up
            </Menu.Item>
            <Menu.Item
              className={MENU_ITEM_CLASS}
              onClick={() => {
                dispatch({ type: 'move-by', id: task.id, delta: 1 })
              }}
            >
              Move down
            </Menu.Item>
            <Menu.Item
              className={MENU_ITEM_CLASS}
              disabled={task.status === 'done'}
              onClick={() => {
                dispatch({ type: 'mark-done', id: task.id })
              }}
            >
              Mark as done
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}

/** What {@link ColumnsMenu} draws. */
interface ColumnsMenuProps {
  /** The columns that are shown. */
  readonly shownColumns: readonly ColumnId[]
  /** Where the menu's popup is drawn. */
  readonly popupHost: HTMLElement | null
  /** What a choice does. */
  readonly dispatch: Dispatch<TableAction>
}

/**
 * The Columns button of the toolbar: it opens a menu of check items, one for each column that can be hidden, and a choice
 * shows or hides that column at once. The menu stays open while the reader ticks several.
 *
 * The table's toolbar draws it beside the Add task button.
 *
 * @param props - The shown columns, where to draw the popup and the dispatcher.
 * @returns The menu.
 *
 * @example
 * ```tsx
 * <ColumnsMenu dispatch={dispatch} popupHost={host} shownColumns={['kind']} />
 * ```
 */
export function ColumnsMenu({
  shownColumns,
  popupHost,
  dispatch,
}: ColumnsMenuProps): ReactElement {
  return (
    <Menu.Root>
      <Menu.Trigger className={TOOLBAR_BUTTON_CLASS}>
        <ScreenIcon className="size-4" name="sliders" />
        Columns
        <ScreenIcon className="size-4" name="chevron-down" />
      </Menu.Trigger>
      <Menu.Portal container={popupHost}>
        <Menu.Positioner align="end" className="z-40" sideOffset={6}>
          <Menu.Popup className={MENU_POPUP_CLASS} data-specimen-overlay="">
            {COLUMNS.map((column) => (
              <Menu.CheckboxItem
                checked={shownColumns.includes(column.id)}
                className={MENU_ITEM_CLASS}
                closeOnClick={false}
                key={column.id}
                onCheckedChange={() => {
                  dispatch({ type: 'toggle-column', id: column.id })
                }}
              >
                <span className={MENU_MARK_CLASS}>
                  <Menu.CheckboxItemIndicator>
                    <ScreenIcon className="size-4" name="check" />
                  </Menu.CheckboxItemIndicator>
                </span>
                {column.label}
              </Menu.CheckboxItem>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
