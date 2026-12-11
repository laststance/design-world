import { Popover } from '@base-ui/react/popover'
import { useEffect, useReducer, useRef, useState } from 'react'
import type { ReactElement } from 'react'

import { isEscapeOfPage } from '../escape-key.ts'
import { AppScreen } from '../shared/AppScreen.tsx'
import { neighbourOf } from '../shared/list-neighbour.ts'
import {
  PAGE_HEADING_CLASS,
  PAGE_TEXT_CLASS,
} from '../shared/overlay-class-names.ts'
import { ReservedNote } from '../shared/ReservedNote.tsx'
import { useMediaMatch } from '../shared/use-media-match.ts'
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
  canPanelTakeEscape,
  INITIAL_NOTICE_STATE,
  NOTE_SENTENCES,
  noticeReducer,
  unreadCount,
  visibleNotices,
} from './notice-model.ts'
import { NoticeIcon } from './NoticeIcons.tsx'
import { NoticeKey } from './NoticeKey.tsx'
import { NoticePanel } from './NoticePanel.tsx'
import { SettingsDialog } from './SettingsDialog.tsx'

/** The media query of a window narrower than a tablet's: where the panel becomes a sheet above the bell. */
const NARROW_QUERY = '(max-width: 639px)'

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
  const [appWindow, setAppWindow] = useState<HTMLDivElement | null>(null)
  const [host, setHost] = useState<HTMLDivElement | null>(null)
  const isNarrow = useMediaMatch(NARROW_QUERY)
  const panel = useRef<HTMLDivElement>(null)
  const settingsTrigger = useRef<HTMLButtonElement>(null)
  // The id of the element that takes the focus once the next draw has put it on the page; the panel when none is named
  const pendingFocusId = useRef<string | null>(null)
  const count = unreadCount(state)

  // A control that left the page hands the focus on once its replacement is there, so that it never falls to the page's
  // body, which would close the panel
  useEffect(() => {
    const target = pendingFocusId.current
    pendingFocusId.current = null
    // Only a draw that follows a request moves the focus
    if (target !== null) {
      const element = document.getElementById(target) ?? panel.current
      element?.focus()
    }
  })

  return (
    <AppScreen>
      <div className={NOTIFICATIONS_PAGE_CLASS}>
        <header className="flex flex-col gap-1">
          <h1 className={PAGE_HEADING_CLASS}>Home</h1>
          <p className={PAGE_TEXT_CLASS} data-specimen-intro>
            A made-up workspace. The bell at the foot of the rail opens its
            notifications beside it.
          </p>
        </header>
        <div className={APP_WINDOW_CLASS} ref={setAppWindow}>
          <nav aria-label="Workspace" className={RAIL_CLASS}>
            <Popover.Root
              modal={false}
              onOpenChange={(open, eventDetails) => {
                // While the settings dialog is over the panel, cancel the popover's dismiss and let Escape propagate to the dialog
                if (!open && isSettingsOpen) {
                  eventDetails.cancel()
                  eventDetails.allowPropagation()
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
                  className="z-20"
                  collisionBoundary={appWindow ?? 'clipping-ancestors'}
                  collisionPadding={PANEL_EDGE_PX}
                  side={isNarrow ? 'top' : 'right'}
                  sideOffset={PANEL_GAP_PX}
                >
                  <Popover.Popup
                    className={PANEL_CLASS}
                    data-covers-by-design="the entry is the notification panel itself, and its open list lies over the page it belongs to"
                    data-specimen-overlay=""
                    initialFocus={panel}
                    onKeyDownCapture={(event) => {
                      // A header control's tooltip takes Escape on its own control even while it is closed, so the panel
                      // asks here whether the key is its own
                      if (
                        canPanelTakeEscape({
                          isEscape: isEscapeOfPage(event.nativeEvent),
                          isSettingsOpen,
                          isTooltipShowing:
                            (host?.querySelector('[role="tooltip"]') ??
                              null) !== null,
                        })
                      ) {
                        setIsOpen(false)
                      }
                    }}
                    ref={panel}
                  >
                    <NoticePanel
                      boundary={appWindow}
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
                        // The row is leaving: the focus goes to its neighbour, or to the panel when none is left, before
                        // the row goes, so that the focus is never on the page's body, which would close the panel. It
                        // goes with no scroll: near the window's foot the list scrolled to the neighbour and slid
                        // another row's Remove under the finger (#657)
                        const next = neighbourOf(
                          visibleNotices(state).map((notice) => notice.id),
                          id,
                        )
                        const target =
                          next === null
                            ? panel.current
                            : document.getElementById(`notice-row-${next}`)
                        target?.focus({ preventScroll: true })
                        dispatch({ type: 'dismiss', id })
                      }}
                      onRestore={() => {
                        // The button that was pressed goes with the empty list: the panel holds the focus until the
                        // first row is there
                        panel.current?.focus()
                        pendingFocusId.current = 'notice-row-summary'
                        dispatch({ type: 'restore-samples' })
                      }}
                      settingsTriggerRef={settingsTrigger}
                    />
                  </Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </Popover.Root>
            <span aria-hidden="true" className={ACCOUNT_MARK_CLASS} />
          </nav>
          <div className={CONTENT_CLASS} />
          {/* Every popup of the specimen is drawn here, inside the window, so that no part of the page lies outside a landmark */}
          <div className={POPUP_HOST_CLASS} ref={setHost} />
        </div>
        {/* The live line sits outside the window with its height reserved, so actions report cleanly without shifting the key */}
        <ReservedNote sentences={NOTE_SENTENCES} words={state.note} />
        <NoticeKey />
      </div>
      <SettingsDialog
        finalFocus={settingsTrigger}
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
