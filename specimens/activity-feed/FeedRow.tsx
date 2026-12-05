import type { ReactElement } from 'react'

import {
  AVATAR_CLASS,
  DOT_BUTTON_CLASS,
  DOT_CLASS,
  FACTS_CLASS,
  ROW_CLASS,
  ROW_TEXT_CLASS,
  SENTENCE_CLASS,
  UNREAD_WORD_CLASS,
} from './class-names.ts'
import type { FeedEvent } from './feed-events.ts'
import { KIND_LABELS, initialsOf, readToggleNameOf } from './feed-model.ts'

/** What {@link RowFace} draws. */
interface RowFaceProps {
  /** The event the face tells. */
  readonly event: FeedEvent
}

/**
 * The face of a row: the initials of the person, the sentence of who did what to which thing, and the line of facts under
 * it (the time, the kind of event and, for an unread one, the word Unread). It holds nothing that takes focus, so the
 * state key draws it too.
 *
 * @param props - The event.
 * @returns The picture of the person and the words of the row.
 *
 * @example
 * ```tsx
 * <RowFace event={event} />
 * ```
 */
function RowFace({ event }: RowFaceProps): ReactElement {
  return (
    <>
      <span aria-hidden="true" className={AVATAR_CLASS}>
        {initialsOf(event.actor)}
      </span>
      <div className={ROW_TEXT_CLASS}>
        <p className={SENTENCE_CLASS}>
          <strong className="font-semibold text-neutral-50">
            {event.actor}
          </strong>{' '}
          {event.action}{' '}
          <span className="font-medium text-neutral-50">{event.target}</span>
        </p>
        <p className={FACTS_CLASS}>
          <time dateTime={event.time}>{event.time}</time> ·{' '}
          {KIND_LABELS[event.kind]}
          {event.isUnread ? (
            <>
              {' '}
              · <span className={UNREAD_WORD_CLASS}>Unread</span>
            </>
          ) : null}
        </p>
      </div>
    </>
  )
}

/** What {@link FeedRow} draws. */
interface FeedRowProps {
  /** The event the row tells. */
  readonly event: FeedEvent
  /** Called with the event's id when the dot button is pressed. */
  readonly onToggleRead: (id: string) => void
}

/**
 * One row of the feed: the face and a dot button that flips the event between read and unread. The row is a list item
 * that takes focus only when the page sends it there (`tabIndex` -1), so that new rows are not extra Tab stops.
 *
 * The list draws one for each event the filter lets through.
 *
 * @param props - The event and the handler of the dot button.
 * @returns The list item.
 *
 * @example
 * ```tsx
 * <FeedRow event={event} onToggleRead={(id) => dispatch({ type: 'toggle-read', id })} />
 * ```
 */
export function FeedRow({ event, onToggleRead }: FeedRowProps): ReactElement {
  const unreadMark = event.isUnread ? '' : undefined
  return (
    <li
      className={ROW_CLASS}
      data-event-id={event.id}
      data-unread={unreadMark}
      tabIndex={-1}
    >
      <RowFace event={event} />
      <button
        aria-label={readToggleNameOf(event)}
        className={DOT_BUTTON_CLASS}
        data-unread={unreadMark}
        onClick={() => {
          onToggleRead(event.id)
        }}
        type="button"
      >
        <span aria-hidden="true" className={DOT_CLASS} />
      </button>
    </li>
  )
}
