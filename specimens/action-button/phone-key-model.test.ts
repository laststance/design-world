import { expect, test } from 'vitest'

import {
  initialPhoneKeyState,
  labelOfPhoneAction,
  phoneKeyReducer,
} from './phone-key-model.ts'
import type { PhoneKeyAction, PhoneKeyState } from './phone-key-model.ts'

/**
 * Runs a list of actions through the reducer from a fresh phone.
 *
 * @param actions - What happens, in order.
 * @returns The state after the last action.
 */
function run(actions: readonly PhoneKeyAction[]): PhoneKeyState {
  return actions.reduce(phoneKeyReducer, initialPhoneKeyState())
}

test('starting a hold puts the key into its holding phase and asks the reader to keep holding', () => {
  // Arrange
  const actions: PhoneKeyAction[] = [{ type: 'holdStart' }]

  // Act
  const state = run(actions)

  // Assert
  expect(state.hold).toBe('holding')
  expect(state.message).toBe('Keep holding the key.')
})

test('a hold that lasts long enough silences the ringer and says so', () => {
  // Arrange
  const actions: PhoneKeyAction[] = [
    { type: 'holdStart' },
    { type: 'holdComplete' },
  ]

  // Act
  const state = run(actions)

  // Assert
  expect(state.hold).toBe('ran')
  expect(state.isSilent).toBe(true)
  expect(state.message).toBe('Ringer is silent.')
})

test('letting go before the hold is long enough runs nothing and says so', () => {
  // Arrange
  const actions: PhoneKeyAction[] = [{ type: 'holdStart' }, { type: 'release' }]

  // Act
  const state = run(actions)

  // Assert
  expect(state.hold).toBe('too-short')
  expect(state.isSilent).toBe(false)
  expect(state.message).toBe(
    'Released too soon, so nothing ran. Hold a little longer.',
  )
})

test('a timer that fires after the key came up runs nothing', () => {
  // Arrange
  const actions: PhoneKeyAction[] = [
    { type: 'holdStart' },
    { type: 'release' },
    { type: 'holdComplete' },
  ]

  // Act
  const state = run(actions)

  // Assert
  expect(state.hold).toBe('too-short')
  expect(state.isSilent).toBe(false)
})

test('letting go after a run puts the key back to idle and keeps the result on the screen', () => {
  // Arrange
  const actions: PhoneKeyAction[] = [
    { type: 'holdStart' },
    { type: 'holdComplete' },
    { type: 'release' },
  ]

  // Act
  const state = run(actions)

  // Assert
  expect(state.hold).toBe('idle')
  expect(state.message).toBe('Ringer is silent.')
})

test('each assigned action changes its own thing: the light, the notes and the timer', () => {
  // Arrange
  const light: PhoneKeyAction[] = [
    { type: 'assign', action: 'light' },
    { type: 'runWithoutHold' },
  ]
  const note: PhoneKeyAction[] = [
    { type: 'assign', action: 'note' },
    { type: 'runWithoutHold' },
    { type: 'runWithoutHold' },
  ]
  const timer: PhoneKeyAction[] = [
    { type: 'assign', action: 'timer' },
    { type: 'runWithoutHold' },
  ]

  // Act
  const lightState = run(light)
  const noteState = run(note)
  const timerState = run(timer)

  // Assert
  expect(lightState.isLightOn).toBe(true)
  expect(lightState.message).toBe('Light is on.')
  expect(noteState.noteCount).toBe(2)
  expect(noteState.message).toBe('Note 2 started.')
  expect(timerState.isTimerRunning).toBe(true)
  expect(timerState.message).toBe('Timer started: 5 minutes.')
})

test('running the same action twice switches the ringer, the light and the timer back', () => {
  // Arrange
  const twice = (action: 'silent' | 'light' | 'timer'): PhoneKeyAction[] => [
    { type: 'assign', action },
    { type: 'runWithoutHold' },
    { type: 'runWithoutHold' },
  ]

  // Act
  const silent = run(twice('silent'))
  const light = run(twice('light'))
  const timer = run(twice('timer'))

  // Assert
  expect(silent.message).toBe('Ringer is on.')
  expect(light.message).toBe('Light is off.')
  expect(timer.message).toBe('Timer stopped.')
})

test('choosing another action in the settings names it on the screen and cancels any hold', () => {
  // Arrange
  const actions: PhoneKeyAction[] = [
    { type: 'holdStart' },
    { type: 'assign', action: 'timer' },
  ]

  // Act
  const state = run(actions)

  // Assert
  expect(state.assigned).toBe('timer')
  expect(state.hold).toBe('idle')
  expect(state.message).toBe('Action button set to Start timer.')
})

test('every label of the settings list begins with a verb and has at most three words', () => {
  // Arrange
  const labels = (['silent', 'light', 'note', 'timer'] as const).map(
    labelOfPhoneAction,
  )

  // Act
  const wordCounts = labels.map((label) => label.split(' ').length)

  // Assert
  expect(labels).toEqual([
    'Silence ringer',
    'Turn light on',
    'Start note',
    'Start timer',
  ])
  expect(wordCounts).toEqual([2, 3, 2, 2])
})
