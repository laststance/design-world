import { expect, test } from 'vitest'

import {
  ALERT_CASES,
  ALERT_INITIAL_MESSAGE,
  alertReducer,
  caseById,
  caseIdOfTrigger,
  initialAlertState,
  triggerIdOf,
} from './alert-model.ts'

test('the open state starts with the discard question raised, and the closed state starts with nothing raised', () => {
  // Arrange
  const openState = 'open'
  const closedState = 'closed'

  // Act
  const opened = initialAlertState(openState)
  const closed = initialAlertState(closedState)

  // Assert
  expect(opened.openCase).toBe('discard-draft')
  expect(closed.openCase).toBeNull()
  expect(closed.message).toBe(ALERT_INITIAL_MESSAGE)
})

test('the error has one button and the two questions have a safe answer and an answer that cannot be taken back', () => {
  // Arrange
  const cases = ALERT_CASES

  // Act
  const buttonLabels = cases.map((alertCase) => [
    alertCase.safeLabel,
    alertCase.dangerLabel,
  ])

  // Assert
  expect(buttonLabels).toEqual([
    ['Got it', null],
    ['Keep editing', 'Discard draft'],
    ['Keep the original document', 'Replace with the imported version'],
  ])
})

test('an opener id leads to its interruption and back, and an id of something else leads to none', () => {
  // Arrange
  const openerId = 'alert-trigger-long-message'

  // Act
  const caseId = caseIdOfTrigger(openerId)

  // Assert
  expect(triggerIdOf('long-message')).toBe(openerId)
  expect(caseId).toBe('long-message')
  expect(caseIdOfTrigger('save-button')).toBeNull()
  expect(caseIdOfTrigger(undefined)).toBeNull()
})

test('opening an interruption raises it and clears an earlier press outside', () => {
  // Arrange
  const nudged = alertReducer(initialAlertState('open'), {
    type: 'outside-press',
  })

  // Act
  const state = alertReducer(nudged, { type: 'open', caseId: 'sync-error' })

  // Assert
  expect(state.openCase).toBe('sync-error')
  expect(state.lastCase).toBe('sync-error')
  expect(state.isNudged).toBe(false)
})

test('a press outside marks the open dialog and leaves it open, and does nothing while no dialog is open', () => {
  // Arrange
  const open = initialAlertState('open')
  const closed = initialAlertState('closed')

  // Act
  const afterOpen = alertReducer(open, { type: 'outside-press' })
  const afterClosed = alertReducer(closed, { type: 'outside-press' })

  // Assert
  expect(afterOpen.openCase).toBe('discard-draft')
  expect(afterOpen.isNudged).toBe(true)
  expect(afterClosed).toEqual(closed)
})

test('the safe answer closes the dialog and the status line says the draft was kept', () => {
  // Arrange
  const open = initialAlertState('open')

  // Act
  const state = alertReducer(open, { type: 'close', via: 'safe' })

  // Assert
  expect(state.openCase).toBeNull()
  expect(state.message).toBe('Draft kept: Keep editing was chosen.')
})

test('Escape closes the discard question with the safe answer and says so', () => {
  // Arrange
  const open = initialAlertState('open')

  // Act
  const state = alertReducer(open, { type: 'close', via: 'escape' })

  // Assert
  expect(state.openCase).toBeNull()
  expect(state.message).toBe('Draft kept: Escape gave the safe answer.')
})

test('the danger answer starts work that keeps the dialog open and ignores Escape until it ends', () => {
  // Arrange
  const working = alertReducer(initialAlertState('open'), {
    type: 'start-danger',
  })

  // Act
  const afterEscape = alertReducer(working, { type: 'close', via: 'escape' })

  // Assert
  expect(working.isWorking).toBe(true)
  expect(afterEscape.openCase).toBe('discard-draft')
  expect(afterEscape.isWorking).toBe(true)
})

test('when the work ends the dialog closes and the status line says the draft was discarded', () => {
  // Arrange
  const working = alertReducer(initialAlertState('open'), {
    type: 'start-danger',
  })

  // Act
  const state = alertReducer(working, { type: 'finish-danger' })

  // Assert
  expect(state.openCase).toBeNull()
  expect(state.isWorking).toBe(false)
  expect(state.message).toBe('Draft discarded: 214 words were removed.')
})

test('the error has no danger answer, so no work starts and an end with no work changes nothing', () => {
  // Arrange
  const error = alertReducer(initialAlertState('closed'), {
    type: 'open',
    caseId: 'sync-error',
  })

  // Act
  const afterStart = alertReducer(error, { type: 'start-danger' })
  const afterFinish = alertReducer(error, { type: 'finish-danger' })

  // Assert
  expect(afterStart.isWorking).toBe(false)
  expect(afterFinish).toEqual(error)
})

test('each interruption has a title and a description that a screen reader can read on open', () => {
  // Arrange
  const sync = caseById('sync-error')

  // Act
  const words = [sync.title, sync.description]

  // Assert
  expect(words).toEqual([
    'Sync stopped',
    'The storage on this device is full, so 3 changes to Trip ideas were not saved. Free some space, then sync again.',
  ])
})
