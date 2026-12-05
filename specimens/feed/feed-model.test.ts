import { expect, test } from 'vitest'

import {
  actionForKey,
  feedReducer,
  hasMore,
  initialFeedState,
  phaseOf,
  reportOf,
  setSizeOf,
} from './feed-model.ts'
import type { FeedAction, FeedState } from './feed-model.ts'

/**
 * Runs a list of actions through the reducer from the state the feed starts in.
 *
 * @param actions - What happens, in order.
 * @param start - The state to start from; the first state by default.
 * @returns The state after the last action.
 */
function run(
  actions: readonly FeedAction[],
  start: FeedState = initialFeedState(),
): FeedState {
  return actions.reduce(feedReducer, start)
}

/**
 * Loads the feed to its end: a request and its arrival, twice, since the bulletin has ten articles and starts with four.
 *
 * @returns The state of a feed that has ended.
 */
function endedFeed(): FeedState {
  const load: FeedAction = { type: 'load', isFocusFollowing: false }
  const arrive: FeedAction = { type: 'load-finished' }
  return run([load, arrive, load, arrive])
}

test('a feed that has just started holds four articles, is idle and not busy, and says -1 because more can load', () => {
  // Arrange
  const state = initialFeedState()

  // Act
  const report = reportOf(state)

  // Assert
  expect(state.loaded).toBe(4)
  expect(phaseOf(state)).toBe('idle')
  expect(report.isBusy).toBe(false)
  expect(setSizeOf(state)).toBe(-1)
  expect(hasMore(state)).toBe(true)
  expect(report.announcement).toBe(
    'Harbour notes. Feed. 4 articles loaded. More can load.',
  )
})

test('Page Down on an article asks for the focus to move to the next article', () => {
  // Arrange
  const state = initialFeedState()

  // Act
  const action = actionForKey('PageDown', false, 1, state)

  // Assert
  expect(action).toEqual({ type: 'focus-request', index: 2 })
})

test('Page Up on an article asks for the focus to move to the previous article', () => {
  // Arrange
  const state = initialFeedState()

  // Act
  const action = actionForKey('PageUp', false, 2, state)

  // Assert
  expect(action).toEqual({ type: 'focus-request', index: 1 })
})

test('Page Up on the first article stays there and says Control+Home leaves the feed upward', () => {
  // Arrange
  const state = initialFeedState()

  // Act
  const action = actionForKey('PageUp', false, 0, state)

  // Assert
  expect(action).toEqual({
    type: 'note',
    message:
      'This is the first article, so Page Up stays here. Control+Home leaves the feed upward.',
  })
})

test('Control+End leaves the feed for the control after it and Control+Home for the control before it', () => {
  // Arrange
  const state = initialFeedState()

  // Act
  const after = actionForKey('End', true, 1, state)
  const before = actionForKey('Home', true, 1, state)

  // Assert
  expect(after).toEqual({ type: 'leave', direction: 'after' })
  expect(before).toEqual({ type: 'leave', direction: 'before' })
})

test('keys the feed does not take stay with the browser, so that Tab and the arrow keys keep working', () => {
  // Arrange
  const state = initialFeedState()

  // Act
  const tab = actionForKey('Tab', false, 0, state)
  const arrow = actionForKey('ArrowDown', false, 0, state)
  const controlP = actionForKey('p', true, 0, state)

  // Assert
  expect(tab).toBeNull()
  expect(arrow).toBeNull()
  expect(controlP).toBeNull()
})

test('Page Down on the last article asks for more, and the focus follows the new articles', () => {
  // Arrange
  const onLast = initialFeedState()

  // Act
  const action = actionForKey('PageDown', false, 3, onLast)
  const busy = run([{ type: 'load', isFocusFollowing: true }])
  const arrived = run([{ type: 'load-finished' }], busy)

  // Assert
  expect(action).toEqual({ type: 'load', isFocusFollowing: true })
  expect(busy.isLoading).toBe(true)
  expect(arrived.loaded).toBe(7)
  expect(arrived.focusRequest).toBe(4)
})

test('a feed that loads is busy, names the state Loading more and tells a screen reader that nothing new is read yet', () => {
  // Arrange
  const state = run([{ type: 'load', isFocusFollowing: false }])

  // Act
  const report = reportOf(state)

  // Assert
  expect(phaseOf(state)).toBe('loading')
  expect(report.isBusy).toBe(true)
  expect(report.announcement).toBe(
    'The feed is busy, so nothing new is read until aria-busy is false again.',
  )
})

