import { expect, test } from 'vitest'

import { linkState } from './link-state.ts'

test('marks a source without lastSeen as not yet opened by the owner', () => {
  // Arrange
  const source = {}
  const today = new Date('2026-11-30T09:00:00Z')

  // Act
  const state = linkState(source, today)

  // Assert
  expect(state).toEqual({
    kind: 'not-opened',
    words: 'Not yet opened by the owner',
  })
})

test('shows the day a source was seen a week ago', () => {
  // Arrange
  const source = { lastSeen: '2026-11-24' }
  const today = new Date('2026-11-30T09:00:00Z')

  // Act
  const state = linkState(source, today)

  // Assert
  expect(state).toEqual({
    kind: 'seen',
    words: 'Seen Nov 24, 2026',
    seenOn: '2026-11-24',
  })
})

test('still counts a source seen exactly 180 days ago as seen', () => {
  // Arrange
  const source = { lastSeen: '2026-06-03' }
  const today = new Date('2026-11-30T09:00:00Z')

  // Act
  const state = linkState(source, today)

  // Assert
  expect(state).toEqual({
    kind: 'seen',
    words: 'Seen Jun 3, 2026',
    seenOn: '2026-06-03',
  })
})

test('flags a source seen 181 days ago as due another look', () => {
  // Arrange
  const source = { lastSeen: '2026-06-02' }
  const today = new Date('2026-11-30T09:00:00Z')

  // Act
  const state = linkState(source, today)

  // Assert
  expect(state).toEqual({
    kind: 'stale',
    words: 'Seen Jun 2, 2026, over 180 days ago',
    seenOn: '2026-06-02',
  })
})

test('counts a source the owner saw tomorrow, by the clock of a build behind the owner, as seen', () => {
  // Arrange
  const source = { lastSeen: '2026-12-01' }
  const today = new Date('2026-11-30T20:00:00Z')

  // Act
  const state = linkState(source, today)

  // Assert
  expect(state).toEqual({
    kind: 'seen',
    words: 'Seen Dec 1, 2026',
    seenOn: '2026-12-01',
  })
})
