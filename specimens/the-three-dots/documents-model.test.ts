import { expect, test } from 'vitest'

import { SAMPLE_FILES } from '../shared/sample-files.ts'

import {
  actionOf,
  DOCUMENT_ACTIONS,
  initialListState,
  listReducer,
  MAX_DOCUMENTS,
  nameOfCopy,
  phaseOf,
} from './documents-model.ts'
import type { ListState } from './documents-model.ts'

/** A list at rest with the six sample documents and no menu open. */
const REST: ListState = initialListState('closed')

/**
 * Runs the reducer over a series of actions, as the page does while the reader works.
 *
 * @param state - The state to start from.
 * @param actions - What happens, in order.
 * @returns The state at the end.
 */
function run(
  state: ListState,
  actions: Parameters<typeof listReducer>[1][],
): ListState {
  return actions.reduce(listReducer, state)
}

test('the sample documents are the six rows the shared sample list has, and the first one is the row that focus returns to after a restore', () => {
  // Arrange
  // Act
  const ids = REST.documents.map((file) => file.id)

  // Assert
  expect(ids).toEqual([
    'quarterly-plan',
    'release-notes',
    'team-handbook',
    'budget-sheet',
    'design-review',
    'launch-checklist',
  ])
  expect(SAMPLE_FILES[0]?.id).toBe('quarterly-plan')
})

test('the menu lists Rename, Duplicate, Move to, a Publish that says Offline, and a Delete that is the danger item', () => {
  // Arrange
  // Act
  const items = DOCUMENT_ACTIONS.map((action) => [
    action.label,
    action.unavailableBecause,
    action.isDanger,
  ])

  // Assert
  expect(items).toEqual([
    ['Rename…', null, false],
    ['Duplicate', null, false],
    ['Move to…', null, false],
    ['Publish', 'Offline', false],
    ['Delete', null, true],
  ])
  expect(actionOf('move').verb).toBe('Move to')
})

test('the list starts at rest with nothing chosen, or with the menu of the second row open when the specimen starts open', () => {
  // Arrange
  // Act
  const closed = initialListState('closed')
  const open = initialListState('open')

  // Assert
  expect(closed.openMenuId).toBeNull()
  expect(closed.orientation).toBe('horizontal')
  expect(closed.message).toBe(
    'Press the three dots of a document to see what you can do with it.',
  )
  expect(open.openMenuId).toBe('release-notes')
  expect(open.message).toBe('Menu open for Release notes.')
})

test('a copy is named after its document, and the number goes up until the name is free', () => {
  // Arrange
  // Act
  const first = nameOfCopy('Budget sheet', ['Budget sheet'])
  const second = nameOfCopy('Budget sheet', [
    'Budget sheet',
    'Budget sheet copy',
  ])
  const third = nameOfCopy('Budget sheet', [
    'Budget sheet',
    'Budget sheet copy',
    'Budget sheet copy 2',
  ])

  // Assert
  expect(first).toBe('Budget sheet copy')
  expect(second).toBe('Budget sheet copy 2')
  expect(third).toBe('Budget sheet copy 3')
})

test('opening a menu says which document it is for, opens only that one, and ends the mark of the last choice', () => {
  // Arrange
  const chosen = run(REST, [
    { type: 'choose', documentId: 'budget-sheet', action: 'rename' },
  ])

  // Act
  const opened = listReducer(chosen, {
    type: 'menu-open-change',
    documentId: 'team-handbook',
    isOpen: true,
    didChoose: false,
  })

  // Assert
  expect(opened.openMenuId).toBe('team-handbook')
  expect(opened.chosen).toBeNull()
  expect(opened.message).toBe('Menu open for Team handbook.')
})