test('a second request for more while one is on its way adds nothing', () => {
  // Arrange
  const busy = run([{ type: 'load', isFocusFollowing: false }])

  // Act
  const again = run([{ type: 'load', isFocusFollowing: false }], busy)
  const arrived = run([{ type: 'load-finished' }], again)

  // Assert
  expect(arrived.loaded).toBe(7)
})

test('Page Down on the last article of a busy feed says the feed is still busy and asks for nothing', () => {
  // Arrange
  const busy = run([{ type: 'load', isFocusFollowing: false }])

  // Act
  const action = actionForKey('PageDown', false, 3, busy)

  // Assert
  expect(action).toEqual({
    type: 'note',
    message:
      'The feed is still busy. Page Down moves on when the articles arrive.',
  })
})

test('once every article is loaded the feed has ended, the total is known and each article says how many there are', () => {
  // Arrange
  const ended = endedFeed()

  // Act
  const report = reportOf(ended)

  // Assert
  expect(ended.loaded).toBe(10)
  expect(phaseOf(ended)).toBe('end')
  expect(setSizeOf(ended)).toBe(10)
  expect(report.announcement).toBe(
    'Harbour notes. Feed. 10 articles loaded. The feed has ended.',
  )
  expect(ended.message).toBe(
    '3 more articles loaded. The feed has ended, so aria-setsize is now 10.',
  )
})

test('Page Down on the last article of an ended feed stays there and says Control+End leaves the feed', () => {
  // Arrange
  const ended = endedFeed()

  // Act
  const action = actionForKey('PageDown', false, 9, ended)

  // Assert
  expect(action).toEqual({
    type: 'note',
    message:
      'This is the last article, so Page Down stays here. Control+End leaves the feed.',
  })
})

test('a load made to fail gives the Error loading state with an alert, keeps the articles and fails once', () => {
  // Arrange
  const asked = run([
    { type: 'toggle-fail' },
    { type: 'load', isFocusFollowing: false },
  ])

  // Act
  const failed = run([{ type: 'load-finished' }], asked)

  // Assert
  expect(phaseOf(failed)).toBe('error')
  expect(failed.loaded).toBe(4)
  expect(failed.failNext).toBe(false)
  expect(reportOf(failed).announcement).toBe(
    'Alert: Could not load more articles.',
  )
})

test('Retry after a failed load loads the next articles', () => {
  // Arrange
  const failed = run([
    { type: 'toggle-fail' },
    { type: 'load', isFocusFollowing: false },
    { type: 'load-finished' },
  ])

  // Act
  const retried = run(
    [{ type: 'load', isFocusFollowing: false }, { type: 'load-finished' }],
    failed,
  )

  // Assert
  expect(retried.loaded).toBe(7)
  expect(phaseOf(retried)).toBe('idle')
})

test('Page Down on the last article after a failed load points to Retry', () => {
  // Arrange
  const failed = run([
    { type: 'toggle-fail' },
    { type: 'load', isFocusFollowing: false },
    { type: 'load-finished' },
  ])

  // Act
  const action = actionForKey('PageDown', false, 3, failed)

  // Assert
  expect(action).toEqual({
    type: 'note',
    message: 'The last load failed. Press Retry, then Page Down.',
  })
})

test('a focused article names its title and its place, and says the total is not known while more can load', () => {
  // Arrange
  const state = run([{ type: 'focused', index: 2 }])

  // Act
  const report = reportOf(state)

  // Assert
  expect(phaseOf(state)).toBe('article-focused')
  expect(report.focusedPosition).toBe(3)
  expect(report.announcement).toBe(
    'Lantern workshop needs two more helpers. Article 3. The total is not known.',
  )
})

test('a focused article of an ended feed says its place out of the total', () => {
  // Arrange
  const state = run([{ type: 'focused', index: 9 }], endedFeed())

  // Act
  const report = reportOf(state)

  // Assert
  expect(report.announcement).toBe(
    'Sailing club open evening. Article 10 of 10.',
  )
})

test('the focus request is cleared once the article has taken the focus', () => {
  // Arrange
  const asked = run([{ type: 'focus-request', index: 2 }])

  // Act
  const focused = run([{ type: 'focused', index: 2 }], asked)

  // Assert
  expect(asked.focusRequest).toBe(2)
  expect(focused.focusRequest).toBeNull()
  expect(focused.focusedIndex).toBe(2)
})

test('Start over returns to four articles and keeps the check box as the reader left it', () => {
  // Arrange
  const loaded = run([
    { type: 'toggle-fail' },
    { type: 'load', isFocusFollowing: false },
  ])

  // Act
  const restarted = run([{ type: 'start-over' }], loaded)

  // Assert
  expect(restarted.loaded).toBe(4)
  expect(restarted.isLoading).toBe(false)
  expect(restarted.failNext).toBe(true)
})
