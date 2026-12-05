import { Popover } from '@base-ui/react/popover'
import { useReducer, useRef, useState } from 'react'
import type { ReactElement } from 'react'

import { isEscapeOfPage } from '../escape-key.ts'
import { AppScreen } from '../shared/AppScreen.tsx'
import {
  NOTE_LINE_CLASS,
  PAGE_HEADING_CLASS,
  PAGE_TEXT_CLASS,
} from '../shared/overlay-class-names.ts'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  ACCOUNT_MARK_CLASS,
  APP_WINDOW_CLASS,
  BELL_CLASS,
  CONTENT_CLASS,
  NOTIFICATIONS_PAGE_CLASS,
  PANEL_CLASS,
  POPUP_HOST_CLASS,
  RAIL_CLASS,
  UNREAD_DOT_CLASS,
} from './class-names.ts'
import {
  bellName,
  INITIAL_NOTICE_STATE,
  noticeReducer,
  unreadCount,
  visibleNotices,
} from './notice-model.ts'
import { NoticeIcon } from './NoticeIcons.tsx'
import { NoticeKey } from './NoticeKey.tsx'
import { NoticePanel } from './NoticePanel.tsx'
import { SettingsDialog } from './SettingsDialog.tsx'
import { useNarrowWindow } from './use-narrow-window.ts'

/** How far the panel stands from the bell, in pixels. */
const PANEL_GAP_PX = 12

/** The room the panel keeps from the window's edges, in pixels. */
const PANEL_EDGE_PX = 8

/**
 * Notification center, Bell panel beside a rail: a made-up workspace with a narrow rail whose bell sits at its foot. The
 * bell is a toggle with `aria-expanded` and a dot while anything is unread, and its name says how many. It opens a
 * non-modal panel beside the rail (above it in a narrow window, as a sheet) that stays inside the window, scrolls its
 * list inside itself, closes on Escape and on a press outside, and gives the focus back to the bell. A row swaps its date
 * for a removal control under the pointer; the two header icons show their names after a short wait; Mark all as read
 * clears the dot; the settings icon opens a dialog over the dimmed panel, and the list follows what it saves. An empty
 * list says the reader is all caught up. A key under the window names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `notification-center--bell-rail-panel`. The state a specimen starts in decides whether the panel starts open.
 *
 * @param props - The state the specimen starts in.
 * @returns The fake application with its rail, its panel and its key.
 *
 * @example
 * ```tsx
 * <BellRailPanel initialState="open" />
 * ```
 */
export default function BellRailPanel({
  initialState,
}: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(noticeReducer, INITIAL_NOTICE_STATE)
  const [isOpen, setIsOpen] = useState(initialState === 'open')
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [host, setHost] = useState<HTMLDivElement | null>(null)
  const isNarrow = useNarrowWindow()
  const panel = useRef<HTMLDivElement>(null)
  const count = unreadCount(state)
  return (
    <AppScreen>
      <div className={NOTIFICATIONS_PAGE_CLASS}>
        <div className={APP_WINDOW_CLASS}>
          <nav aria-label="Workspace" className={RAIL_CLASS}>
            <Popover.Root
              modal={false}
              onOpenChange={(open) => {
                // While the settings dialog is over the panel, a press or a key aimed at the dialog is not the panel's
                if (!open && isSettingsOpen) {
                  return
                }
                setIsOpen(open)
              }}
              open={isOpen}
            >
              <Popover.Trigger
                aria-label={bellName(count)}
                className={BELL_CLASS}
                data-specimen-start={isOpen ? undefined : ''}
              >
                <NoticeIcon className="size-5" name="bell" />
                {count > 0 ? (
                  <span aria-hidden="true" className={UNREAD_DOT_CLASS} />
                ) : null}
              </Popover.Trigger>
              <Popover.Portal container={host}>
                <Popover.Positioner
                  align={isNarrow ? 'start' : 'end'}
                  className="z-30"
                  collisionPadding={PANEL_EDGE_PX}
                  side={isNarrow ? 'top' : 'right'}
                  sideOffset={PANEL_GAP_PX}
                >
                  <Popover.Popup
                    className={PANEL_CLASS}
                    data-specimen-overlay=""
                    initialFocus={panel}
                    onKeyDownCapture={(event) => {
                      // A header control's tooltip takes Escape on its own control even while it is closed, so the panel
                      // takes it here, unless a tooltip is showing (it goes first) or the settings dialog is over the panel
                      if (
                        isEscapeOfPage(event.nativeEvent) &&
                        !isSettingsOpen &&
                        (host?.querySelector('[role="tooltip"]') ?? null) ===
                          null
                      ) {
                        setIsOpen(false)
                      }
                    }}
                    ref={panel}
                  >
                    <NoticePanel
                      host={host}
                      notices={visibleNotices(state)}
                      onMarkAll={() => {
                        dispatch({ type: 'mark-all-read' })
                      }}
                      onOpenNotice={(id) => {
                        dispatch({ type: 'open', id })
                      }}
                      onOpenSettings={() => {
                        setIsSettingsOpen(true)
                      }}
                      onRemoveNotice={(id) => {
                        dispatch({ type: 'dismiss', id })
                      }}
                      onRestore={() => {
                        dispatch({ type: 'restore-samples' })
                      }}
                    />
                  </Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </Popover.Root>
            <span aria-hidden="true" className={ACCOUNT_MARK_CLASS} />
          </nav>
          <div className={CONTENT_CLASS}>
            <h1 className={PAGE_HEADING_CLASS}>Home</h1>
            <p className={PAGE_TEXT_CLASS}>
              A made-up workspace. The bell at the foot of the rail opens its
              notifications beside it.
            </p>
            <p className={NOTE_LINE_CLASS} role="status">
              {state.note}
            </p>
          </div>
          {/* Every popup of the specimen is drawn here, inside the window, so that no part of the page lies outside a landmark */}
          <div className={POPUP_HOST_CLASS} ref={setHost} />
        </div>
        <NoticeKey />
      </div>
      <SettingsDialog
        hearsComments={state.hearsComments}
        hearsTasks={state.hearsTasks}
        isOpen={isSettingsOpen}
        onOpenChange={setIsSettingsOpen}
        onSave={(hearsTasks, hearsComments) => {
          dispatch({ type: 'save-settings', hearsTasks, hearsComments })
        }}
      />
    </AppScreen>
  )
}
