import { expect, test } from 'vitest'

import {
  currentBoardOf,
  initialResourceState,
  resourceReducer,
} from './resource-model.ts'

/**
 * Lists the ids of the rows of one section of the board on screen.
 *
 * @param state - The state.
 * @param sectionId - The section.
 * @returns The ids, in order.
 */
function idsIn(
  state: ReturnType<typeof initialResourceState>,
  sectionId: string,
): string[] {
  return (
    currentBoardOf(state)
      .sections.find((section) => section.id === sectionId)
      ?.resources.map((resource) => resource.id) ?? []
  )
}

test('removes a row at once with no question and offers Undo', () => {
  // Arrange
  const state = initialResourceState()

  // Act
  const next = resourceReducer(state, { type: 'remove-resource', id: 'r2' })

  // Assert
  expect(idsIn(next, 'reading')).toEqual(['r1', 'r3', 'r4'])
  expect(next.removal?.kind).toBe('resource')
  expect(next.message).toBe(
    'Removed A short history of signage from Reading. Undo is offered below.',
  )
})

test('puts a removed row back in the place it stood', () => {
  // Arrange
  const removed = resourceReducer(initialResourceState(), {
    type: 'remove-resource',
    id: 'r2',
  })

  // Act
  const undone = resourceReducer(removed, { type: 'undo' })

  // Assert
  expect(idsIn(undone, 'reading')).toEqual(['r1', 'r2', 'r3', 'r4'])
  expect(undone.removal).toBeNull()
  expect(undone.message).toBe('A short history of signage is back in Reading.')
})

test('makes the first removal final when a second row is removed, so that Undo brings back only the second', () => {
  // Arrange
  const first = resourceReducer(initialResourceState(), {
    type: 'remove-resource',
    id: 'r1',
  })

  // Act
  const second = resourceReducer(first, { type: 'remove-resource', id: 't1' })
  const undone = resourceReducer(second, { type: 'undo' })

  // Assert
  expect(idsIn(undone, 'reading')).toEqual(['r2', 'r3', 'r4'])
  expect(idsIn(undone, 'tools')).toEqual(['t1', 't2'])
})

test('deletes a section with its rows and brings the whole section back with Undo', () => {
  // Arrange
  const state = initialResourceState()

  // Act
  const deleted = resourceReducer(state, {
    type: 'delete-section',
    id: 'tools',
  })
  const undone = resourceReducer(deleted, { type: 'undo' })

  // Assert
  expect(currentBoardOf(deleted).sections.map((section) => section.id)).toEqual(
    ['reading', 'archive'],
  )
  expect(currentBoardOf(undone).sections.map((section) => section.id)).toEqual([
    'reading',
    'tools',
    'archive',
  ])
  expect(idsIn(undone, 'tools')).toEqual(['t1', 't2'])
})

test('lets go of the toast when it is dismissed, and Undo then does nothing', () => {
  // Arrange
  const removed = resourceReducer(initialResourceState(), {
    type: 'remove-resource',
    id: 'r1',
  })

  // Act
  const dismissed = resourceReducer(removed, { type: 'dismiss' })
  const undone = resourceReducer(dismissed, { type: 'undo' })

  // Assert
  expect(dismissed.removal).toBeNull()
  expect(undone).toBe(dismissed)
})

test('saves a new name and note and keeps the old name when the new one is empty', () => {
  // Arrange
  const state = initialResourceState()

  // Act
  const named = resourceReducer(state, {
    type: 'edit',
    id: 'r1',
    title: ' Tide tables ',
    note: ' for May ',
  })
  const blank = resourceReducer(state, {
    type: 'edit',
    id: 'r1',
    title: '  ',
    note: '',
  })

  // Assert
  expect(currentBoardOf(named).sections[0]?.resources[0]).toEqual({
    id: 'r1',
    title: 'Tide tables',
    kind: 'Web page',
    note: 'for May',
  })
  expect(currentBoardOf(blank).sections[0]?.resources[0]?.title).toBe(
    'Notes on tide tables',
  )
})

test('adds a row at the end of a section, which gives an empty section its first row', () => {
  // Arrange
  const state = initialResourceState()

  // Act
  const next = resourceReducer(state, {
    type: 'add',
    sectionId: 'archive',
    title: 'Old price list',
    kind: 'Document',
  })

  // Assert
  expect(idsIn(next, 'archive')).toEqual(['added-1'])
  expect(next.message).toBe('Added Old price list.')
})

test('shows another board with nothing to undo', () => {
  // Arrange
  const removed = resourceReducer(initialResourceState(), {
    type: 'remove-resource',
    id: 'r1',
  })

  // Act
  const garden = resourceReducer(removed, { type: 'board', id: 'garden' })

  // Assert
  expect(currentBoardOf(garden).label).toBe('Garden')
  expect(garden.removal).toBeNull()
})
