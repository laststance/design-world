import { expect, test } from 'vitest'

import {
  clockReducer,
  digitsOf,
  initialClockState,
  MAX_SECONDS,
  spokenTime,
  START_SECONDS,
} from './clock-model.ts'
import type { ClockState } from './clock-model.ts'

/**
 * Builds a timer state for a test.
 *
 * @param changes - What differs from a stopped timer at three minutes.
 * @returns The state.
 */
function clockWith(changes: Partial<ClockState>): ClockState {
  return { ...initialClockState(), ...changes }
}

test('the page opens on three minutes, stopped and silent, whatever time it is on the machine', () => {
  // Arrange
  const state = initialClockState()

  // Act
  const digits = digitsOf(state.remaining)

  // Assert
  expect(START_SECONDS).toBe(180)
  expect(state).toEqual({ remaining: 180, status: 'stopped', message: '' })
  expect(digits).toEqual(['0', '3', '0', '0'])
})

test('a time is split into two digits of minutes and two of seconds, with a zero in front of a short number', () => {
  // Arrange
  const times = [0, 59, 61, 161, MAX_SECONDS]

  // Act
  const digits = times.map((seconds) => digitsOf(seconds).join(''))

  // Assert
  expect(digits).toEqual(['0000', '0059', '0101', '0241', '9959'])
})

test('a time is spoken as minutes and seconds, in the singular where there is one', () => {
  // Arrange
  const times = [0, 1, 60, 61, 161, 180]

  // Act
  const spoken = times.map(spokenTime)

  // Assert
  expect(spoken).toEqual([
    '0 seconds',
    '1 second',
    '1 minute',
    '1 minute 1 second',
    '2 minutes 41 seconds',
    '3 minutes',
  ])
})

test('Start runs a stopped timer and says so, and a second Start while it runs changes nothing', () => {
  // Arrange
  const stopped = initialClockState()

  // Act
  const running = clockReducer(stopped, { type: 'start' })
  const runningAgain = clockReducer(running, { type: 'start' })

  // Assert
  expect(running).toEqual({
    remaining: 180,
    status: 'running',
    message: 'Timer started.',
  })
  expect(runningAgain).toBe(running)
})

test('a tick takes one second off a running timer, and a tick that comes after Pause takes none', () => {
  // Arrange
  const running = clockWith({ status: 'running' })
  const paused = clockWith({ status: 'paused' })

  // Act
  const afterTick = clockReducer(running, { type: 'tick' })
  const afterLateTick = clockReducer(paused, { type: 'tick' })

  // Assert
  expect(afterTick.remaining).toBe(179)
  expect(afterLateTick).toBe(paused)
})

test('Pause stops a running timer and says where; a stopped timer has nothing to pause', () => {
  // Arrange
  const running = clockWith({ status: 'running', remaining: 72 })
  const stopped = initialClockState()

  // Act
  const paused = clockReducer(running, { type: 'pause' })
  const stillStopped = clockReducer(stopped, { type: 'pause' })

  // Assert
  expect(paused).toEqual({
    remaining: 72,
    status: 'paused',
    message: 'Paused at 1 minute 12 seconds.',
  })
  expect(stillStopped).toBe(stopped)
})

test('the last second ends the timer at zero and says Time is up, and a finished timer does not start', () => {
  // Arrange
  const lastSecond = clockWith({ status: 'running', remaining: 1 })

  // Act
  const finished = clockReducer(lastSecond, { type: 'tick' })
  const afterStart = clockReducer(finished, { type: 'start' })

  // Assert
  expect(finished).toEqual({
    remaining: 0,
    status: 'finished',
    message: 'Time is up.',
  })
  expect(afterStart).toBe(finished)
})

test('Reset goes back to three minutes, stopped, from any state', () => {
  // Arrange
  const finished = clockWith({ status: 'finished', remaining: 0 })

  // Act
  const reset = clockReducer(finished, { type: 'reset' })

  // Assert
  expect(reset).toEqual({
    remaining: 180,
    status: 'stopped',
    message: 'Timer reset to 3 minutes.',
  })
})

test('+1 minute adds a minute and keeps the timer as it was, up to 99 minutes 59 seconds', () => {
  // Arrange
  const running = clockWith({ status: 'running', remaining: 30 })
  const nearTheTop = clockWith({ remaining: MAX_SECONDS - 10 })

  // Act
  const afterAdd = clockReducer(running, { type: 'add-minute' })
  const capped = clockReducer(nearTheTop, { type: 'add-minute' })

  // Assert
  expect(afterAdd).toEqual({
    remaining: 90,
    status: 'running',
    message: 'One minute added: 1 minute 30 seconds.',
  })
  expect(capped.remaining).toBe(5999)
})

test('+1 minute on a finished timer makes it ready to start again', () => {
  // Arrange
  const finished = clockWith({ status: 'finished', remaining: 0 })

  // Act
  const afterAdd = clockReducer(finished, { type: 'add-minute' })
  const afterStart = clockReducer(afterAdd, { type: 'start' })

  // Assert
  expect(afterAdd.status).toBe('stopped')
  expect(afterAdd.remaining).toBe(60)
  expect(afterStart.status).toBe('running')
})
