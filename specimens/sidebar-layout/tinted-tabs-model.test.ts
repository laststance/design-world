import { expect, test } from 'vitest'

import {
  activeTitleOf,
  initialTabsState,
  spaceOf,
  tabsOf,
  tabsReducer,
} from './tinted-tabs-model.ts'

test('starts in the Work space with its first folder open and the roadmap on screen', () => {
  // Arrange
  const state = initialTabsState()

  // Act
  const title = activeTitleOf(state)

  // Assert
  expect(state.spaceId).toBe('work')
  expect(state.openFolderIds).toEqual(['w-launch'])
  expect(title).toBe('Roadmap')
})

test("shows the first tab of another space and opens that space's first folder when its dot is chosen", () => {
  // Arrange
  const state = initialTabsState()

  // Act
  const next = tabsReducer(state, { type: 'set-space', id: 'home' })

  // Assert
  expect(next.spaceId).toBe('home')
  expect(next.activeId).toBe('h-photos')
  expect(next.openFolderIds).toEqual(['h-cook'])
})

test("lists a space's tabs pinned first, then folders, then loose tabs, then the ones the reader opened", () => {
  // Arrange
  const trips = spaceOf('trips')

  // Act
  const ids = tabsOf(trips, []).map((tab) => tab.id)

  // Assert
  expect(ids).toEqual([
    't-maps',
    't-train',
    't-rooms',
    't-packing',
    't-tickets',
  ])
})

test('opens a tab from a typed address, keeps its title short and makes it the one on screen', () => {
  // Arrange
  const state = initialTabsState()

  // Act
  const next = tabsReducer(state, {
    type: 'open-tab',
    title: '  a very long address that goes on and on  ',
  })

  // Assert
  expect(activeTitleOf(next)).toBe('a very long address that')
  expect(next.openedTabs.work?.length).toBe(1)
})

test('opens nothing from an empty address', () => {
  // Arrange
  const state = initialTabsState()

  // Act
  const next = tabsReducer(state, { type: 'open-tab', title: '   ' })

  // Assert
  expect(next).toBe(state)
})

test('folds an open folder and hides the sidebar with a message each', () => {
  // Arrange
  const state = initialTabsState()

  // Act
  const folded = tabsReducer(state, { type: 'toggle-folder', id: 'w-launch' })
  const hidden = tabsReducer(state, { type: 'toggle-sidebar' })

  // Assert
  expect(folded.openFolderIds).toEqual([])
  expect(folded.message).toBe('Folder folded.')
  expect(hidden.isSidebarOpen).toBe(false)
  expect(hidden.message).toBe('Sidebar hidden.')
})
