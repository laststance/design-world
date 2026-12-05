import { expect, test } from 'vitest'

import {
  barView,
  initialSaveState,
  isDirty,
  saveReducer,
} from './save-model.ts'

test('a page started closed has nothing changed and no bar', () => {
  // Arrange
  const state = initialSaveState('closed')

  // Act
  const view = barView(state)

  // Assert
  expect(view).toBe('hidden')
})

test('a page started open has its name typed over, so the bar is up', () => {
  // Arrange
  const state = initialSaveState('open')

  // Act
  const view = barView(state)

  // Assert
  expect(isDirty(state)).toBe(true)
  expect(view).toBe('unsaved')
})

test('typing the saved name back makes the bar go away, since nothing differs any more', () => {
  // Arrange
  const state = initialSaveState('open')

  // Act
  const back = saveReducer(state, {
    type: 'edit',
    change: { name: 'Fieldnote' },
  })

  // Assert
  expect(barView(back)).toBe('hidden')
})

test('the first change of a clean page raises the bar', () => {
  // Arrange
  const state = initialSaveState('closed')

  // Act
  const edited = saveReducer(state, {
    type: 'edit',
    change: { isTestMode: false },
  })

  // Assert
  expect(barView(edited)).toBe('unsaved')
})

test('an empty name keeps the bar up with its Save off', () => {
  // Arrange
  const state = initialSaveState('open')

  // Act
  const blank = saveReducer(state, { type: 'edit', change: { name: '  ' } })
  const pressed = saveReducer(blank, { type: 'save' })

  // Assert
  expect(barView(blank)).toBe('blocked')
  expect(pressed).toBe(blank)
})

test('Reset puts the saved values back and the bar leaves', () => {
  // Arrange
  const state = initialSaveState('open')

  // Act
  const reset = saveReducer(state, { type: 'reset' })

  // Assert
  expect(reset.draft.name).toBe('Fieldnote')
  expect(barView(reset)).toBe('hidden')
})

test('Save starts the save, the bar says it is saving, and the controls take no edit meanwhile', () => {
  // Arrange
  const state = initialSaveState('open')

  // Act
  const saving = saveReducer(state, { type: 'save' })
  const edited = saveReducer(saving, {
    type: 'edit',
    change: { name: 'Other' },
  })

  // Assert
  expect(barView(saving)).toBe('saving')
  expect(edited).toBe(saving)
})

test('a finished save keeps the new name and the same bar says the changes were saved', () => {
  // Arrange
  const saving = saveReducer(initialSaveState('open'), { type: 'save' })

  // Act
  const saved = saveReducer(saving, { type: 'finish' })

  // Assert
  expect(saved.saved.name).toBe('Fieldnote Beta')
  expect(barView(saved)).toBe('saved')
})

test('after the words of a good save have been shown the bar leaves', () => {
  // Arrange
  const saved = saveReducer(
    saveReducer(initialSaveState('open'), { type: 'save' }),
    { type: 'finish' },
  )

  // Act
  const dismissed = saveReducer(saved, { type: 'dismiss' })

  // Assert
  expect(barView(dismissed)).toBe('hidden')
})

test('a second press on Save while the save runs starts nothing new', () => {
  // Arrange
  const saving = saveReducer(initialSaveState('open'), { type: 'save' })

  // Act
  const again = saveReducer(saving, { type: 'save' })

  // Assert
  expect(again).toBe(saving)
})
