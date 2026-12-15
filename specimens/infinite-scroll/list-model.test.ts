import { expect, test } from 'vitest'

import {
  endOfListSentence,
  hasMore,
  initialListState,
  listReducer,
  matchesOf,
  stateNameOf,
  visibleItems,
} from './list-model.ts'
import type { ListAction, ListState } from './list-model.ts'

/**
 * Applies actions one after the other, as the specimen's reducer receives them.
 *
 * @param actions - The actions, in order.
 * @param from - The state to start from.
 * @returns The state after the last action.
 */
function run(
  actions: readonly ListAction[],
  from: ListState = initialListState(),
): ListState {
  return actions.reduce(listReducer, from)
}

test('the list opens with the first eight of forty notes and says so', () => {
  // Arrange
  // Act
  const state = initialListState()

  // Assert
  expect(visibleItems(state).map((item) => item.id)).toEqual([
    1, 2, 3, 4, 5, 6, 7, 8,
  ])
  expect(state.announcement).toBe('8 of 40 items shown.')
  expect(stateNameOf(state)).toBe('Ready')
})

test('a load adds eight notes after its wait and counts them in the live region', () => {
  // Arrange
  // Act
  const state = run([{ type: 'load', source: 'view' }, { type: 'settle' }])

  // Assert
  expect(visibleItems(state)).toHaveLength(16)
  expect(state.announcement).toBe('8 more items loaded. 16 of 40 items shown.')
})

test('a second load that starts while one is loading changes nothing', () => {
  // Arrange
  const loading = run([{ type: 'load', source: 'view' }])

  // Act
  const again = listReducer(loading, { type: 'load', source: 'button' })

  // Assert
  expect(again).toBe(loading)
  expect(stateNameOf(loading)).toBe('Loading')
})

test('a load marked to fail keeps the page as it was, names the error and then works on retry', () => {
  // Arrange
  const failed = run([
    { type: 'toggle-failure' },
    { type: 'load', source: 'button' },
    { type: 'settle' },
  ])

  // Act
  const retried = run(
    [{ type: 'load', source: 'button' }, { type: 'settle' }],
    failed,
  )

  // Assert
  expect(failed.phase).toBe('error')
  expect(visibleItems(failed)).toHaveLength(8)
  expect(failed.announcement).toBe('The next 8 items did not load.')
  expect(stateNameOf(failed)).toBe('Error')
  expect(visibleItems(retried)).toHaveLength(16)
  expect(retried.failNext).toBe(false)
})

test('the fifth load reaches the end, says so and offers nothing more to load', () => {
  // Arrange
  const loadOnce: readonly ListAction[] = [
    { type: 'load', source: 'view' },
    { type: 'settle' },
  ]

  // Act
  const state = run([...loadOnce, ...loadOnce, ...loadOnce, ...loadOnce])
  const afterEnd = listReducer(state, { type: 'load', source: 'view' })

  // Assert
  expect(visibleItems(state)).toHaveLength(40)
  expect(hasMore(state)).toBe(false)
  expect(stateNameOf(state)).toBe('End of results')
  expect(state.announcement).toBe(
    '8 more items loaded. 40 of 40 items shown. That is the end of the results.',
  )
  expect(afterEnd).toBe(state)
})

test('a search that matches nothing is the Empty state and a search that matches eight is already at its end', () => {
  // Arrange
  // Act
  const empty = run([{ type: 'query', query: 'zzz' }])
  const mapOnly = run([{ type: 'query', query: 'map' }])

  // Assert
  expect(stateNameOf(empty)).toBe('Empty')
  expect(empty.announcement).toBe('No items match.')
  expect(matchesOf('map')).toHaveLength(8)
  expect(stateNameOf(mapOnly)).toBe('End of results')
  expect(mapOnly.announcement).toBe('8 items match. 8 of 8 items shown.')
})

test('a load the reader asked for with a button sends focus to the first new note and a load by view does not', () => {
  // Arrange
  const byButton = run([{ type: 'load', source: 'button' }, { type: 'settle' }])
  const byView = run([{ type: 'load', source: 'view' }, { type: 'settle' }])

  // Act
  const cleared = listReducer(byButton, { type: 'focused' })

  // Assert
  expect(byButton.focusId).toBe(9)
  expect(byView.focusId).toBeNull()
  expect(cleared.focusId).toBeNull()
})

test('a timer that ends when nothing is loading changes nothing', () => {
  // Arrange
  const rest = initialListState()

  // Act
  const after = listReducer(rest, { type: 'settle' })

  // Assert
  expect(after).toBe(rest)
})

test('Start over returns to the first batch and keeps the two switches', () => {
  // Arrange
  const moved = run([
    { type: 'load', source: 'button' },
    { type: 'settle' },
    { type: 'toggle-auto' },
    { type: 'toggle-failure' },
  ])

  // Act
  const restarted = listReducer(moved, { type: 'restart' })

  // Assert
  expect(restarted.shown).toBe(8)
  expect(restarted.isAutoLoad).toBe(false)
  expect(restarted.failNext).toBe(true)
})

test('a search that matches one note says it in the singular: 1 item matches, 1 of 1 item shown', () => {
  // Arrange
  // Act
  const one = run([{ type: 'query', query: 'map 40' }])

  // Assert
  expect(matchesOf('map 40')).toHaveLength(1)
  expect(one.announcement).toBe('1 item matches. 1 of 1 item shown.')
})

test('the end of the list counts its notes with the noun in the singular at one: 0 items, 1 item, 2 items', () => {
  // Arrange
  // Act
  const sentences = [0, 1, 2].map(endOfListSentence)

  // Assert
  expect(sentences).toEqual([
    'You have reached the end: 0 items.',
    'You have reached the end: 1 item.',
    'You have reached the end: 2 items.',
  ])
})
