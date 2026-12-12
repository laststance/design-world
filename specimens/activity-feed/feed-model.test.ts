import { expect, test } from 'vitest'

import { FIRST_PAGE } from './feed-events.ts'
import {
  countOf,
  feedReducer,
  filteredEmptyTextOf,
  groupByDay,
  hasEarlier,
  initialFeedState,
  initialsOf,
  isAtStart,
  phaseOf,
  readToggleNameOf,
  sentenceOf,
  unreadCountOf,
  visibleEvents,
} from './feed-model.ts'
import type { FeedAction, FeedState } from './feed-model.ts'

/**
 * Applies actions one after the other, as the specimen's reducer receives them.
 *
 * @param actions - The actions, in order.
 * @param from - The state to start from.
 * @returns The state after the last action.
 */
function run(
  actions: readonly FeedAction[],
  from: FeedState = initialFeedState(),
): FeedState {
  return actions.reduce(feedReducer, from)
}

/**
 * Starts a load of older events and lets it end, as the specimen's timer does.
 *
 * @param state - The state before.
 * @returns The state after the page of older events is in.
 */
function withEarlierLoaded(state: FeedState): FeedState {
  const started = feedReducer(state, { type: 'load-earlier' })
  return feedReducer(started, {
    type: 'settle',
    requestId: started.requestCount,
  })
}

test('a new feed holds the six events of today and yesterday, three of them unread', () => {
  // Arrange
  const state = initialFeedState()

  // Act
  const unread = unreadCountOf(state)

  // Assert
  expect(state.events.map((event) => event.id)).toEqual([
    'e1',
    'e2',
    'e3',
    'e4',
    'e5',
    'e6',
  ])
  expect(unread).toBe(3)
  expect(phaseOf(state)).toBe('loaded')
})

test('events are grouped under Today and Yesterday in the order they stand', () => {
  // Arrange
  const events = FIRST_PAGE

  // Act
  const groups = groupByDay(events)

  // Assert
  expect(groups.map((group) => group.dayLabel)).toEqual(['Today', 'Yesterday'])
  expect(groups[0]?.events.map((event) => event.id)).toEqual(['e1', 'e2', 'e3'])
  expect(groups[1]?.events.map((event) => event.id)).toEqual(['e4', 'e5', 'e6'])
})

test('an event reads as who did what to which thing', () => {
  // Arrange
  const event = FIRST_PAGE[0]
  // A first page without an event is a mistake the test must show
  if (event === undefined) {
    throw new Error('The first page has no event.')
  }

  // Act
  const sentence = sentenceOf(event)

  // Assert
  expect(sentence).toBe('Odalys Brandt commented on Launch checklist')
})

test('the dot button is named after what it does and the event it belongs to', () => {
  // Arrange
  const unreadEvent = FIRST_PAGE[0]
  const readEvent = FIRST_PAGE[2]
  // A first page without these events is a mistake the test must show
  if (unreadEvent === undefined || readEvent === undefined) {
    throw new Error('The first page lacks an event.')
  }

  // Act
  const unreadName = readToggleNameOf(unreadEvent)
  const readName = readToggleNameOf(readEvent)

  // Assert
  expect(unreadName).toBe(
    'Mark as read: Odalys Brandt commented on Launch checklist',
  )
  expect(readName).toBe(
    'Mark as unread: Tavi Lindqvist closed the task Fix footer links',
  )
})

test('initials are the first letters of the first two words of a name', () => {
  // Arrange
  const name = 'Yusra Delacroix'

  // Act
  const initials = initialsOf(name)

  // Assert
  expect(initials).toBe('YD')
})

test('a count says event for one and events for more', () => {
  // Arrange
  const one = 1
  const three = 3

  // Act
  const single = countOf(one, 'event')
  const plural = countOf(three, 'event')

  // Assert
  expect(single).toBe('1 event')
  expect(plural).toBe('3 events')
})

test('marking an unread event read lowers the unread count and says so', () => {
  // Arrange
  const state = initialFeedState()

  // Act
  const next = feedReducer(state, { type: 'toggle-read', id: 'e1' })

  // Assert
  expect(unreadCountOf(next)).toBe(2)
  expect(next.message).toBe(
    'Marked as read: Odalys Brandt commented on Launch checklist.',
  )
})

