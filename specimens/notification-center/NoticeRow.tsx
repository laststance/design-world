import { Button } from '@base-ui/react/button'
import type { ReactElement } from 'react'

import { CloseIcon } from '../shared/overlay-icons.tsx'

import {
  ROW_BUTTON_CLASS,
  ROW_CLASS,
  ROW_DATE_CLASS,
  ROW_DOT_CLASS,
  ROW_MARK_CLASS,
  ROW_REMOVE_CLASS,
  ROW_STATUS_CLASS,
  ROW_TITLE_CLASS,
  ROW_WORDS_CLASS,
} from './class-names.ts'
import type { Notice, RowRemoval } from './notice-model.ts'
import { NoticeIcon } from './NoticeIcons.tsx'

/** What {@link NoticeRow} draws. */
interface NoticeRowProps {
  /** The notice the row stands for. */
  readonly notice: Notice
  /** What a press on the row does: open the notice. */
  readonly onOpen: () => void
  /** What the removal control does; it is told whether a pointer pressed it and how tall the row was. */
  readonly onRemove: (removal: RowRemoval) => void
}

/**
 * One row of the notification list: a round mark with a dot while unread, the title on one line, the status under it and
 * the date at the end. A pointer that can rest on the row swaps the date for a removal control, and so does the
 * keyboard when the focus is in the row; a finger has the control always and finds the date in the status line.
 *
 * The notification panel draws one for each notice.
 *
 * @param props - The notice, what opening it does and what removing it does.
 * @returns The row.
 *
 * @example
 * ```tsx
 * <NoticeRow notice={notice} onOpen={open} onRemove={remove} />
 * ```
 */
export function NoticeRow({
  notice,
  onOpen,
  onRemove,
}: NoticeRowProps): ReactElement {
  return (
    <li className={ROW_CLASS}>
      <Button
        className={ROW_BUTTON_CLASS}
        id={`notice-row-${notice.id}`}
        onClick={onOpen}
      >
        <span aria-hidden="true" className={ROW_MARK_CLASS}>
          <NoticeIcon
            className="size-5"
            name={notice.kind === 'task' ? 'task' : 'comment'}
          />
          {notice.isUnread ? <span className={ROW_DOT_CLASS} /> : null}
        </span>
        <span className={ROW_WORDS_CLASS}>
          <span className={ROW_TITLE_CLASS}>
            {/* The dot is a picture, so a reader who hears the row is told in words */}
            {notice.isUnread ? <span className="sr-only">Unread: </span> : null}
            {notice.title}
          </span>
          <span className={ROW_STATUS_CLASS}>
            {notice.status}
            <span className="hidden any-pointer-coarse:inline">
              , {notice.when}
            </span>
          </span>
        </span>
        <span className={ROW_DATE_CLASS}>{notice.when}</span>
      </Button>
      <Button
        aria-label={`Remove: ${notice.title}`}
        className={ROW_REMOVE_CLASS}
        onClick={(event) => {
          onRemove({
            // A press (detail above 0) is a pointer's; the keyboard's has none
            isPress: event.detail > 0,
            height:
              event.currentTarget.closest('li')?.getBoundingClientRect()
                .height ?? 0,
          })
        }}
      >
        <CloseIcon className="size-4" />
      </Button>
    </li>
  )
}
