import { expect, test } from 'vitest'

import {
  indicatorWordsOf,
  initialRefreshState,
  listTravelOf,
  phaseNameOf,
  refreshReducer,
} from './refresh-model.ts'
import type { RefreshAction, RefreshState } from './refresh-model.ts'

/**
 * Plays a run of actions from the state the specimen opens in.
 *
 * @param actions - What happens, in order.
 * @returns The state after the last action.
 */
function after(...actions: readonly RefreshAction[]): RefreshState {
  return actions.reduce(refreshReducer, initialRefreshState())
}

test('the list follows half of the finger, never above its place and never past 120 px', () => {
  // Arrange
  const travels = [-30, 0, 40, 144, 400]

  // Act
  const listTravels = travels.map(listTravelOf)

  // Assert
  expect(listTravels).toEqual([0, 0, 20, 72, 120])
})

test('a pull short of the threshold is Pulling, and past it Ready to release, with the indicator saying which', () => {
  // Arrange
  const short = after({ type: 'pull', distance: 100 })

  // Act
  const past = refreshReducer(short, { type: 'pull', distance: 150 })

  // Assert
  expect([short.phase, short.pull, indicatorWordsOf(short.phase)]).toEqual([
    'pulling',
    50,
    'Pull down to refresh',
  ])
  expect([past.phase, past.pull, phaseNameOf(past.phase)]).toEqual([
    'armed',
    75,
    'Ready to release',
  ])
  expect(indicatorWordsOf(past.phase)).toBe('Release to refresh')
})

test('a release short of the threshold springs the list back to rest without a refresh', () => {
  // Arrange
  const pulled = after({ type: 'pull', distance: 100 })

  // Act
  const released = refreshReducer(pulled, { type: 'release' })

  // Assert
  expect([released.phase, released.pull, released.announcement]).toEqual([
    'resting',
    0,
    '',
  ])
})

test('a finger brought back to where it started puts the list back at rest', () => {
  // Arrange
  const pulled = after({ type: 'pull', distance: 160 })

  // Act
  const back = refreshReducer(pulled, { type: 'pull', distance: -10 })

  // Assert
  expect([back.phase, back.pull]).toEqual(['resting', 0])
})

test('a release past the threshold refreshes: the list holds at 72 px and the live region says so', () => {
  // Arrange
  const armed = after({ type: 'pull', distance: 160 })

  // Act
  const refreshing = refreshReducer(armed, { type: 'release' })

  // Assert
  expect([
    refreshing.phase,
    refreshing.pull,
    refreshing.announcement,
    indicatorWordsOf(refreshing.phase),
  ]).toEqual(['refreshing', 72, 'Refreshing the notices.', 'Refreshing…'])
})

test('a gesture the browser takes back springs the list back unrefreshed', () => {
  // Arrange
  const armed = after({ type: 'pull', distance: 160 })

  // Act
  const cancelled = refreshReducer(armed, { type: 'cancel' })

  // Assert
  expect([cancelled.phase, cancelled.pull]).toEqual(['resting', 0])
})

test('the first refresh brings three notices to the top marked new, and the status line counts them', () => {
  // Arrange
  const refreshing = after({ type: 'refresh' })

  // Act
  const refreshed = refreshReducer(refreshing, { type: 'settle' })

  // Assert
  expect(refreshed.phase).toBe('refreshed')
  expect(refreshed.pull).toBe(0)
  expect(refreshed.notices.slice(0, 4).map((notice) => notice.id)).toEqual([
    'n11',
    'n10',
    'n9',
    'n8',
  ])
  expect(refreshed.newIds).toEqual(['n11', 'n10', 'n9'])
  expect(refreshed.announcement).toBe('3 new notices at the top.')
})

test('the second refresh brings two more, and the third finds nothing new and marks none', () => {
  // Arrange
  const twice = after(
    { type: 'refresh' },
    { type: 'settle' },
    { type: 'refresh' },
    { type: 'settle' },
  )

  // Act
  const thrice = refreshReducer(refreshReducer(twice, { type: 'refresh' }), {
    type: 'settle',
  })

  // Assert
  expect(twice.newIds).toEqual(['n13', 'n12'])
  expect(twice.announcement).toBe('2 new notices at the top.')
  expect(thrice.phase).toBe('nothing-new')
  expect(thrice.newIds).toEqual([])
  expect(thrice.notices).toHaveLength(13)
  expect(thrice.announcement).toBe('No new notices since the last refresh.')
})

test('a refresh asked to fail keeps the notices as they were, says so, unticks Make the next refresh fail, and Try again then brings the batch', () => {
  // Arrange
  const failing = after({ type: 'toggle-failure' }, { type: 'refresh' })

  // Act
  const failed = refreshReducer(failing, { type: 'settle' })
  const retried = refreshReducer(refreshReducer(failed, { type: 'refresh' }), {
    type: 'settle',
  })

  // Assert
  expect(failed.phase).toBe('failed')
  expect(failed.notices.map((notice) => notice.id)).toEqual([
    'n8',
    'n7',
    'n6',
    'n5',
    'n4',
    'n3',
    'n2',
    'n1',
  ])
  expect(failed.announcement).toBe(
    'The refresh failed. The notices below are as they were. Try again.',
  )
  expect(failing.failNext).toBe(true)
  expect(failed.failNext).toBe(false)
  expect(retried.phase).toBe('refreshed')
  expect(retried.newIds).toEqual(['n11', 'n10', 'n9'])
})

test('a pull, a press or a release during a refresh changes nothing', () => {
  // Arrange
  const refreshing = after({ type: 'refresh' })
  const actions: readonly RefreshAction[] = [
    { type: 'pull', distance: 200 },
    { type: 'refresh' },
    { type: 'release' },
    { type: 'cancel' },
  ]

  // Act
  const touched = actions.map((action) => refreshReducer(refreshing, action))

  // Assert
  expect(touched).toEqual([refreshing, refreshing, refreshing, refreshing])
})

test('a timer that ends after the refresh is over changes nothing', () => {
  // Arrange
  const resting = initialRefreshState()

  // Act
  const settled = refreshReducer(resting, { type: 'settle' })

  // Assert
  expect(settled).toBe(resting)
})

test('Start over puts the first notices back, at rest, with the failure switch off', () => {
  // Arrange
  const used = after(
    { type: 'toggle-failure' },
    { type: 'refresh' },
    { type: 'settle' },
  )

  // Act
  const restarted = refreshReducer(used, { type: 'restart' })

  // Assert
  expect([
    restarted.phase,
    restarted.pull,
    restarted.failNext,
    restarted.newIds,
    restarted.notices.length,
    restarted.announcement,
  ]).toEqual(['resting', 0, false, [], 8, ''])
  expect(phaseNameOf(restarted.phase)).toBe('Resting')
  expect(indicatorWordsOf(restarted.phase)).toBe('')
})
