import { expect, test } from 'vitest'

import { editorKeyAction, gridKeyAction, isEscapeUsed } from './sheet-keys.ts'
import { sheetReducer } from './sheet-reducer.ts'
import { initialSheetState } from './sheet-state.ts'
import type { KeyPress, SheetAction } from './sheet-state.ts'

/**
 * Makes a key press.
 *
 * @param key - The key's name, as `KeyboardEvent.key` gives it.
 * @param modifiers - The modifier keys held down.
 * @returns The key press.
 */
function press(
  key: string,
  modifiers: Partial<Omit<KeyPress, 'key'>> = {},
): KeyPress {
  return {
    key,
    shiftKey: false,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    isComposing: false,
    ...modifiers,
  }
}

/** The first state of the sheet with an edit in hand that began as the given kind and origin. */
function editing(kind: 'type' | 'edit', origin: 'cell' | 'bar') {
  const edit: SheetAction =
    origin === 'cell'
      ? { type: 'begin-edit', kind, initial: 'x' }
      : { type: 'change-draft', draft: 'x', origin: 'bar' }
  return sheetReducer(initialSheetState(), edit)
}

test('a character starts typing over the cell, a space starts it too, and Shift with a space selects the row instead', () => {
  // Arrange
  const state = initialSheetState()

  // Act
  const letter = gridKeyAction(state, press('q'))
  const space = gridKeyAction(state, press(' '))
  const row = gridKeyAction(state, press(' ', { shiftKey: true }))

  // Assert
  expect(letter).toEqual({ type: 'begin-edit', kind: 'type', initial: 'q' })
  expect(space).toEqual({ type: 'begin-edit', kind: 'type', initial: ' ' })
  expect(row).toEqual({ type: 'select-row', row: 0 })
})

test('a key that an input method is composing starts an edit with an empty draft, so that the composed text reaches the editor', () => {
  // Arrange
  const state = initialSheetState()

  // Act
  const processed = gridKeyAction(state, press('Process'))
  const composing = gridKeyAction(state, press('a', { isComposing: true }))

  // Assert
  expect(processed).toEqual({ type: 'begin-edit', kind: 'type', initial: '' })
  expect(composing).toEqual({ type: 'begin-edit', kind: 'type', initial: '' })
})

test('a key held with Alt, a key with Control that the sheet has no use for, and a named key it has none for are left to the browser', () => {
  // Arrange
  const state = initialSheetState()

  // Act
  const results = [
    gridKeyAction(state, press('ArrowDown', { altKey: true })),
    gridKeyAction(state, press('c', { ctrlKey: true })),
    gridKeyAction(state, press('v', { metaKey: true })),
    gridKeyAction(state, press('F5')),
    gridKeyAction(state, press('Shift')),
  ]

  // Assert
  expect(results).toEqual([null, null, null, null, null])
})

test('Control or Command with A, Space, Home and End select, or go to a corner of the sheet, and Shift extends a jump', () => {
  // Arrange
  const state = initialSheetState()

  // Act
  const all = gridKeyAction(state, press('A', { metaKey: true }))
  const column = gridKeyAction(state, press(' ', { ctrlKey: true }))
  const end = gridKeyAction(
    state,
    press('End', { ctrlKey: true, shiftKey: true }),
  )

  // Assert
  expect(all).toEqual({ type: 'select-all' })
  expect(column).toEqual({ type: 'select-column', column: 0 })
  expect(end).toEqual({ type: 'jump', target: 'sheet-end', extend: true })
})

test('Page Up and Page Down page by five rows, Delete and Backspace clear, F2 edits in place and Enter finishes and moves', () => {
  // Arrange
  const state = initialSheetState()

  // Act
  const keys = ['PageUp', 'PageDown', 'Delete', 'Backspace', 'F2', 'Enter'].map(
    (key) => gridKeyAction(state, press(key)),
  )

  // Assert
  expect(keys).toEqual([
    { type: 'page', direction: -1, extend: false },
    { type: 'page', direction: 1, extend: false },
    { type: 'clear' },
    { type: 'clear' },
    { type: 'begin-edit', kind: 'edit', initial: null },
    { type: 'commit', then: 'enter' },
  ])
})

test('Escape is the sheet’s only while a block is selected, a copy is marked or a cell is edited, and with nothing to put away it is left to the page', () => {
  // Arrange
  const idle = initialSheetState()
  const block = sheetReducer(idle, {
    type: 'move',
    rows: 1,
    columns: 0,
    extend: true,
  })
  const copied = sheetReducer(idle, { type: 'copy', text: 'Item' })

  // Act
  const results = [
    gridKeyAction(idle, press('Escape')),
    gridKeyAction(block, press('Escape')),
    gridKeyAction(copied, press('Escape')),
  ]

  // Assert
  expect(results).toEqual([null, { type: 'escape' }, { type: 'escape' }])
  expect([
    isEscapeUsed(idle),
    isEscapeUsed(block),
    isEscapeUsed(copied),
    isEscapeUsed(editing('edit', 'cell')),
  ]).toEqual([false, true, true, true])
})

test('in the editor Enter and Shift and Enter finish and move down or up, Escape drops the edit, and F2 switches between typing over and editing in place', () => {
  // Arrange
  const state = editing('type', 'cell')

  // Act
  const keys = [
    editorKeyAction(state, press('Enter')),
    editorKeyAction(state, press('Enter', { shiftKey: true })),
    editorKeyAction(state, press('Escape')),
    editorKeyAction(state, press('F2')),
    editorKeyAction(state, press('a')),
  ]

  // Assert
  expect(keys).toEqual([
    { type: 'commit', then: 'enter' },
    { type: 'commit', then: 'shift-enter' },
    { type: 'cancel' },
    { type: 'toggle-edit-kind' },
    null,
  ])
})

test('in a cell Tab and Shift and Tab finish the edit and move, and in the formula bar Tab is left to the browser', () => {
  // Arrange
  const inCell = editing('edit', 'cell')
  const inBar = editing('edit', 'bar')

  // Act
  const results = [
    editorKeyAction(inCell, press('Tab')),
    editorKeyAction(inCell, press('Tab', { shiftKey: true })),
    editorKeyAction(inBar, press('Tab')),
  ]

  // Assert
  expect(results).toEqual([
    { type: 'commit', then: 'tab' },
    { type: 'commit', then: 'shift-tab' },
    null,
  ])
})

test('an arrow finishes the edit only after typing over a cell, never after F2, and never in the formula bar', () => {
  // Arrange
  const typedOver = editing('type', 'cell')
  const edited = editing('edit', 'cell')
  const inBar = editing('type', 'bar')

  // Act
  const results = [
    editorKeyAction(typedOver, press('ArrowUp')),
    editorKeyAction(typedOver, press('ArrowLeft')),
    editorKeyAction(edited, press('ArrowDown')),
    editorKeyAction(inBar, press('ArrowRight')),
  ]

  // Assert
  expect(results).toEqual([
    { type: 'commit', then: 'up' },
    { type: 'commit', then: 'left' },
    null,
    null,
  ])
})

test('an input method that is composing keeps every key of the editor, Enter and Escape included', () => {
  // Arrange
  const state = editing('type', 'cell')

  // Act
  const results = [
    editorKeyAction(state, press('Enter', { isComposing: true })),
    editorKeyAction(state, press('Escape', { isComposing: true })),
    editorKeyAction(state, press('Process')),
  ]

  // Assert
  expect(results).toEqual([null, null, null])
})