test('marking the same event again makes it unread, so the dot works both ways', () => {
  // Arrange
  const read = feedReducer(initialFeedState(), {
    type: 'toggle-read',
    id: 'e1',
  })

  // Act
  const unreadAgain = feedReducer(read, { type: 'toggle-read', id: 'e1' })

  // Assert
  expect(unreadCountOf(unreadAgain)).toBe(3)
  expect(unreadAgain.message).toBe(
    'Marked as unread: Odalys Brandt commented on Launch checklist.',
  )
})

test('marking an id that no event has leaves the feed as it was', () => {
  // Arrange
  const state = initialFeedState()

  // Act
  const next = feedReducer(state, { type: 'toggle-read', id: 'nope' })

  // Assert
  expect(next).toBe(state)
})

test('the Files chip lets through the two file events of the first page', () => {
  // Arrange
  const state = initialFeedState()

  // Act
  const next = feedReducer(state, { type: 'filter', filter: 'files' })

  // Assert
  expect(visibleEvents(next).map((event) => event.id)).toEqual(['e2', 'e4'])
  expect(next.message).toBe('Showing 2 of 6 loaded events: file events.')
})

test('the Mentions chip matches nothing on the first page and points at Load earlier', () => {
  // Arrange
  const state = initialFeedState()

  // Act
  const next = feedReducer(state, { type: 'filter', filter: 'mentions' })

  // Assert
  expect(visibleEvents(next)).toEqual([])
  expect(phaseOf(next)).toBe('filtered-empty')
  expect(next.message).toBe(
    'No mentions in the 6 events loaded so far. Load earlier events to look further back.',
  )
})

test('once every page is loaded a filter that matches nothing says the history holds none', () => {
  // Arrange
  const allLoaded = withEarlierLoaded(withEarlierLoaded(initialFeedState()))
  const noMentions = {
    ...allLoaded,
    events: allLoaded.events.filter((event) => event.kind !== 'mention'),
    filter: 'mentions' as const,
  }

  // Act
  const text = filteredEmptyTextOf(noMentions)

  // Assert
  expect(text).toBe("No mentions anywhere in this workspace's history.")
})

test('a chip pressed after the first load failed keeps the status line on the failure the error box shows', () => {
  // Arrange
  const armed = feedReducer(initialFeedState(), { type: 'toggle-failure' })
  const failed = run(
    [{ type: 'reload' }, { type: 'settle', requestId: 1 }],
    armed,
  )

  // Act
  const next = feedReducer(failed, { type: 'filter', filter: 'mentions' })

  // Assert
  expect(next.error).toBe('reload')
  expect(next.message).toBe(
    'Could not load the feed. Press Try again to ask once more.',
  )
})

test('the All chip shows every event and counts them', () => {
  // Arrange
  const filtered = feedReducer(initialFeedState(), {
    type: 'filter',
    filter: 'files',
  })

  // Act
  const next = feedReducer(filtered, { type: 'filter', filter: 'all' })

  // Assert
  expect(visibleEvents(next)).toHaveLength(6)
  expect(next.message).toBe('Showing all 6 events.')
})

test('Load earlier puts a request on its way and the feed is loading earlier', () => {
  // Arrange
  const state = initialFeedState()

  // Act
  const next = feedReducer(state, { type: 'load-earlier' })

  // Assert
  expect(next.pending).toEqual({ id: 1, kind: 'earlier' })
  expect(phaseOf(next)).toBe('loading-earlier')
  expect(next.message).toBe('Loading earlier events.')
})

test('a second Load earlier while one is on its way changes nothing', () => {
  // Arrange
  const loading = feedReducer(initialFeedState(), { type: 'load-earlier' })

  // Act
  const next = feedReducer(loading, { type: 'load-earlier' })

  // Assert
  expect(next).toBe(loading)
})

