import { expect, test } from 'vitest'

import {
  accessibilityTreeText,
  compareAccessibilityTree,
} from './accessibility-tree.ts'

/** The tree of Overlay's open drawer, as `ariaSnapshot()` gives it. */
const DRAWER_TREE = [
  '- dialog "Release notes":',
  '  - heading "Release notes" [level=2]',
  '  - button "Close"',
].join('\n')

test('writes a tree to its file as the snapshot followed by one line end', () => {
  // Arrange
  const snapshot = '- button "Close"'

  // Act
  const fileText = accessibilityTreeText(snapshot)

  // Assert
  expect(fileText).toBe('- button "Close"\n')
})

test('passes the lens when the running specimen has exactly the committed tree', () => {
  // Arrange
  const committed = `${DRAWER_TREE}\n`

  // Act
  const comparison = compareAccessibilityTree(DRAWER_TREE, committed)

  // Assert
  expect(comparison).toEqual({ outcome: 'equal' })
})

test('fails the lens when no tree is committed for the specimen', () => {
  // Arrange
  const committed = null

  // Act
  const comparison = compareAccessibilityTree(DRAWER_TREE, committed)

  // Assert
  expect(comparison).toEqual({ outcome: 'missing' })
})

test('fails the lens when the running specimen has a control the committed tree lacks, naming the line', () => {
  // Arrange
  const committed = `${DRAWER_TREE}\n`
  const withAddedControl = `${DRAWER_TREE}\n  - button "Share"`

  // Act
  const comparison = compareAccessibilityTree(withAddedControl, committed)

  // Assert
  expect(comparison).toEqual({
    outcome: 'different',
    line: 4,
    committed: '',
    running: '  - button "Share"',
  })
})

test('fails the lens when a control of the committed tree is renamed, naming the line', () => {
  // Arrange
  const committed = `${DRAWER_TREE}\n`
  const renamed = DRAWER_TREE.replace('button "Close"', 'button "Dismiss"')

  // Act
  const comparison = compareAccessibilityTree(renamed, committed)

  // Assert
  expect(comparison).toEqual({
    outcome: 'different',
    line: 3,
    committed: '  - button "Close"',
    running: '  - button "Dismiss"',
  })
})

test('fails the lens when the committed file lacks its final line end', () => {
  // Arrange
  const committed = DRAWER_TREE

  // Act
  const comparison = compareAccessibilityTree(DRAWER_TREE, committed)

  // Assert
  expect(comparison).toEqual({
    outcome: 'different',
    line: 4,
    committed: null,
    running: '',
  })
})
