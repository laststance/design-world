import type { ReactElement } from 'react'

import {
  filteredEmptyTextOf,
  groupByDay,
  hasEarlier,
  isAtStart,
  phaseOf,
  SKELETON_ROWS,
  visibleEvents,
} from './feed-model.ts'
import type { FeedState } from './feed-model.ts'
import { FeedList } from './FeedList.tsx'
import {
  EndOfFeed,
  ErrorPanel,
  FilteredEmpty,
  LoadEarlier,
  SkeletonRows,
} from './FeedNotices.tsx'

/** What {@link FeedBody} draws. */
interface FeedBodyProps {
  /** The feed's state. */
  readonly state: FeedState
  /** Called with an event's id when its dot button is pressed. */
  readonly onToggleRead: (id: string) => void
  /** Called when Load earlier is pressed. */
  readonly onLoadEarlier: () => void
  /** Called when Try again is pressed. */
  readonly onRetry: () => void
}

/**
 * What the feed shows under its chips and banner: the loading skeleton, the error of a first load, or the list of days
 * with what follows it (the panel of a filter that matched nothing, the error of a page of older events, the Load earlier
 * button, or the line that says the history has an end).
 *
 * The specimen draws it inside the feed's card.
 *
 * @param props - The state and the handlers.
 * @returns The skeleton, the error, or the list and its notices.
 *
 * @example
 * ```tsx
 * <FeedBody onLoadEarlier={load} onRetry={retry} onToggleRead={toggle} state={state} />
 * ```
 */
export function FeedBody({
  state,
  onToggleRead,
  onLoadEarlier,
  onRetry,
}: FeedBodyProps): ReactElement {
  // A load from nothing shows placeholders, and its failure shows the error alone
  if (phaseOf(state) === 'loading') {
    return <SkeletonRows isPulsing rows={SKELETON_ROWS} />
  }
  // A failed first load leaves nothing to list, so the error stands alone
  if (state.error === 'reload') {
    return <ErrorPanel kind="reload" onRetry={onRetry} />
  }
  const shown = visibleEvents(state)
  return (
    <>
      {shown.length > 0 ? (
        <FeedList groups={groupByDay(shown)} onToggleRead={onToggleRead} />
      ) : (
        <FilteredEmpty text={filteredEmptyTextOf(state)} />
      )}
      <FeedFoot onLoadEarlier={onLoadEarlier} onRetry={onRetry} state={state} />
    </>
  )
}

/**
 * What stands at the foot of the list: the error of a page of older events, the Load earlier button, the line at the end
 * of the history, or nothing.
 *
 * @param props - The state and the handlers.
 * @returns The foot, or `null` when there is none.
 */
function FeedFoot({
  state,
  onLoadEarlier,
  onRetry,
}: Omit<FeedBodyProps, 'onToggleRead'>): ReactElement | null {
  // A failed page of older events names what failed and offers Try again
  if (state.error === 'earlier') {
    return <ErrorPanel kind="earlier" onRetry={onRetry} />
  }
  // While older events are left, the foot offers to load them
  if (hasEarlier(state)) {
    return (
      <LoadEarlier isLoading={state.pending !== null} onLoad={onLoadEarlier} />
    )
  }
  return isAtStart(state) ? <EndOfFeed /> : null
}