test('the first page of older events adds Thursday below Yesterday and sends focus to its first row', () => {
  // Arrange
  const state = initialFeedState()

  // Act
  const next = withEarlierLoaded(state)

  // Assert
  expect(next.events.map((event) => event.id)).toEqual([
    'e1',
    'e2',
    'e3',
    'e4',
    'e5',
    'e6',
    'e7',
    'e8',
    'e9',
  ])
  expect(groupByDay(next.events).map((group) => group.dayLabel)).toEqual([
    'Today',
    'Yesterday',
    'Thursday',
  ])
  expect(next.focus).toEqual({ eventId: 'e7' })
  expect(next.message).toBe('Loaded 3 earlier events.')
  expect(hasEarlier(next)).toBe(true)
})

test('after Thursday the Mentions chip finds the mention Kesh Rao left', () => {
  // Arrange
  const loaded = withEarlierLoaded(initialFeedState())

  // Act
  const next = feedReducer(loaded, { type: 'filter', filter: 'mentions' })

  // Assert
  expect(visibleEvents(next).map((event) => event.id)).toEqual(['e7'])
})

test('the second page of older events reaches the start of the history and says so', () => {
  // Arrange
  const state = withEarlierLoaded(initialFeedState())

  // Act
  const next = withEarlierLoaded(state)

  // Assert
  expect(isAtStart(next)).toBe(true)
  expect(hasEarlier(next)).toBe(false)
  expect(phaseOf(next)).toBe('end-of-feed')
  expect(next.message).toBe(
    'Loaded 2 earlier events. This is the start of the history.',
  )
})

test('Load earlier at the start of the history changes nothing', () => {
  // Arrange
  const atStart = withEarlierLoaded(withEarlierLoaded(initialFeedState()))

  // Act
  const next = feedReducer(atStart, { type: 'load-earlier' })

  // Assert
  expect(next).toBe(atStart)
})

test('a failed load of older events keeps the events and offers a retry', () => {
  // Arrange
  const armed = feedReducer(initialFeedState(), { type: 'toggle-failure' })
  const loading = feedReducer(armed, { type: 'load-earlier' })

  // Act
  const failed = feedReducer(loading, { type: 'settle', requestId: 1 })

  // Assert
  expect(failed.error).toBe('earlier')
  expect(failed.events).toHaveLength(6)
  expect(phaseOf(failed)).toBe('error')
  expect(failed.failNext).toBe(false)
  expect(failed.message).toBe(
    'Could not load earlier events. The events above are still here. Press Try again to ask once more.',
  )
})

test('Try again after a failure loads the older events', () => {
  // Arrange
  const armed = feedReducer(initialFeedState(), { type: 'toggle-failure' })
  const failed = run(
    [{ type: 'load-earlier' }, { type: 'settle', requestId: 1 }],
    armed,
  )

  // Act
  const retrying = feedReducer(failed, { type: 'retry' })
  const done = feedReducer(retrying, { type: 'settle', requestId: 2 })

  // Assert
  expect(retrying.error).toBeNull()
  expect(done.events).toHaveLength(9)
  expect(done.error).toBeNull()
})

test('the failure switch says whether the next load will fail', () => {
  // Arrange
  const state = initialFeedState()

  // Act
  const on = feedReducer(state, { type: 'toggle-failure' })
  const off = feedReducer(on, { type: 'toggle-failure' })

  // Assert
  expect(on.failNext).toBe(true)
  expect(on.message).toBe(
    'The next load will fail, so that you can see the error state.',
  )
  expect(off.failNext).toBe(false)
  expect(off.message).toBe('The next load will work.')
})

test('a reload empties the feed and shows the loading state until it settles', () => {
  // Arrange
  const state = initialFeedState()

  // Act
  const loading = feedReducer(state, { type: 'reload' })
  const done = feedReducer(loading, { type: 'settle', requestId: 1 })

  // Assert
  expect(loading.events).toEqual([])
  expect(phaseOf(loading)).toBe('loading')
  expect(done.events).toHaveLength(6)
  expect(done.message).toBe('Feed loaded: 6 events.')
})

test('a failed reload leaves an empty feed with an error to retry', () => {
  // Arrange
  const armed = feedReducer(initialFeedState(), { type: 'toggle-failure' })

  // Act
  const failed = run(
    [{ type: 'reload' }, { type: 'settle', requestId: 1 }],
    armed,
  )

  // Assert
  expect(failed.error).toBe('reload')
  expect(failed.events).toEqual([])
  expect(failed.message).toBe(
    'Could not load the feed. Press Try again to ask once more.',
  )
})

