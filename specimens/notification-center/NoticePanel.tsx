import { Popover } from '@base-ui/react/popover'
import { Tooltip } from '@base-ui/react/tooltip'
import { useState } from 'react'
import type { ReactElement, RefObject } from 'react'

import { listSlotsOf, slotIndexOf } from '../shared/held-rooms.ts'
import type { HeldRoom } from '../shared/held-rooms.ts'
import {
  BUTTON_WORDS_CLASS,
  QUIET_BUTTON_CLASS,
} from '../shared/overlay-class-names.ts'

import {
  EMPTY_CLASS,
  LIST_CLASS,
  PANEL_HEADER_CLASS,
  PANEL_TITLE_CLASS,
  ROW_ROOM_CLASS,
} from './class-names.ts'
import { HeaderAction } from './HeaderAction.tsx'
import type { Notice } from './notice-model.ts'
import { NoticeRow } from './NoticeRow.tsx'

/** The wait before a header control's name shows, in milliseconds. */
const TOOLTIP_DELAY_MS = 400

/** What {@link NoticePanel} draws. */
interface NoticePanelProps {
  /** The notices the list shows. */
  readonly notices: readonly Notice[]
  /** The element the tooltips are drawn in. */
  readonly host: HTMLElement | null
  /** The app window that bounds the tooltips. */
  readonly boundary: HTMLElement | null
  /** Ref to the Notification settings trigger button, so the dialog returns focus to it. */
  readonly settingsTriggerRef: RefObject<HTMLButtonElement | null>
  /** What Mark all as read does. */
  readonly onMarkAll: () => void
  /** What the settings control does: open the dialog. */
  readonly onOpenSettings: () => void
  /** What a press on a row does. */
  readonly onOpenNotice: (id: string) => void
  /** What a row's removal control does. */
  readonly onRemoveNotice: (id: string) => void
  /** What the empty list's button does: bring the samples back. */
  readonly onRestore: () => void
}

/**
 * What is inside the notification panel: a header with the title and two icon controls (each with a tooltip that
 * names it after a short wait), and the list that scrolls inside the panel, or a line that says the reader is all
 * caught up when it is empty.
 *
 * A row removed by a press (a mouse, a pen or a finger) leaves its room standing, empty and dashed, so that the next
 * row's Remove control does not slide under the point that was pressed and the panel, whose height follows the list,
 * does not move: a second press there removes nothing. The room stays for good, as the pills and the tags keep theirs
 * (a room let go 1.5 seconds after a finger's press closed the list up under a later press, #657), and the last row's
 * room too: the line that says the reader is all caught up lies over the unseen rooms, so the panel keeps its height
 * as its last row goes. Show the samples again lets the rooms go. A removal by the keyboard leaves none: the focus has
 * moved to the neighbour row.
 *
 * The notification center draws it inside its popover's popup.
 *
 * @param props - The notices, the tooltips' host and what each control does.
 * @returns The panel's parts.
 *
 * @example
 * ```tsx
 * <NoticePanel boundary={appWindow} host={host} notices={notices} onMarkAll={markAll} onOpenNotice={open} onOpenSettings={settings} onRemoveNotice={remove} onRestore={restore} settingsTriggerRef={settingsRef} />
 * ```
 */
export function NoticePanel({
  notices,
  host,
  boundary,
  settingsTriggerRef,
  onMarkAll,
  onOpenSettings,
  onOpenNotice,
  onRemoveNotice,
  onRestore,
}: NoticePanelProps): ReactElement {
  const hasUnread = notices.some((notice) => notice.isUnread)
  const [rooms, setRooms] = useState<readonly HeldRoom[]>([])
  const slots = listSlotsOf(notices, rooms)

  return (
    <>
      <div className={PANEL_HEADER_CLASS}>
        <Popover.Title className={PANEL_TITLE_CLASS}>
          Notifications
        </Popover.Title>
        <div className="flex items-center">
          <Tooltip.Provider closeDelay={0} delay={TOOLTIP_DELAY_MS}>
            <HeaderAction
              boundary={boundary}
              host={host}
              icon="check-all"
              isIdle={!hasUnread}
              isStart
              name="Mark all as read"
              onPress={onMarkAll}
            />
            <HeaderAction
              boundary={boundary}
              host={host}
              icon="sliders"
              name="Notification settings"
              onPress={onOpenSettings}
              triggerRef={settingsTriggerRef}
            />
          </Tooltip.Provider>
        </div>
      </div>
      {notices.length === 0 ? (
        <div className="grid min-h-0 flex-1">
          {/* The rooms of the removed rows, unseen, keep the list's height under the empty line */}
          <ul
            aria-hidden="true"
            className={`${LIST_CLASS} invisible col-start-1 row-start-1`}
          >
            {rooms.map((room) => (
              <li
                className={ROW_ROOM_CLASS}
                key={room.id}
                style={{ height: room.heightPx }}
              />
            ))}
          </ul>
          <div className={`${EMPTY_CLASS} col-start-1 row-start-1`}>
            <p>You are all caught up.</p>
            <button
              className={QUIET_BUTTON_CLASS}
              onClick={() => {
                setRooms([])
                onRestore()
              }}
              type="button"
            >
              <span className={BUTTON_WORDS_CLASS}>Show the samples again</span>
            </button>
          </div>
        </div>
      ) : (
        // The list scrolls, and Firefox makes a box that scrolls a Tab stop of its own before the rows in it: the rows
        // are the stops (#1102)
        <ul className={LIST_CLASS} tabIndex={-1}>
          {slots.map((slot) =>
            // A room stands where a removed row stood, as tall as the row was
            slot.type === 'room' ? (
              <li
                aria-hidden="true"
                className={ROW_ROOM_CLASS}
                data-room={slot.id}
                key={slot.id}
                style={{ height: slot.heightPx }}
              />
            ) : (
              <NoticeRow
                key={slot.item.id}
                notice={slot.item}
                onOpen={() => {
                  onOpenNotice(slot.item.id)
                }}
                onRemove={(removal) => {
                  // A press keeps the row's room for good, the last row's too, which the empty line lies over
                  if (removal.isPress) {
                    const room = {
                      id: slot.item.id,
                      listId: 'notices',
                      index: slotIndexOf(slots, slot.item.id),
                      heightPx: removal.height,
                    }
                    setRooms((held) => [
                      ...held.filter((one) => one.id !== room.id),
                      room,
                    ])
                  }
                  onRemoveNotice(slot.item.id)
                }}
              />
            ),
          )}
        </ul>
      )}
    </>
  )
}
