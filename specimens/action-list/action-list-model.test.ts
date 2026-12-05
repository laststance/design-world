import { expect, test } from 'vitest'

import {
  initialActionListState,
  itemsOf,
  reduceActionList,
} from './action-list-model.ts'

test('the list starts as commands, with List chosen as the view and Owner and Due date chosen as the columns', () => {
  // Arrange
  const state = initialActionListState()

  // Act
  const summary = {
    mode: state.mode,
    view: state.view.selectedIds,
    columns: state.columns.selectedIds,
    message: state.message,
  }

  // Assert
  expect(summary).toEqual({
    mode: 'actions',
    view: ['list'],
    columns: ['owner', 'due'],
    message: 'Nothing done yet.',
  })
})

test('the commands come in two groups, Project and Danger zone, and Delete project is the last of them', () => {
  // Arrange
  const state = initialActionListState()

  // Act
  const items = itemsOf(state)

  // Assert
  expect(items.map((item) => `${item.group ?? ''}/${item.id}`)).toEqual([
    'Project/rename',
    'Project/duplicate',
    'Project/sync',
    'Project/invite',
    'Project/export',
    'Danger zone/archive',
    'Danger zone/delete',
  ])
  expect(items.at(-1)?.isDanger).toBe(true)
})

test('the choice modes show the list of views and the list of columns', () => {
  // Arrange
  const base = initialActionListState()

  // Act
  const views = itemsOf({ ...base, mode: 'single' })
  const columns = itemsOf({ ...base, mode: 'multiple' })

  // Assert
  expect(views.map((item) => item.id)).toEqual([
    'list',
    'board',
    'calendar',
    'timeline',
  ])
  expect(columns.map((item) => item.id)).toEqual(['owner', 'due', 'labels'])
})

test('switching the mode clears the status line', () => {
  // Arrange
  const ran = reduceActionList(initialActionListState(), {
    type: 'run',
    id: 'duplicate',
  })

  // Act
  const after = reduceActionList(ran, { type: 'mode', mode: 'single' })

  // Assert
  expect(after.mode).toBe('single')
  expect(after.message).toBe('Nothing done yet.')
})

test('pressing a command says what it did', () => {
  // Arrange
  const state = initialActionListState()

  // Act
  const after = reduceActionList(state, { type: 'run', id: 'duplicate' })

  // Assert
  expect(after.message).toBe('Made a copy named "Launch plan copy".')
})

test('pressing Delete project says that nothing was deleted', () => {
  // Arrange
  const state = initialActionListState()

  // Act
  const after = reduceActionList(state, { type: 'run', id: 'delete' })

  // Assert
  expect(after.message).toBe(
    'This would delete the project for good. Nothing was deleted.',
  )
})

test('pressing the item that is off says why and changes nothing else', () => {
  // Arrange
  const state = initialActionListState()

  // Act
  const after = reduceActionList(state, { type: 'run', id: 'export' })

  // Assert
  expect(after.message).toBe('Export is off: it needs the Team plan.')
  expect(after.syncStatus).toBe('idle')
})

test('pressing an id that is no command changes nothing', () => {
  // Arrange
  const state = initialActionListState()

  // Act
  const after = reduceActionList(state, { type: 'run', id: 'missing' })

  // Assert
  expect(after).toBe(state)
})

test('Sync now goes to work, shows a spinner and the word Syncing, and a second press is turned away', () => {
  // Arrange
  const state = initialActionListState()

  // Act
  const syncing = reduceActionList(state, { type: 'run', id: 'sync' })
  const again = reduceActionList(syncing, { type: 'run', id: 'sync' })
  const sync = itemsOf(syncing).find((item) => item.id === 'sync')

  // Assert
  expect(syncing.syncStatus).toBe('syncing')
  expect(sync).toMatchObject({ label: 'Syncing…', isLoading: true })
  expect(again.message).toBe('Already syncing.')
})

test('when the sync ends the item says it was synced just now and shows no spinner', () => {
  // Arrange
  const syncing = reduceActionList(initialActionListState(), {
    type: 'run',
    id: 'sync',
  })

  // Act
  const done = reduceActionList(syncing, { type: 'sync-finished' })
  const sync = itemsOf(done).find((item) => item.id === 'sync')

  // Assert
  expect(done.message).toBe('Synced just now.')
  expect(sync).toMatchObject({
    label: 'Sync now',
    description: 'Last synced just now',
  })
  expect(sync?.isLoading).toBeUndefined()
})

test('choosing a view says which view is chosen, and a move of the focus alone says nothing new', () => {
  // Arrange
  const state = initialActionListState()
  const chosen = {
    focusedId: 'board',
    selectedIds: ['board'],
    anchorId: 'board',
  }
  const movedOnly = {
    ...chosen,
    selectedIds: chosen.selectedIds,
    focusedId: 'calendar',
  }

  // Act
  const after = reduceActionList(state, { type: 'view', next: chosen })
  const quiet = reduceActionList(after, { type: 'view', next: movedOnly })

  // Assert
  expect(after.message).toBe('View is Board.')
  expect(quiet.message).toBe('View is Board.')
  expect(quiet.view.focusedId).toBe('calendar')
})

test('choosing columns lists every chosen column, and none says none', () => {
  // Arrange
  const state = initialActionListState()

  // Act
  const two = reduceActionList(state, {
    type: 'columns',
    next: {
      focusedId: 'labels',
      selectedIds: ['owner', 'labels'],
      anchorId: 'labels',
    },
  })
  const none = reduceActionList(state, {
    type: 'columns',
    next: { focusedId: 'owner', selectedIds: [], anchorId: 'owner' },
  })

  // Assert
  expect(two.message).toBe('Columns shown: Owner, Labels.')
  expect(none.message).toBe('Columns shown: none.')
})
