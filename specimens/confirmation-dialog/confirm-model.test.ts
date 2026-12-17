import { expect, test } from 'vitest'

import {
  CONFIRM_CASES,
  caseById,
  caseIdOfTrigger,
  confirmReducer,
  gateLineOf,
  initialConfirmState,
  initialFocusOf,
  isGateMet,
  triggerIdOf,
} from './confirm-model.ts'

test('every confirm button names its action with a verb, and none says OK or Yes', () => {
  // Arrange
  const cases = CONFIRM_CASES

  // Act
  const confirmLabels = cases.map((confirmCase) => confirmCase.confirmLabel)

  // Assert
  expect(confirmLabels).toEqual([
    'Transfer ownership',
    'Remove 6 members',
    'Delete project',
  ])
})

test('the open state starts with the delete confirmation open and its field empty, and the closed state with none open', () => {
  // Arrange
  const openState = 'open'
  const closedState = 'closed'

  // Act
  const opened = initialConfirmState(openState)
  const closed = initialConfirmState(closedState)

  // Assert
  expect(opened.openCase).toBe('delete')
  expect(opened.typed).toBe('')
  expect(closed.openCase).toBeNull()
  expect(closed.message).toBe('Nothing has been confirmed yet.')
})

test('an opener id leads to its confirmation and back, and an id of something else leads to none', () => {
  // Arrange
  const openerId = 'confirm-trigger-remove-members'

  // Act
  const caseId = caseIdOfTrigger(openerId)

  // Assert
  expect(triggerIdOf('remove-members')).toBe(openerId)
  expect(caseId).toBe('remove-members')
  expect(caseIdOfTrigger('delete-button')).toBeNull()
  expect(caseIdOfTrigger(undefined)).toBeNull()
})

test('the transfer needs nothing before its confirm turns on, the delete needs the whole name, and the removal needs its box ticked', () => {
  // Arrange
  const transfer = caseById('transfer')
  const remove = caseById('remove-members')
  const deletion = caseById('delete')

  // Act
  const results = [
    isGateMet(transfer, '', false),
    isGateMet(deletion, '', false),
    isGateMet(deletion, 'ploverpip', false),
    isGateMet(deletion, 'ploverpip-notes', false),
    isGateMet(deletion, '  ploverpip-notes ', false),
    isGateMet(deletion, 'Ploverpip-Notes', false),
    isGateMet(remove, '', false),
    isGateMet(remove, '', true),
  ]

  // Assert
  expect(results).toEqual([true, false, false, true, true, false, false, true])
})

test('focus starts on the name field when the reader must type, and on the safe button for a touch or any other confirmation', () => {
  // Arrange
  const deletion = caseById('delete')
  const transfer = caseById('transfer')

  // Act
  const results = [
    initialFocusOf(deletion, 'keyboard'),
    initialFocusOf(deletion, 'mouse'),
    initialFocusOf(deletion, 'touch'),
    initialFocusOf(transfer, 'keyboard'),
  ]

  // Assert
  expect(results).toEqual(['field', 'field', 'cancel', 'cancel'])
})

test('opening a confirmation clears what an earlier one left in the field and the box', () => {
  // Arrange
  const dirty = confirmReducer(
    confirmReducer(initialConfirmState('open'), {
      type: 'type',
      text: 'ploverpip-notes',
    }),
    { type: 'tick', isTicked: true },
  )

  // Act
  const state = confirmReducer(dirty, {
    type: 'open',
    caseId: 'remove-members',
  })

  // Assert
  expect(state.openCase).toBe('remove-members')
  expect(state.typed).toBe('')
  expect(state.isTicked).toBe(false)
})

test('pressing confirm before the name matches starts no work, and after it matches the work starts', () => {
  // Arrange
  const empty = initialConfirmState('open')
  const typed = confirmReducer(empty, { type: 'type', text: 'ploverpip-notes' })

  // Act
  const tooEarly = confirmReducer(empty, { type: 'confirm' })
  const inTime = confirmReducer(typed, { type: 'confirm' })

  // Assert
  expect(tooEarly.isWorking).toBe(false)
  expect(inTime.isWorking).toBe(true)
})

test('while the work runs Cancel and Escape are turned away and the field keeps what was typed', () => {
  // Arrange
  const working = confirmReducer(
    confirmReducer(initialConfirmState('open'), {
      type: 'type',
      text: 'ploverpip-notes',
    }),
    { type: 'confirm' },
  )

  // Act
  const afterCancel = confirmReducer(working, { type: 'cancel' })
  const afterTyping = confirmReducer(working, { type: 'type', text: 'x' })

  // Assert
  expect(afterCancel.openCase).toBe('delete')
  expect(afterTyping.typed).toBe('ploverpip-notes')
})

test('when the work ends the dialog closes and the status line says the project was deleted', () => {
  // Arrange
  const working = confirmReducer(
    confirmReducer(initialConfirmState('open'), {
      type: 'type',
      text: 'ploverpip-notes',
    }),
    { type: 'confirm' },
  )

  // Act
  const state = confirmReducer(working, { type: 'finish' })

  // Assert
  expect(state.openCase).toBeNull()
  expect(state.isWorking).toBe(false)
  expect(state.message).toBe('Ploverpip Notes was deleted.')
})

test('Cancel closes the confirmation and the status line says nothing changed', () => {
  // Arrange
  const open = initialConfirmState('open')

  // Act
  const state = confirmReducer(open, { type: 'cancel' })

  // Assert
  expect(state.openCase).toBeNull()
  expect(state.message).toBe('Nothing changed: Ploverpip Notes was kept.')
})

test('ticking the box turns the removal on, and unticking it turns it off again', () => {
  // Arrange
  const open = confirmReducer(initialConfirmState('closed'), {
    type: 'open',
    caseId: 'remove-members',
  })

  // Act
  const ticked = confirmReducer(open, { type: 'tick', isTicked: true })
  const unticked = confirmReducer(ticked, { type: 'tick', isTicked: false })

  // Assert
  expect(confirmReducer(ticked, { type: 'confirm' }).isWorking).toBe(true)
  expect(confirmReducer(unticked, { type: 'confirm' }).isWorking).toBe(false)
})

test('the line under the gate says what turns the confirm on, then says it is on, and is empty when there is no gate', () => {
  // Arrange
  const deletion = caseById('delete')
  const remove = caseById('remove-members')
  const transfer = caseById('transfer')

  // Act
  const lines = [
    gateLineOf(deletion, false),
    gateLineOf(deletion, true),
    gateLineOf(remove, true),
    gateLineOf(transfer, true),
  ]

  // Assert
  expect(lines).toEqual([
    'Delete project stays off until the name matches.',
    'The name matches. Delete project is on.',
    'The box is ticked. Remove 6 members is on.',
    '',
  ])
})

test('a confirm or an end of work with nothing open or nothing running changes nothing', () => {
  // Arrange
  const closed = initialConfirmState('closed')

  // Act
  const afterConfirm = confirmReducer(closed, { type: 'confirm' })
  const afterFinish = confirmReducer(closed, { type: 'finish' })
  const afterCancel = confirmReducer(closed, { type: 'cancel' })

  // Assert
  expect(afterConfirm).toEqual(closed)
  expect(afterFinish).toEqual(closed)
  expect(afterCancel).toEqual(closed)
})
