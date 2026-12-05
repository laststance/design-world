import { expect, test } from 'vitest'

import {
  initialToolbarState,
  isActionReady,
  toolbarReducer,
  tooltipTextOf,
} from './toolbar-model.ts'

test('a button that is ready tells its name and key in its tooltip', () => {
  // Arrange
  const isSaved = false

  // Act
  const text = tooltipTextOf('bold', isSaved)

  // Assert
  expect(text).toBe('Bold (Ctrl+B)')
})

test('Share says why it is off in its tooltip until the note is saved, and then says its key', () => {
  // Arrange
  const beforeSave = tooltipTextOf('share', false)

  // Act
  const afterSave = tooltipTextOf('share', true)

  // Assert
  expect(beforeSave).toBe('Share is off until the note is saved')
  expect(afterSave).toBe('Share (Ctrl+Shift+S)')
})

test('only Share waits for a saved note; every other button is ready at once', () => {
  // Arrange
  const ids = ['bold', 'italic', 'link', 'archive', 'trash'] as const

  // Act
  const readyBeforeSave = ids.map((id) => isActionReady(id, false))

  // Assert
  expect(readyBeforeSave).toEqual([true, true, true, true, true])
  expect(isActionReady('share', false)).toBe(false)
  expect(isActionReady('share', true)).toBe(true)
})

test('pressing Bold turns it on and says so, and pressing it again turns it off', () => {
  // Arrange
  const start = initialToolbarState()

  // Act
  const on = toolbarReducer(start, { type: 'press', id: 'bold' })
  const off = toolbarReducer(on, { type: 'press', id: 'bold' })

  // Assert
  expect(on.onIds).toEqual(['bold'])
  expect(on.message).toBe('Bold is on.')
  expect(off.onIds).toEqual([])
  expect(off.message).toBe('Bold is off.')
})

test('a button that is no toggle runs once and stays as it was', () => {
  // Arrange
  const start = initialToolbarState()

  // Act
  const after = toolbarReducer(start, { type: 'press', id: 'link' })

  // Assert
  expect(after.onIds).toEqual([])
  expect(after.message).toBe('Add link: done.')
})

test('pressing Share before the note is saved only explains why it is off', () => {
  // Arrange
  const start = initialToolbarState()

  // Act
  const after = toolbarReducer(start, { type: 'press', id: 'share' })

  // Assert
  expect(after.isSaved).toBe(false)
  expect(after.message).toBe('Share is off until the note is saved.')
})

test('saving the note readies Share, and Share then runs', () => {
  // Arrange
  const saved = toolbarReducer(initialToolbarState(), { type: 'save' })

  // Act
  const after = toolbarReducer(saved, { type: 'press', id: 'share' })

  // Assert
  expect(saved.isSaved).toBe(true)
  expect(saved.message).toBe('Saved. Share is ready now.')
  expect(after.message).toBe('Share: done.')
})

test('Reset puts the toolbar back as it started, with the first message', () => {
  // Arrange
  const busy = toolbarReducer(
    toolbarReducer(initialToolbarState(), { type: 'save' }),
    { type: 'press', id: 'italic' },
  )

  // Act
  const after = toolbarReducer(busy, { type: 'reset' })

  // Assert
  expect(after).toEqual({
    onIds: [],
    isSaved: false,
    message:
      'Nothing pressed yet. A touch screen shows no tooltip: this line says what each tap did.',
  })
})
