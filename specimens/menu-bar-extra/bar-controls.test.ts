import { expect, test } from 'vitest'

import { idOf, pinnedBarOf } from './bar-controls.ts'

test("gives a pinned bar no id, so that a page holds the live popup's id once and the key repeats none", () => {
  // Arrange
  const pinned = pinnedBarOf('playing', [], true)

  // Act
  const id = idOf(pinned, 'island-panel')

  // Assert
  expect(id).toBeUndefined()
})

test('gives the live bar the id its popup owns, which the tests and the aria attributes point at', () => {
  // Arrange
  const live = { ...pinnedBarOf('playing', [], false), isPinned: false }

  // Act
  const id = idOf(live, 'island-panel')

  // Assert
  expect(id).toBe('island-panel')
})

test('holds the phase, the open panels and the hold that the key asked for, and marks the bar as a picture', () => {
  // Arrange
  const phase = 'waiting'

  // Act
  const pinned = pinnedBarOf(phase, ['steps', 'log'], true)

  // Assert
  expect(pinned).toMatchObject({
    phase: 'waiting',
    openPanels: ['steps', 'log'],
    isPinned: true,
    isHeld: true,
  })
})

test('makes pinned controls that answer a press with nothing, so that a sample changes no phase', () => {
  // Arrange
  const pinned = pinnedBarOf('playing', [], false)

  // Act
  const results = [
    pinned.onStop(),
    pinned.onClear(),
    pinned.onAnswer(),
    pinned.onTogglePanel('settings'),
  ]

  // Assert
  expect(results).toEqual([undefined, undefined, undefined, undefined])
})
