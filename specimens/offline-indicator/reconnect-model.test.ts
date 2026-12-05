import { expect, test } from 'vitest'

import {
  delayOf,
  initialReconnectState,
  phaseWord,
  reconnectReducer,
} from './reconnect-model.ts'
import type { ReconnectState } from './reconnect-model.ts'

/**
 * Runs the clock `ticks` times from a state.
 *
 * @param state - Where to start.
 * @param ticks - How many steps are due.
 * @returns The phases passed, in order, after each step.
 */
function phasesAfter(state: ReconnectState, ticks: number): string[] {
  const phases: string[] = []
  let current = state
  // Each step is one tick of the clock
  for (let step = 0; step < ticks; step += 1) {
    current = reconnectReducer(current, { type: 'tick' })
    phases.push(current.phase)
  }
  return phases
}

test('the loop goes round twice before the third try connects, and then waits for the next drop', () => {
  // Arrange
  const start = initialReconnectState({
    initialState: 'open',
    isReducedMotion: false,
  })

  // Act
  const phases = phasesAfter(start, 7)

  // Assert
  expect(phases).toEqual([
    'connecting',
    'disconnected',
    'connecting',
    'disconnected',
    'connecting',
    'connected',
    'disconnected',
  ])
})

test('the delays are about a second and a half disconnected, under two seconds trying, and four seconds connected', () => {
  // Arrange
  const base = { attempt: 0, isPlaying: true, isReducedMotion: false } as const

  // Act
  const delays = (['disconnected', 'connecting', 'connected'] as const).map(
    (phase) => delayOf({ ...base, phase }),
  )

  // Assert
  expect(delays).toEqual([1500, 1800, 4000])
})

test('a paused loop has no step due', () => {
  // Arrange
  const paused = {
    phase: 'connecting',
    attempt: 1,
    isPlaying: false,
    isReducedMotion: false,
  } as const

  // Act
  const delay = delayOf(paused)

  // Assert
  expect(delay).toBeNull()
})

test('a reader who asked for less motion starts with the overlay on and the loop stopped', () => {
  // Arrange
  const reduced = true

  // Act
  const start = initialReconnectState({
    initialState: 'open',
    isReducedMotion: reduced,
  })

  // Assert
  expect(start).toEqual({
    phase: 'disconnected',
    attempt: 0,
    isPlaying: false,
    isReducedMotion: true,
  })
})

test('Try again now starts a try at once from the disconnected phase and changes nothing during a try', () => {
  // Arrange
  const disconnected: ReconnectState = {
    phase: 'disconnected',
    attempt: 0,
    isPlaying: true,
    isReducedMotion: false,
  }

  // Act
  const trying = reconnectReducer(disconnected, { type: 'try-now' })
  const pressedAgain = reconnectReducer(trying, { type: 'try-now' })

  // Assert
  expect(trying).toEqual({
    phase: 'connecting',
    attempt: 1,
    isPlaying: true,
    isReducedMotion: false,
  })
  expect(pressedAgain).toBe(trying)
})

test('dropping the connection by hand cuts a connected page and does nothing to one that is already down', () => {
  // Arrange
  const connected = initialReconnectState({
    initialState: 'closed',
    isReducedMotion: false,
  })

  // Act
  const dropped = reconnectReducer(connected, { type: 'drop' })
  const droppedAgain = reconnectReducer(dropped, { type: 'drop' })

  // Assert
  expect(dropped.phase).toBe('disconnected')
  expect(droppedAgain).toBe(dropped)
})

test('a system that starts asking for less motion stops the loop, and one that stops asking lets it run', () => {
  // Arrange
  const running: ReconnectState = {
    phase: 'disconnected',
    attempt: 0,
    isPlaying: true,
    isReducedMotion: false,
  }

  // Act
  const stopped = reconnectReducer(running, {
    type: 'reduced-motion',
    isOn: true,
  })
  const resumed = reconnectReducer(stopped, {
    type: 'reduced-motion',
    isOn: false,
  })
  const pressedPlay = reconnectReducer(stopped, { type: 'toggle' })
  const unchanged = reconnectReducer(pressedPlay, {
    type: 'reduced-motion',
    isOn: true,
  })

  // Assert
  expect([stopped.isPlaying, resumed.isPlaying]).toEqual([false, true])
  expect(unchanged.isPlaying).toBe(true)
})

test('each phase has its own word', () => {
  // Arrange
  const phases = ['connected', 'disconnected', 'connecting'] as const

  // Act
  const words = phases.map((phase) => phaseWord(phase))

  // Assert
  expect(words).toEqual(['Connected', 'Disconnected', 'Connecting…'])
})
