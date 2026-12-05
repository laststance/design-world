import { expect, test } from 'vitest'

import {
  initialUndoState,
  neighbourOf,
  trashedWorkspaces,
  undoReducer,
  undoToastWords,
  visibleWorkspaces,
} from './undo-model.ts'

test('moving a workspace to the trash takes it out of the list and shows a toast that names it', () => {
  // Arrange
  const state = initialUndoState('closed')

  // Act
  const moved = undoReducer(state, { type: 'trash', id: 'orchard' })

  // Assert
  expect(visibleWorkspaces(moved).map((workspace) => workspace.id)).toEqual([
    'lantern',
    'quarry',
    'meadow',
  ])
  expect(moved.toast).toEqual({
    kind: 'moved',
    workspaceId: 'orchard',
    serial: 1,
  })
  expect(moved.toast === null ? '' : undoToastWords(moved.toast)).toBe(
    'Orchard moved to the trash',
  )
})

test('restoring puts the workspace back in the place the list always gave it, not at the end', () => {
  // Arrange
  const moved = undoReducer(
    undoReducer(initialUndoState('closed'), { type: 'trash', id: 'orchard' }),
    { type: 'trash', id: 'meadow' },
  )

  // Act
  const restored = undoReducer(moved, { type: 'restore', id: 'orchard' })

  // Assert
  expect(visibleWorkspaces(restored).map((workspace) => workspace.id)).toEqual([
    'orchard',
    'lantern',
    'quarry',
  ])
  expect(restored.toast?.kind).toBe('restored')
  expect(restored.toast === null ? '' : undoToastWords(restored.toast)).toBe(
    'Orchard is back in the list',
  )
})

test('the trash lists the last workspace moved first', () => {
  // Arrange
  const moved = undoReducer(
    undoReducer(initialUndoState('closed'), { type: 'trash', id: 'orchard' }),
    { type: 'trash', id: 'quarry' },
  )

  // Act
  const names = trashedWorkspaces(moved).map((workspace) => workspace.name)

  // Assert
  expect(names).toEqual(['Quarry', 'Orchard'])
})

test('the open state starts with Quarry in the trash and its toast held on screen', () => {
  // Arrange
  const state = initialUndoState('open')

  // Act
  const snapshot = {
    trashed: state.trashedIds,
    toast: state.toast?.kind,
    isHeld: state.isHeld,
  }

  // Assert
  expect(snapshot).toEqual({
    trashed: ['quarry'],
    toast: 'moved',
    isHeld: true,
  })
})

test('the focus goes to the row after the one that left, else to the row before it, else nowhere', () => {
  // Arrange
  const ids = ['a', 'b', 'c']

  // Act
  const places = [
    neighbourOf(ids, 'a'),
    neighbourOf(ids, 'c'),
    neighbourOf(['a'], 'a'),
  ]

  // Assert
  expect(places).toEqual(['b', 'b', null])
})
