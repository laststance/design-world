import { expect, test } from 'vitest'

import { activeHeadingOf, docsReducer, initialDocsState } from './docs-model.ts'

test('starts with the group of the current page open and no side panel over the article', () => {
  // Arrange
  const state = initialDocsState()

  // Act
  const { openGroupIds, panel } = state

  // Assert
  expect(openGroupIds).toEqual(['importing'])
  expect(panel).toBeNull()
})

test('opens one side panel at a time and closes the other when the first opens', () => {
  // Arrange
  const state = initialDocsState()

  // Act
  const tree = docsReducer(state, { type: 'toggle-panel', panel: 'tree' })
  const outline = docsReducer(tree, { type: 'toggle-panel', panel: 'outline' })
  const closed = docsReducer(outline, {
    type: 'toggle-panel',
    panel: 'outline',
  })

  // Assert
  expect(tree.panel).toBe('tree')
  expect(outline.panel).toBe('outline')
  expect(closed.panel).toBeNull()
})

test('opens a closed group of the tree and folds an open one', () => {
  // Arrange
  const state = initialDocsState()

  // Act
  const opened = docsReducer(state, { type: 'toggle-group', id: 'history' })
  const folded = docsReducer(opened, { type: 'toggle-group', id: 'importing' })

  // Assert
  expect(opened.openGroupIds).toEqual(['importing', 'history'])
  expect(folded.openGroupIds).toEqual(['history'])
})

test('gives back the same state when the heading being read does not change', () => {
  // Arrange
  const state = initialDocsState()

  // Act
  const same = docsReducer(state, { type: 'read', headingId: state.headingId })
  const next = docsReducer(state, { type: 'read', headingId: 'marking' })

  // Assert
  expect(same).toBe(state)
  expect(next.headingId).toBe('marking')
})

test('reads the last heading that has reached the reading line, and the first one before any has', () => {
  // Arrange
  const midway = [
    { id: 'why', top: -300 },
    { id: 'marking', top: 40 },
    { id: 'checking', top: 500 },
  ]
  const atTop = [
    { id: 'why', top: 300 },
    { id: 'marking', top: 800 },
  ]

  // Act
  const middle = activeHeadingOf(midway)
  const top = activeHeadingOf(atTop)

  // Assert
  expect(middle).toBe('marking')
  expect(top).toBe('why')
})

test('closes a panel when a fake link announces what it would do', () => {
  // Arrange
  const open = docsReducer(initialDocsState(), {
    type: 'toggle-panel',
    panel: 'tree',
  })

  // Act
  const next = docsReducer(open, {
    type: 'announce',
    message: 'Only this page is written here.',
  })

  // Assert
  expect(next.panel).toBeNull()
  expect(next.message).toBe('Only this page is written here.')
})

test('reads the last heading at the end of the page, though a short last section never brings it up to the line', () => {
  // Arrange
  const tops = [
    { id: 'why', top: -900 },
    { id: 'marking', top: -400 },
    { id: 'checking', top: 300 },
  ]

  // Act
  const before = activeHeadingOf(tops)
  const atEnd = activeHeadingOf(tops, true)

  // Assert
  expect(before).toBe('marking')
  expect(atEnd).toBe('checking')
})