test('a timer that ends late for an older request is ignored', () => {
  // Arrange
  const loading = feedReducer(initialFeedState(), { type: 'load-earlier' })

  // Act
  const next = feedReducer(loading, { type: 'settle', requestId: 99 })

  // Assert
  expect(next).toBe(loading)
})

test('Try again with nothing failed changes nothing', () => {
  // Arrange
  const state = initialFeedState()

  // Act
  const next = feedReducer(state, { type: 'retry' })

  // Assert
  expect(next).toBe(state)
})

test('two new items wait behind a banner and the list is not changed', () => {
  // Arrange
  const state = initialFeedState()

  // Act
  const next = feedReducer(state, { type: 'arrive' })

  // Assert
  expect(next.incoming.map((event) => event.id)).toEqual(['n1-1', 'n1-2'])
  expect(next.events).toBe(state.events)
  expect(phaseOf(next)).toBe('new-items')
  expect(next.message).toBe(
    '2 new items arrived. Press the banner to show them.',
  )
})

test('a second arrival while the banner waits changes nothing', () => {
  // Arrange
  const waiting = feedReducer(initialFeedState(), { type: 'arrive' })

  // Act
  const next = feedReducer(waiting, { type: 'arrive' })

  // Assert
  expect(next).toBe(waiting)
})

test('no new items arrive behind a failed first load, which draws no list to show them in or to take the focus', () => {
  // Arrange
  const failed = run([
    { type: 'toggle-failure' },
    { type: 'reload' },
    { type: 'settle', requestId: 1 },
  ])

  // Act
  const next = feedReducer(failed, { type: 'arrive' })

  // Assert
  expect(failed.error).toBe('reload')
  expect(next).toBe(failed)
  expect(next.incoming).toEqual([])
})

test('pressing the banner puts the new items at the top and sends focus to the first of them', () => {
  // Arrange
  const waiting = feedReducer(initialFeedState(), { type: 'arrive' })

  // Act
  const shown = feedReducer(waiting, { type: 'show-new' })

  // Assert
  expect(shown.events.map((event) => event.id).slice(0, 3)).toEqual([
    'n1-1',
    'n1-2',
    'e1',
  ])
  expect(shown.incoming).toEqual([])
  expect(shown.focus).toEqual({ eventId: 'n1-1' })
  expect(groupByDay(shown.events)[0]?.events).toHaveLength(5)
  expect(shown.message).toBe('Showed 2 new items at the top of the feed.')
})

test('the new mention is found by the Mentions chip once it is shown', () => {
  // Arrange
  const shown = run([{ type: 'arrive' }, { type: 'show-new' }])

  // Act
  const next = feedReducer(shown, { type: 'filter', filter: 'mentions' })

  // Assert
  expect(visibleEvents(next).map((event) => event.id)).toEqual(['n1-1'])
})

test('the banner pressed with nothing behind it changes nothing', () => {
  // Arrange
  const state = initialFeedState()

  // Act
  const next = feedReducer(state, { type: 'show-new' })

  // Assert
  expect(next).toBe(state)
})

test('the banner pressed while Load earlier is on its way keeps the new items waiting and changes nothing', () => {
  // Arrange
  const waiting = run([{ type: 'arrive' }])
  const loading = feedReducer(waiting, { type: 'load-earlier' })

  // Act
  const next = feedReducer(loading, { type: 'show-new' })

  // Assert
  expect(next).toBe(loading)
  expect(next.incoming.map((event) => event.id)).toEqual(['n1-1', 'n1-2'])
  expect(next.events).toBe(waiting.events)
})

test('the second arrival brings a different pair with ids that are new', () => {
  // Arrange
  const first = run([{ type: 'arrive' }, { type: 'show-new' }])

  // Act
  const second = feedReducer(first, { type: 'arrive' })

  // Assert
  expect(second.incoming.map((event) => event.id)).toEqual(['n2-1', 'n2-2'])
  expect(second.incoming[0]?.actor).toBe('Priya Nasser')
})
