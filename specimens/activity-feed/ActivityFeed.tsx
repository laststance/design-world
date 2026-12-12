import { useEffect, useReducer, useRef } from 'react'
import type { ReactElement } from 'react'
import { flushSync } from 'react-dom'

import { AppScreen } from '../shared/AppScreen.tsx'

import { FEED_CARD_CLASS } from './class-names.ts'
import { focusAnchor, focusRow } from './feed-dom.ts'
import {
  PHASE_NAMES,
  canArrive,
  feedReducer,
  initialFeedState,
  phaseOf,
  unreadCountOf,
} from './feed-model.ts'
import { FeedBody } from './FeedBody.tsx'
import { DemoControls, FilterChips } from './FeedControls.tsx'
import { FeedHeader } from './FeedHeader.tsx'
import { NewItemsSlot } from './FeedNotices.tsx'
import { StateKey } from './StateKey.tsx'
import { useFeedRequests } from './use-feed-requests.ts'

/**
 * Activity feed, Workspace: the feed of a pretend workspace. Events come newest first under day headings, each reading as
 * who did what to which thing, with a dot that marks it unread and a button that flips it. Chips narrow the list to
 * mentions or files, and a filter that matches nothing says what it looked in and points at Load earlier. Load earlier
 * adds older days until the feed says it has reached the start. New events wait behind a banner that says how many, and
 * join the top of the list only when the banner is pressed. The banner has a slot of its own above the list, which holds
 * a quiet "Up to date" line while nothing waits, so that the list never moves when events arrive. A load shows a
 * skeleton, and a failed load keeps what is on the page, names what failed and offers Try again. A live region says each
 * result in words, and a key under the feed names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `activity-feed--workspace`. The
 * state a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with its feed, its controls and its key.
 *
 * @example
 * ```tsx
 * <ActivityFeed />
 * ```
 */
export default function ActivityFeed(): ReactElement {
  const [state, dispatch] = useReducer(feedReducer, undefined, initialFeedState)
  const rootRef = useRef<HTMLDivElement>(null)
  useFeedRequests(state.pending, dispatch)

  // After a page of older events or the new events are in, focus goes to the first of them
  useEffect(() => {
    // A state with no request has nowhere to send focus
    if (state.focus !== null) {
      focusRow(rootRef.current, state.focus.eventId)
    }
  }, [state.focus])

  const isLoading = state.pending !== null

  const retry = (): void => {
    // The Try again button is gone once the request starts, so focus goes where its place is taken
    const anchor = state.error === 'reload' ? 'heading' : 'load-more'
    flushSync(() => {
      dispatch({ type: 'retry' })
    })
    focusAnchor(rootRef.current, anchor)
  }

  return (
    <AppScreen>
      <div className="flex flex-col gap-5 px-4 py-5 md:px-6" ref={rootRef}>
        <div className="flex w-full max-w-3xl flex-col gap-5">
          <FeedHeader
            message={state.message}
            phaseName={PHASE_NAMES[phaseOf(state)]}
            unreadCount={unreadCountOf(state)}
          />
          <DemoControls
            canArrive={canArrive(state)}
            isLoading={isLoading}
            onArrive={() => {
              dispatch({ type: 'arrive' })
            }}
            onReload={() => {
              dispatch({ type: 'reload' })
            }}
            onToggleFailure={() => {
              dispatch({ type: 'toggle-failure' })
            }}
            willFail={state.failNext}
          />
          <section
            aria-busy={isLoading}
            aria-labelledby="feed-heading"
            className={FEED_CARD_CLASS}
          >
            <h2
              className="text-base font-semibold text-neutral-50"
              data-focus-anchor="heading"
              id="feed-heading"
              tabIndex={-1}
            >
              Tidewater Crew
            </h2>
            <FilterChips
              filter={state.filter}
              onFilter={(filter) => {
                dispatch({ type: 'filter', filter })
              }}
            />
            <NewItemsSlot
              count={state.incoming.length}
              isLoading={isLoading}
              onShow={() => {
                dispatch({ type: 'show-new' })
              }}
            />
            <FeedBody
              onLoadEarlier={() => {
                dispatch({ type: 'load-earlier' })
              }}
              onRetry={retry}
              onToggleRead={(id) => {
                dispatch({ type: 'toggle-read', id })
              }}
              state={state}
            />
          </section>
        </div>
        <StateKey />
      </div>
    </AppScreen>
  )
}
