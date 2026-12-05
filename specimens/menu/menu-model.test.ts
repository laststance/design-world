import { expect, test } from 'vitest'

import {
  availabilityOf,
  editorReducer,
  initialEditorState,
  isTextSize,
} from './menu-model.ts'

test('the note starts whole with Undo, Redo and Paste off and Word wrap on at the medium size', () => {
  // Arrange
  const state = initialEditorState()

  // Act
  const availability = availabilityOf(state)

  // Assert
  expect(state.lines).toEqual([
    'Pack the lantern and the blue notebook.',
    'Call the harbour office about the 9:40 ferry, ask whether the dog may ride on the open deck, and book the return for Sunday evening.',
    'Water the ferns before leaving.',
  ])
  expect(state.isWrapped).toBe(true)
  expect(state.size).toBe('medium')
  expect(availability).toEqual({
    undo: false,
    redo: false,
    cut: true,
    copy: true,
    paste: false,
    clear: true,
  })
})

test('Cut takes the last line to the clipboard, switches Paste on and makes Undo possible', () => {
  // Arrange
  const state = initialEditorState()

  // Act
  const after = editorReducer(state, { type: 'cut' })

  // Assert
  expect(after.lines).toHaveLength(2)
  expect(after.clipboard).toBe('Water the ferns before leaving.')
  expect(after.message).toBe(
    'Cut the last line to the clipboard. The menu closed.',
  )
  expect(availabilityOf(after)).toMatchObject({ undo: true, paste: true })
})

test('Copy puts the last line on the clipboard and leaves the note as it was', () => {
  // Arrange
  const state = initialEditorState()

  // Act
  const after = editorReducer(state, { type: 'copy' })

  // Assert
  expect(after.lines).toEqual([
    'Pack the lantern and the blue notebook.',
    'Call the harbour office about the 9:40 ferry, ask whether the dog may ride on the open deck, and book the return for Sunday evening.',
    'Water the ferns before leaving.',
  ])
  expect(after.clipboard).toBe('Water the ferns before leaving.')
  expect(after.past).toEqual([])
})

test('Paste adds the clipboard line at the end of the note', () => {
  // Arrange
  const copied = editorReducer(initialEditorState(), { type: 'copy' })

  // Act
  const after = editorReducer(copied, { type: 'paste' })

  // Assert
  expect(after.lines).toHaveLength(4)
  expect(after.lines.at(-1)).toBe('Water the ferns before leaving.')
  expect(after.message).toBe('Pasted the line at the end. The menu closed.')
})

test('Paste with an empty clipboard changes nothing, as its item is off', () => {
  // Arrange
  const state = initialEditorState()

  // Act
  const after = editorReducer(state, { type: 'paste' })

  // Assert
  expect(after).toBe(state)
})

test('Undo brings back the note before the last change and Redo takes the change again', () => {
  // Arrange
  const cut = editorReducer(initialEditorState(), { type: 'cut' })

  // Act
  const undone = editorReducer(cut, { type: 'undo' })
  const redone = editorReducer(undone, { type: 'redo' })

  // Assert
  expect(undone.lines).toEqual([
    'Pack the lantern and the blue notebook.',
    'Call the harbour office about the 9:40 ferry, ask whether the dog may ride on the open deck, and book the return for Sunday evening.',
    'Water the ferns before leaving.',
  ])
  expect(undone.message).toBe('Undid the last change. The menu closed.')
  expect(availabilityOf(undone)).toMatchObject({ undo: false, redo: true })
  expect(redone.lines).toHaveLength(2)
  expect(redone.message).toBe('Redid the change. The menu closed.')
})

test('Undo and Redo with nothing to go back to or forward to change nothing', () => {
  // Arrange
  const state = initialEditorState()

  // Act
  const undo = editorReducer(state, { type: 'undo' })
  const redo = editorReducer(state, { type: 'redo' })

  // Assert
  expect(undo).toBe(state)
  expect(redo).toBe(state)
})

test('a new change after an Undo empties what Redo could take', () => {
  // Arrange
  const cut = editorReducer(initialEditorState(), { type: 'cut' })
  const undone = editorReducer(cut, { type: 'undo' })

  // Act
  const cleared = editorReducer(undone, { type: 'clear' })

  // Assert
  expect(availabilityOf(cleared).redo).toBe(false)
})

test('Clear note empties the note, and Undo brings it back', () => {
  // Arrange
  const state = initialEditorState()

  // Act
  const cleared = editorReducer(state, { type: 'clear' })
  const restored = editorReducer(cleared, { type: 'undo' })

  // Assert
  expect(cleared.lines).toEqual([])
  expect(cleared.message).toBe(
    'Cleared the note. Undo brings it back. The menu closed.',
  )
  expect(restored.lines).toEqual([
    'Pack the lantern and the blue notebook.',
    'Call the harbour office about the 9:40 ferry, ask whether the dog may ride on the open deck, and book the return for Sunday evening.',
    'Water the ferns before leaving.',
  ])
})

test('with an empty note Cut, Copy and Clear are off and change nothing', () => {
  // Arrange
  const empty = editorReducer(initialEditorState(), { type: 'clear' })

  // Act
  const results = [
    editorReducer(empty, { type: 'cut' }),
    editorReducer(empty, { type: 'copy' }),
    editorReducer(empty, { type: 'clear' }),
  ]

  // Assert
  expect(results.every((after) => after === empty)).toBe(true)
  expect(availabilityOf(empty)).toMatchObject({
    cut: false,
    copy: false,
    clear: false,
  })
})

test('a Find item says that the find box would open and does not touch the note', () => {
  // Arrange
  const state = initialEditorState()

  // Act
  const after = editorReducer(state, { type: 'find', label: 'Find next' })

  // Assert
  expect(after.message).toBe(
    'Find next: the find box would open here. The menu closed.',
  )
  expect(after.lines).toEqual([
    'Pack the lantern and the blue notebook.',
    'Call the harbour office about the 9:40 ferry, ask whether the dog may ride on the open deck, and book the return for Sunday evening.',
    'Water the ferns before leaving.',
  ])
})

test('the Word wrap checkbox and the Text size radio items change a setting and say the menu stayed open', () => {
  // Arrange
  const state = initialEditorState()

  // Act
  const unwrapped = editorReducer(state, { type: 'wrap', checked: false })
  const large = editorReducer(unwrapped, { type: 'size', size: 'large' })

  // Assert
  expect(unwrapped.isWrapped).toBe(false)
  expect(unwrapped.message).toBe('Word wrap is off. The menu stayed open.')
  expect(large.size).toBe('large')
  expect(large.message).toBe('Text size is large. The menu stayed open.')
  expect(editorReducer(large, { type: 'wrap', checked: true }).message).toBe(
    'Word wrap is on. The menu stayed open.',
  )
})

test('only small, medium and large are text sizes', () => {
  // Arrange
  const values: unknown[] = ['small', 'medium', 'large', 'huge', 3]

  // Act
  const results = values.map((value) => isTextSize(value))

  // Assert
  expect(results).toEqual([true, true, true, false, false])
})