test('closing the open menu says Menu closed, unless an item press closed it, which keeps the sentence of the choice', () => {
  // Arrange
  const open = listReducer(REST, {
    type: 'menu-open-change',
    documentId: 'team-handbook',
    isOpen: true,
    didChoose: false,
  })

  // Act
  const dismissed = listReducer(open, {
    type: 'menu-open-change',
    documentId: 'team-handbook',
    isOpen: false,
    didChoose: false,
  })
  const afterChoice = listReducer(
    listReducer(open, {
      type: 'choose',
      documentId: 'team-handbook',
      action: 'rename',
    }),
    {
      type: 'menu-open-change',
      documentId: 'team-handbook',
      isOpen: false,
      didChoose: true,
    },
  )

  // The item press may close the menu before its choice arrives: the close says nothing, and the choice speaks
  const closedByItem = listReducer(open, {
    type: 'menu-open-change',
    documentId: 'team-handbook',
    isOpen: false,
    didChoose: true,
  })
  const thenChosen = listReducer(closedByItem, {
    type: 'choose',
    documentId: 'team-handbook',
    action: 'rename',
  })

  // Assert
  expect(dismissed.openMenuId).toBeNull()
  expect(dismissed.message).toBe('Menu closed.')
  expect(afterChoice.message).toBe('Rename chosen for Team handbook.')
  expect(closedByItem.openMenuId).toBeNull()
  expect(closedByItem.message).toBe('Menu open for Team handbook.')
  expect(thenChosen.message).toBe('Rename chosen for Team handbook.')
})

test('a menu that closes while another row holds the open one, or for a row that is gone, changes nothing', () => {
  // Arrange
  const open = listReducer(REST, {
    type: 'menu-open-change',
    documentId: 'team-handbook',
    isOpen: true,
    didChoose: false,
  })

  // Act
  const otherRow = listReducer(open, {
    type: 'menu-open-change',
    documentId: 'budget-sheet',
    isOpen: false,
    didChoose: false,
  })
  const goneRow = listReducer(open, {
    type: 'menu-open-change',
    documentId: 'no-such-document',
    isOpen: true,
    didChoose: false,
  })

  // Assert
  expect(otherRow).toBe(open)
  expect(goneRow).toBe(open)
})

test('choosing Rename or Move to says what was chosen, marks the row and closes the menu', () => {
  // Arrange
  const open = listReducer(REST, {
    type: 'menu-open-change',
    documentId: 'budget-sheet',
    isOpen: true,
    didChoose: false,
  })

  // Act
  const renamed = listReducer(open, {
    type: 'choose',
    documentId: 'budget-sheet',
    action: 'rename',
  })
  const moved = listReducer(open, {
    type: 'choose',
    documentId: 'budget-sheet',
    action: 'move',
  })

  // Assert
  expect(renamed.message).toBe('Rename chosen for Budget sheet.')
  expect(renamed.chosen).toEqual({
    documentId: 'budget-sheet',
    action: 'rename',
  })
  expect(renamed.openMenuId).toBeNull()
  expect(moved.message).toBe('Move to chosen for Budget sheet.')
})

test('the Publish item cannot be chosen, and neither can an item of a row that is gone', () => {
  // Arrange
  // Act
  const publish = listReducer(REST, {
    type: 'choose',
    documentId: 'budget-sheet',
    action: 'publish',
  })
  const goneRow = listReducer(REST, {
    type: 'choose',
    documentId: 'no-such-document',
    action: 'rename',
  })

  // Assert
  expect(publish).toBe(REST)
  expect(goneRow).toBe(REST)
})

test('Delete takes the row away, says how many documents are left, and asks focus to go to the row that took its place', () => {
  // Arrange
  // Act
  const deleted = listReducer(REST, {
    type: 'choose',
    documentId: 'release-notes',
    action: 'delete',
  })

  // Assert
  expect(deleted.documents.map((file) => file.id)).toEqual([
    'quarterly-plan',
    'team-handbook',
    'budget-sheet',
    'design-review',
    'launch-checklist',
  ])
  expect(deleted.message).toBe('Deleted Release notes. 5 documents left.')
  expect(deleted.focusRequest).toBe('file-team-handbook')
  expect(deleted.chosen).toBeNull()
})

test('Delete on the last row asks focus to go to the row before it', () => {
  // Arrange
  // Act
  const deleted = listReducer(REST, {
    type: 'choose',
    documentId: 'launch-checklist',
    action: 'delete',
  })

  // Assert
  expect(deleted.focusRequest).toBe('file-design-review')
})

test('deleting every document leaves an empty list that asks focus to go to the Restore control, and says one document is left before that', () => {
  // Arrange
  const ids = REST.documents.map((file) => file.id)
  const deleteAll = ids.map(
    (documentId) => ({ type: 'choose', documentId, action: 'delete' }) as const,
  )

  // Act
  const oneLeft = run(REST, deleteAll.slice(0, 5))
  const empty = run(REST, deleteAll)

  // Assert
  expect(oneLeft.message).toBe('Deleted Design review. 1 document left.')
  expect(empty.documents).toEqual([])
  expect(empty.message).toBe('Deleted Launch checklist. No documents are left.')
  expect(empty.focusRequest).toBe('restore-documents')
  expect(phaseOf(empty)).toBe('Empty list')
})

