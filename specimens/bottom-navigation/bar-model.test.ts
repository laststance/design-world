import { expect, test } from 'vitest'

import {
  badgeOf,
  badgeWords,
  barOf,
  BARS,
  barsReducer,
  initialBarsState,
} from './bar-model.ts'

test('holds three bars of three, five and three destinations, inside the three to five that a bottom bar takes', () => {
  // Arrange
  // (the list is the data under test)

  // Act
  const counts = BARS.map((bar) => bar.destinations.length)

  // Assert
  expect(counts).toEqual([3, 5, 3])
})

test('starts each bar on its own current destination, so that the page opens with three different marks', () => {
  // Arrange
  const state = initialBarsState()

  // Act
  const current = state.current

  // Assert
  expect(current).toEqual({ three: 'home', five: 'files', badges: 'tasks' })
})

test('moves the current mark of the bar that was pressed and leaves the other bars where they were', () => {
  // Arrange
  const before = initialBarsState()

  // Act
  const after = barsReducer(before, {
    type: 'press',
    bar: 'three',
    destination: 'tasks',
  })

  // Assert
  expect(after.current).toEqual({
    three: 'tasks',
    five: 'files',
    badges: 'tasks',
  })
  expect(after.message).toBe(
    'Tasks is now the current place of the "3 items" bar.',
  )
})

test('changes nothing when the item that is already current is pressed, as a real bar would not reload its own screen', () => {
  // Arrange
  const before = initialBarsState()

  // Act
  const after = barsReducer(before, {
    type: 'press',
    bar: 'five',
    destination: 'files',
  })

  // Assert
  expect(after).toBe(before)
})

test('says a count badge as "new" after its number and a dot badge as "New", and says nothing for no badge', () => {
  // Arrange
  const count = { kind: 'count', count: 3 } as const
  const dot = { kind: 'dot' } as const
  const none = { kind: 'none' } as const

  // Act
  const words = [badgeWords(count), badgeWords(dot), badgeWords(none)]

  // Assert
  expect(words).toEqual([' new', 'New', ''])
})

test('gives the badge bar a count on Tasks and a dot on Files, and the plain bars no badge at all', () => {
  // Arrange
  const badgeBar = barOf('badges')
  const plainBar = barOf('three')

  // Act
  const badges = [
    badgeOf(badgeBar, 'tasks'),
    badgeOf(badgeBar, 'files'),
    badgeOf(plainBar, 'tasks'),
  ]

  // Assert
  expect(badges).toEqual([
    { kind: 'count', count: 3 },
    { kind: 'dot' },
    { kind: 'none' },
  ])
})
