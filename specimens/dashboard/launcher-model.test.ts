import { expect, test } from 'vitest'

import {
  initialLauncherState,
  launcherReducer,
  visibleSections,
} from './launcher-model.ts'

test('shows the banner and the three lists on Home and one part on every other tab', () => {
  // Arrange
  const tabs = ['home', 'apps', 'files', 'projects', 'learn']

  // Act
  const shown = tabs.map((tab) => visibleSections(tab))

  // Assert
  expect(shown).toEqual([
    ['banner', 'apps', 'files', 'projects'],
    ['apps'],
    ['files'],
    ['projects'],
    ['banner'],
  ])
})

test('stars an app and says so, and takes the star away when it is pressed again', () => {
  // Arrange
  const state = initialLauncherState(false)

  // Act
  const starred = launcherReducer(state, {
    type: 'toggle-star',
    id: 'siskinnib',
  })
  const unstarred = launcherReducer(starred, {
    type: 'toggle-star',
    id: 'siskinnib',
  })

  // Assert
  expect(starred.starredIds).toEqual(['siskinnib'])
  expect(starred.message).toBe('Siskinnib added to your starred apps.')
  expect(unstarred.starredIds).toEqual([])
  expect(unstarred.message).toBe('Siskinnib removed from your starred apps.')
})

test('opens a row of the navigation in place and folds it again', () => {
  // Arrange
  const state = initialLauncherState(false)

  // Act
  const opened = launcherReducer(state, { type: 'toggle-nav', id: 'apps' })
  const folded = launcherReducer(opened, { type: 'toggle-nav', id: 'apps' })

  // Assert
  expect(opened.openNavIds).toEqual(['apps'])
  expect(folded.openNavIds).toEqual([])
})

test('starts with the sidebar shut on a narrow window and shown on a wide one', () => {
  // Arrange
  const widths = [true, false]

  // Act
  const shown = widths.map(
    (isNarrow) => initialLauncherState(isNarrow).isSidebarOpen,
  )

  // Assert
  expect(shown).toEqual([false, true])
})

test('switches the tab and keeps the stars when it does', () => {
  // Arrange
  const starred = launcherReducer(initialLauncherState(false), {
    type: 'toggle-star',
    id: 'screefinch',
  })

  // Act
  const next = launcherReducer(starred, { type: 'tab', id: 'files' })

  // Assert
  expect(next.tabId).toBe('files')
  expect(next.starredIds).toEqual(['screefinch'])
})
