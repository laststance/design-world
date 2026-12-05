import { expect, test } from 'vitest'

import {
  ACTION_SHEETS,
  SHEET_INITIAL_MESSAGE,
  cancelWayOf,
  initialRowDomIdOf,
  initialSheetState,
  rowDomIdsOf,
  sheetById,
  sheetIdOfTrigger,
  sheetReducer,
  triggerIdOf,
} from './sheet-model.ts'

test('the sheet of the unsaved note puts the destructive choice at the top, then a safe one, and has a title and a message', () => {
  // Arrange
  const sheet = sheetById('close-note')

  // Act
  const rows = sheet.actions.map((action) => [
    action.label,
    action.isDestructive,
  ])

  // Assert
  expect(rows).toEqual([
    ['Delete draft', true],
    ['Save draft', false],
  ])
  expect(sheet.title).toBe('Trip ideas has unsaved changes')
  expect(sheet.message).toBe('Choose what happens to your edits.')
})

test('the More sheet has no title and no message, and still has a name for a screen reader', () => {
  // Arrange
  const sheet = sheetById('more')

  // Act
  const words = [sheet.title, sheet.message, sheet.accessibleName]

  // Assert
  expect(words).toEqual([null, null, 'More actions for Trip ideas'])
})

test('an opener id leads to its sheet and back, and an id of something else leads to none', () => {
  // Arrange
  const openerId = 'sheet-trigger-close-note'

  // Act
  const sheetId = sheetIdOfTrigger(openerId)

  // Assert
  expect(triggerIdOf('close-note')).toBe(openerId)
  expect(sheetId).toBe('close-note')
  expect(sheetIdOfTrigger('save-button')).toBeNull()
  expect(sheetIdOfTrigger(undefined)).toBeNull()
  expect(ACTION_SHEETS.map((sheet) => sheet.id)).toEqual(['more', 'close-note'])
})

test('the arrow keys walk the choices from the top and Cancel is the last stop', () => {
  // Arrange
  const sheet = sheetById('close-note')

  // Act
  const rowIds = rowDomIdsOf(sheet)

  // Assert
  expect(rowIds).toEqual([
    'sheet-row-close-note-delete-draft',
    'sheet-row-close-note-save-draft',
    'sheet-row-close-note-cancel',
  ])
})

test('focus lands on the first choice that works and does no harm, so the destructive row and the row that is off are skipped', () => {
  // Arrange
  const closeNote = sheetById('close-note')
  const more = sheetById('more')

  // Act
  const ids = [initialRowDomIdOf(closeNote), initialRowDomIdOf(more)]

  // Assert
  expect(ids).toEqual([
    'sheet-row-close-note-save-draft',
    'sheet-row-more-share-link',
  ])
})

test('Escape, a press outside and the Cancel row each map to their own way of cancelling', () => {
  // Arrange
  const reasons = ['escape-key', 'outside-press', 'close-press', 'focus-out']

  // Act
  const ways = reasons.map((reason) => cancelWayOf(reason))

  // Assert
  expect(ways).toEqual(['escape', 'backdrop', 'cancel-row', 'cancel-row'])
})

test('the closed state starts with no sheet open and the open state with the unsaved note raised', () => {
  // Arrange
  const closed = initialSheetState(false)

  // Act
  const opened = initialSheetState(true)

  // Assert
  expect(closed.openSheet).toBeNull()
  expect(closed.message).toBe(SHEET_INITIAL_MESSAGE)
  expect(opened.openSheet).toBe('close-note')
})

test('choosing a row that works closes the sheet and the status line names the choice', () => {
  // Arrange
  const opened = sheetReducer(initialSheetState(false), {
    type: 'open',
    sheetId: 'more',
  })

  // Act
  const state = sheetReducer(opened, { type: 'choose', actionId: 'duplicate' })

  // Assert
  expect(state.openSheet).toBeNull()
  expect(state.message).toBe('Chose Duplicate.')
})

test('choosing the row that is off keeps the sheet open and says nothing new', () => {
  // Arrange
  const opened = sheetReducer(initialSheetState(false), {
    type: 'open',
    sheetId: 'more',
  })

  // Act
  const state = sheetReducer(opened, { type: 'choose', actionId: 'move' })

  // Assert
  expect(state.openSheet).toBe('more')
  expect(state.message).toBe(SHEET_INITIAL_MESSAGE)
})

test('each way of cancelling closes the sheet and the status line says which way it was', () => {
  // Arrange
  const opened = initialSheetState(true)

  // Act
  const byRow = sheetReducer(opened, { type: 'cancel', via: 'cancel-row' })
  const byBackdrop = sheetReducer(opened, { type: 'cancel', via: 'backdrop' })
  const byEscape = sheetReducer(opened, { type: 'cancel', via: 'escape' })

  // Assert
  expect(byRow.message).toBe('Cancelled with the Cancel row. Nothing changed.')
  expect(byBackdrop.message).toBe(
    'Cancelled by a press on the backdrop. Nothing changed.',
  )
  expect(byEscape.message).toBe('Cancelled with Escape. Nothing changed.')
  expect([byRow, byBackdrop, byEscape].map((state) => state.openSheet)).toEqual(
    [null, null, null],
  )
})

test('a choice or a cancel with no sheet open changes nothing', () => {
  // Arrange
  const closed = initialSheetState(false)

  // Act
  const afterChoose = sheetReducer(closed, {
    type: 'choose',
    actionId: 'save-draft',
  })
  const afterCancel = sheetReducer(closed, { type: 'cancel', via: 'escape' })

  // Assert
  expect(afterChoose).toEqual(closed)
  expect(afterCancel).toEqual(closed)
})

test('a choice that no row of the open sheet has changes nothing', () => {
  // Arrange
  const opened = initialSheetState(true)

  // Act
  const state = sheetReducer(opened, { type: 'choose', actionId: 'share-link' })

  // Assert
  expect(state).toEqual(opened)
})