test('Restore brings the six sample documents back, says so, and asks focus to go to the first row', () => {
  // Arrange
  const empty = run(
    REST,
    REST.documents.map(
      (file) =>
        ({ type: 'choose', documentId: file.id, action: 'delete' }) as const,
    ),
  )

  // Act
  const restored = listReducer(empty, { type: 'restore' })

  // Assert
  expect(restored.documents).toHaveLength(6)
  expect(restored.message).toBe('Restored 6 documents.')
  expect(restored.focusRequest).toBe('file-quarterly-plan')
})

test('Duplicate puts a copy right under its document, marks the copy, and names it after the document', () => {
  // Arrange
  // Act
  const duplicated = listReducer(REST, {
    type: 'choose',
    documentId: 'budget-sheet',
    action: 'duplicate',
  })

  // Assert
  expect(duplicated.documents.map((file) => file.name)).toEqual([
    'Quarterly plan',
    'Release notes',
    'Team handbook',
    'Budget sheet',
    'Budget sheet copy',
    'Design review',
    'Launch checklist',
  ])
  expect(duplicated.message).toBe(
    'Duplicated Budget sheet as Budget sheet copy.',
  )
  expect(duplicated.chosen).toEqual({
    documentId: 'copy-1',
    action: 'duplicate',
  })
})

test('a second duplicate of the same document gets its own name and its own id', () => {
  // Arrange
  // Act
  const twice = run(REST, [
    { type: 'choose', documentId: 'budget-sheet', action: 'duplicate' },
    { type: 'choose', documentId: 'budget-sheet', action: 'duplicate' },
  ])

  // Assert
  expect(twice.documents.map((file) => file.id)).toContain('copy-2')
  expect(twice.documents.map((file) => file.name)).toContain(
    'Budget sheet copy 2',
  )
})

test('the list holds no more than eight documents, and a ninth is refused in words', () => {
  // Arrange
  const full = run(REST, [
    { type: 'choose', documentId: 'budget-sheet', action: 'duplicate' },
    { type: 'choose', documentId: 'budget-sheet', action: 'duplicate' },
  ])

  // Act
  const refused = listReducer(full, {
    type: 'choose',
    documentId: 'budget-sheet',
    action: 'duplicate',
  })

  // Assert
  expect(MAX_DOCUMENTS).toBe(8)
  expect(full.documents).toHaveLength(8)
  expect(refused.documents).toHaveLength(8)
  expect(refused.message).toBe(
    'The list holds 8 documents. Delete one before you duplicate.',
  )
})

test('turning the dots says which way they stand, and asking for focus is answered by clearing the request', () => {
  // Arrange
  const deleted = listReducer(REST, {
    type: 'choose',
    documentId: 'release-notes',
    action: 'delete',
  })

  // Act
  const turned = listReducer(REST, {
    type: 'orientation',
    orientation: 'vertical',
  })
  const handled = listReducer(deleted, { type: 'focus-handled' })

  // Assert
  expect(turned.orientation).toBe('vertical')
  expect(turned.message).toBe('The dots are now vertical.')
  expect(deleted.focusRequest).toBe('file-team-handbook')
  expect(handled.focusRequest).toBeNull()
})

test('the list names its state: rest, menu open, chosen or empty list, an open menu outranking the others', () => {
  // Arrange
  const open = listReducer(REST, {
    type: 'menu-open-change',
    documentId: 'budget-sheet',
    isOpen: true,
    didChoose: false,
  })
  const chosen = listReducer(REST, {
    type: 'choose',
    documentId: 'budget-sheet',
    action: 'rename',
  })
  const chosenThenOpen = listReducer(chosen, {
    type: 'menu-open-change',
    documentId: 'team-handbook',
    isOpen: true,
    didChoose: false,
  })

  // Act
  const names = [REST, open, chosen, chosenThenOpen].map(phaseOf)

  // Assert
  expect(names).toEqual(['Rest', 'Menu open', 'Chosen', 'Menu open'])
})
