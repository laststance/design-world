import { expect, test } from 'vitest'

import {
  badgeWords,
  DESTINATIONS,
  initialRailState,
  paneFor,
  railReducer,
} from './rail-model.ts'

test('holds five destinations, inside the three to seven that a rail takes, and only Reports is off', () => {
  // Arrange
  // (the list is the data under test)

  // Act
  const labels = DESTINATIONS.map((destination) => destination.label)
  const labelsOff = DESTINATIONS.filter(
    (destination) => destination.isDisabled,
  ).map((destination) => destination.label)

  // Assert
  expect(labels).toEqual(['Inbox', 'Calendar', 'Files', 'People', 'Reports'])
  expect(labelsOff).toEqual(['Reports'])
})

test('says a count badge as how many are new and a dot badge as new activity, and says nothing for no badge', () => {
  // Arrange
  const count = { kind: 'count', count: 3 } as const
  const dot = { kind: 'dot' } as const
  const none = { kind: 'none' } as const

  // Act
  const words = [badgeWords(count), badgeWords(dot), badgeWords(none)]

  // Assert
  expect(words).toEqual(['3 new', 'New activity', null])
})

test('shows a different pane for each destination, so that choosing one changes what the reader sees', () => {
  // Arrange
  const headings = DESTINATIONS.map((destination) => destination.id)

  // Act
  const panes = headings.map((id) => paneFor(id).heading)

  // Assert
  expect(panes).toEqual(['Inbox', 'Calendar', 'Files', 'People', 'Reports'])
  expect(paneFor('files').rows).toEqual([
    'Harbour notes.txt',
    'Tide chart.csv',
    'Bread recipe.md',
  ])
})

test('starts on the Inbox with the rail as asked and nothing pressed', () => {
  // Arrange
  // (nothing to set up)

  // Act
  const expanded = initialRailState(true)
  const collapsed = initialRailState(false)

  // Assert
  expect(expanded).toEqual({
    selected: 'inbox',
    isExpanded: true,
    message: 'Nothing pressed yet.',
  })
  expect(collapsed.isExpanded).toBe(false)
})

test('chooses a destination and says which pane is on show', () => {
  // Arrange
  const before = initialRailState(false)

  // Act
  const after = railReducer(before, { type: 'select', id: 'calendar' })

  // Assert
  expect(after.selected).toBe('calendar')
  expect(after.message).toBe('Showing Calendar.')
})

test('keeps the pane when a destination that is off is pressed, and says why', () => {
  // Arrange
  const before = railReducer(initialRailState(false), {
    type: 'select',
    id: 'files',
  })

  // Act
  const after = railReducer(before, { type: 'select', id: 'reports' })

  // Assert
  expect(after.selected).toBe('files')
  expect(after.message).toBe('Reports is unavailable on this plan.')
})

test('toggles between the collapsed rail and the expanded rail and says which labels moved', () => {
  // Arrange
  const collapsed = initialRailState(false)

  // Act
  const expanded = railReducer(collapsed, { type: 'toggle' })
  const collapsedAgain = railReducer(expanded, { type: 'toggle' })

  // Assert
  expect(expanded.isExpanded).toBe(true)
  expect(expanded.message).toBe('Rail expanded: labels are beside the icons.')
  expect(collapsedAgain.isExpanded).toBe(false)
  expect(collapsedAgain.message).toBe(
    'Rail collapsed: labels are under the icons.',
  )
})

test('says the compose button sends nothing and leaves the pane and the rail as they were', () => {
  // Arrange
  const before = railReducer(initialRailState(true), {
    type: 'select',
    id: 'people',
  })

  // Act
  const after = railReducer(before, { type: 'compose' })

  // Assert
  expect(after.selected).toBe('people')
  expect(after.isExpanded).toBe(true)
  expect(after.message).toBe('Compose pressed. Nothing is sent.')
})
