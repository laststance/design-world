import type { ReactElement } from 'react'

import { STATUS_PANEL_CLASS } from './class-names.ts'

/** What {@link FeedHeader} draws. */
interface FeedHeaderProps {
  /** The name of the feed's state: Loading, Loaded, Filtered empty, Loading earlier, End of feed, New items or Error. */
  readonly phaseName: string
  /** How many events the feed holds that are not read. */
  readonly unreadCount: number
  /** The sentence the live region says: what the last press did. */
  readonly message: string
}

/**
 * The top of the specimen: its title, a sentence that says nothing is sent, and a status panel with the name of the
 * feed's state, the unread count and the live region that says each result in words. The panel keeps room for a long
 * sentence, so that one that wraps does not push the feed away from a button about to be pressed.
 *
 * The specimen draws it above the feed.
 *
 * @param props - The state's name, the unread count and the message.
 * @returns The header and the status panel.
 *
 * @example
 * ```tsx
 * <FeedHeader message="Ready." phaseName="Loaded" unreadCount={3} />
 * ```
 */
export function FeedHeader({
  phaseName,
  unreadCount,
  message,
}: FeedHeaderProps): ReactElement {
  return (
    <>
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold text-neutral-50">
          Workspace activity
        </h1>
        <p data-specimen-intro className="text-sm text-neutral-300">
          A pretend workspace of made-up people. Nothing is sent: each load is a
          wait that runs in this page.
        </p>
      </header>
      <div className={STATUS_PANEL_CLASS}>
        <p className="text-xs text-neutral-300">
          State:{' '}
          <strong className="font-semibold text-neutral-50" data-feed-phase="">
            {phaseName}
          </strong>{' '}
          · Unread:{' '}
          <strong className="font-semibold text-neutral-50 tabular-nums">
            {unreadCount}
          </strong>
        </p>
        <p className="mt-1 text-sm text-neutral-100" role="status">
          {message}
        </p>
      </div>
    </>
  )
}
