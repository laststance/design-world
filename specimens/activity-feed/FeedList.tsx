import type { ReactElement } from 'react'

import { DAY_HEADING_CLASS, ROW_LIST_CLASS } from './class-names.ts'
import type { DayGroup } from './feed-model.ts'
import { FeedRow } from './FeedRow.tsx'

/** What {@link FeedList} draws. */
interface FeedListProps {
  /** The events the filter lets through, grouped under their days. */
  readonly groups: readonly DayGroup[]
  /** Called with an event's id when its dot button is pressed. */
  readonly onToggleRead: (id: string) => void
}

/**
 * The list of the feed: each day has a heading and a list of rows under it, newest first, so that a screen reader's list
 * of headings is a list of days and each list tells its own count.
 *
 * The specimen draws it whenever the feed holds an event the filter lets through.
 *
 * @param props - The day groups and the handler of the dot buttons.
 * @returns The day headings and their lists.
 *
 * @example
 * ```tsx
 * <FeedList groups={groupByDay(visibleEvents(state))} onToggleRead={toggle} />
 * ```
 */
export function FeedList({
  groups,
  onToggleRead,
}: FeedListProps): ReactElement {
  return (
    <div className="flex flex-col gap-4">
      {groups.map((group) => (
        <div key={group.dayLabel}>
          <h3 className={DAY_HEADING_CLASS}>{group.dayLabel}</h3>
          <ul className={ROW_LIST_CLASS}>
            {group.events.map((event) => (
              <FeedRow
                event={event}
                key={event.id}
                onToggleRead={onToggleRead}
              />
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}
