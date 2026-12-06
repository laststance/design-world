import { expect, test } from 'vitest'

import {
  findPage,
  initialSidebarState,
  sidebarReducer,
} from './grouped-sidebar-model.ts'

test('starts with one group open and the sidebar shut on a narrow window', () => {
  // Arrange
  const narrow = true

  // Act
  const state = initialSidebarState(narrow)

  // Assert
  expect(state.openGroupIds).toEqual(['pipelines'])
  expect(state.isSidebarOpen).toBe(false)
  expect(state.currentId).toBe('schedules')
})

test('opens a second group in place and keeps the first one open', () => {
  // Arrange
  const state = initialSidebarState(false)

  // Act
  const next = sidebarReducer(state, { type: 'toggle-group', id: 'registry' })

  // Assert
  expect(next.openGroupIds).toEqual(['pipelines', 'registry'])
  expect(next.message).toBe('Registry opened.')
})

test('folds an open group away when its row is pressed again', () => {
  // Arrange
  const state = initialSidebarState(false)

  // Act
  const next = sidebarReducer(state, { type: 'toggle-group', id: 'pipelines' })

  // Assert
  expect(next.openGroupIds).toEqual([])
  expect(next.message).toBe('Pipelines folded.')
})

test('names the group and the page in the breadcrumb of a page inside a group, and Projects for a project row', () => {
  // Arrange
  const ids = ['tokens', 'quarterly']

  // Act
  const levels = ids.map((id) => findPage(id)?.parentLabel)

  // Assert
  expect(levels).toEqual(['Registry', 'Projects'])
})

test('closes the sidebar when a page is chosen on a narrow window, and keeps it when the window is wide', () => {
  // Arrange
  const state = initialSidebarState(false)

  // Act
  const narrow = sidebarReducer(state, {
    type: 'select',
    id: 'runs',
    closesSidebar: true,
  })
  const wide = sidebarReducer(state, {
    type: 'select',
    id: 'runs',
    closesSidebar: false,
  })

  // Assert
  expect(narrow.isSidebarOpen).toBe(false)
  expect(wide.isSidebarOpen).toBe(true)
  expect(wide.currentId).toBe('runs')
})

test("shows the sidebar again with the breadcrumb level's group open", () => {
  // Arrange
  const hidden = sidebarReducer(
    { ...initialSidebarState(false), openGroupIds: [] },
    { type: 'close-sidebar' },
  )

  // Act
  const revealed = sidebarReducer(hidden, {
    type: 'reveal-parent',
    id: 'pipelines',
  })

  // Assert
  expect(revealed.isSidebarOpen).toBe(true)
  expect(revealed.openGroupIds).toEqual(['pipelines'])
})

test('switches the workspace and ignores one that does not exist', () => {
  // Arrange
  const state = initialSidebarState(false)

  // Act
  const switched = sidebarReducer(state, {
    type: 'switch-workspace',
    id: 'alder',
  })
  const unknown = sidebarReducer(state, {
    type: 'switch-workspace',
    id: 'nowhere',
  })

  // Assert
  expect(switched.workspaceId).toBe('alder')
  expect(switched.message).toBe('Switched to Alder Yard.')
  expect(unknown).toBe(state)
})
