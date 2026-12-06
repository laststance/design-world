import { Popover } from '@base-ui/react/popover'
import { Tooltip } from '@base-ui/react/tooltip'
import type { ReactElement } from 'react'

import {
  BUTTON_WORDS_CLASS,
  QUIET_BUTTON_CLASS,
} from '../shared/overlay-class-names.ts'

import {
  EMPTY_CLASS,
  LIST_CLASS,
  PANEL_HEADER_CLASS,
  PANEL_TITLE_CLASS,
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
 * The notification center draws it inside its popover's popup.
 *
 * @param props - The notices, the tooltips' host and what each control does.
 * @returns The panel's parts.
 *
 * @example
 * ```tsx
 * <NoticePanel host={host} notices={notices} onMarkAll={markAll} onOpenNotice={open} onOpenSettings={settings} onRemoveNotice={remove} onRestore={restore} />
 * ```
 */
export function NoticePanel({
  notices,
  host,
  onMarkAll,
  onOpenSettings,
  onOpenNotice,
  onRemoveNotice,
  onRestore,
}: NoticePanelProps): ReactElement {
  const hasUnread = notices.some((notice) => notice.isUnread)
  return (
    <>
      <div className={PANEL_HEADER_CLASS}>
        <Popover.Title className={PANEL_TITLE_CLASS}>
          Notifications
        </Popover.Title>
        <div className="flex items-center">
          <Tooltip.Provider closeDelay={0} delay={TOOLTIP_DELAY_MS}>
            <HeaderAction
              host={host}
              icon="check-all"
              isIdle={!hasUnread}
              isStart
              name="Mark all as read"
              onPress={onMarkAll}
            />
            <HeaderAction
              host={host}
              icon="sliders"
              name="Notification settings"
              onPress={onOpenSettings}
            />
          </Tooltip.Provider>
        </div>
      </div>
      {notices.length === 0 ? (
        <div className={EMPTY_CLASS}>
          <p>You are all caught up.</p>
          <button
            className={QUIET_BUTTON_CLASS}
            onClick={onRestore}
            type="button"
          >
            <span className={BUTTON_WORDS_CLASS}>Show the samples again</span>
          </button>
        </div>
      ) : (
        <ul className={LIST_CLASS}>
          {notices.map((notice) => (
            <NoticeRow
              key={notice.id}
              notice={notice}
              onOpen={() => {
                onOpenNotice(notice.id)
              }}
              onRemove={() => {
                onRemoveNotice(notice.id)
              }}
            />
          ))}
        </ul>
      )}
    </>
  )
}
