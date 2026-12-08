import { Popover } from '@base-ui/react/popover'
import { Tooltip } from '@base-ui/react/tooltip'
import { useEffect, useRef, useState } from 'react'
import type { ReactElement, RefObject } from 'react'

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
import { listSlots, slotIndexOf } from './notice-model.ts'
import type { HeldRoom, Notice } from './notice-model.ts'
import { NoticeRow } from './NoticeRow.tsx'

/** The wait before a header control's name shows, in milliseconds. */
const TOOLTIP_DELAY_MS = 400

/** How long a finger's removal keeps the room of its row, in milliseconds: a finger has no leaving to wait for. */
const TOUCH_HOLD_MS = 1500

/** No room held. */
const NO_ROOMS: readonly HeldRoom[] = []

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
 * does not move: a second press there removes nothing. The room is let go when the pointer leaves the list, or 1.5
 * seconds after a finger's press. A removal by the keyboard leaves none: the focus has moved to the neighbour row.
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
  const [rooms, setRooms] = useState<readonly HeldRoom[]>(NO_ROOMS)
  const lastPointerType = useRef('mouse')
  const hasRooms = rooms.length > 0
  const slots = listSlots(notices, rooms)

  // A finger never leaves "over" anything, so its rooms are let go after a pause in its presses
  useEffect(() => {
    // Rooms of a mouse wait for the pointer to leave, and a list with none has nothing to let go
    if (!hasRooms || lastPointerType.current !== 'touch') {
      return undefined
    }
    const timer = window.setTimeout(() => {
      setRooms(NO_ROOMS)
    }, TOUCH_HOLD_MS)
    return (): void => {
      window.clearTimeout(timer)
    }
  }, [rooms, hasRooms])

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
        <div className={EMPTY_CLASS}>
          <p>You are all caught up.</p>
          <button
            className={QUIET_BUTTON_CLASS}
            onClick={() => {
              setRooms(NO_ROOMS)
              onRestore()
            }}
            type="button"
          >
            <span className={BUTTON_WORDS_CLASS}>Show the samples again</span>
          </button>
        </div>
      ) : (
        <ul
          className={LIST_CLASS}
          onPointerDown={(event) => {
            lastPointerType.current = event.pointerType
          }}
          onPointerLeave={(event) => {
            // A finger's lift is a leaving too, which the timer answers instead
            if (event.pointerType !== 'touch') {
              setRooms(NO_ROOMS)
            }
          }}
        >
          {slots.map((slot) =>
            // A room stands where a removed row stood, as tall as the row was
            slot.type === 'room' ? (
              <li
                aria-hidden="true"
                className={ROW_ROOM_CLASS}
                data-room={slot.id}
                key={slot.id}
                style={{ height: slot.height }}
              />
            ) : (
              <NoticeRow
                key={slot.notice.id}
                notice={slot.notice}
                onOpen={() => {
                  onOpenNotice(slot.notice.id)
                }}
                onRemove={(removal) => {
                  // A press keeps the row's room, unless it was the last row, which the empty line takes the place of
                  if (removal.isPress && notices.length > 1) {
                    setRooms((held) => [
                      ...held,
                      {
                        id: slot.notice.id,
                        index: slotIndexOf(slots, slot.notice.id),
                        height: removal.height,
                      },
                    ])
                  }
                  onRemoveNotice(slot.notice.id)
                }}
              />
            ),
          )}
        </ul>
      )}
    </>
  )
}
