import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import {
  controlsOf,
  delayOf,
  initialTypewriterState,
  isCaretBlinking,
  LINES,
  lineOf,
  phaseOf,
  shownTextOf,
  typewriterReducer,
} from './typewriter-model.ts'
import type { TypewriterState } from './typewriter-model.ts'

/** The state a reader who allows motion starts in. */
const START: TypewriterState = initialTypewriterState(false)

/** The state a reader who asked for less motion starts in. */
const REDUCED: TypewriterState = initialTypewriterState(true)

/** The state with the last line typed and nothing left to do. */
const FINISHED: TypewriterState = {
  ...START,
  lineIndex: 2,
  length: 22,
  mode: 'finished',
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

/**
 * Runs the typewriter on a fake clock the way the specimen's effect does: after each state it waits as long as
 * {@link delayOf} says, then sends a tick.
 *
 * @param start - The state to start from.
 * @returns The clock: `now()` gives the state as it stands.
 */
function startClock(start: TypewriterState): { now: () => TypewriterState } {
  let state = start
  /** Starts the timer for the next tick, if one is due. */
  const schedule = (): void => {
    const wait = delayOf(state)
    // No tick is due at the end, while paused, or for less motion
    if (wait === null) {
      return
    }
    setTimeout(() => {
      state = typewriterReducer(state, { type: 'tick' })
      schedule()
    }, wait)
  }
  schedule()
  return { now: () => state }
}

test('the typewriter waits a moment on the empty first line, then types one character every 70 milliseconds', () => {
  // Arrange
  const clock = startClock(START)

  // Act
  vi.advanceTimersByTime(449)
  const justBefore = clock.now()
  vi.advanceTimersByTime(1)
  const firstCharacter = clock.now()
  vi.advanceTimersByTime(70)
  const secondCharacter = clock.now()

  // Assert
  expect(justBefore.length).toBe(0)
  expect(phaseOf(justBefore)).toBe('caret-at-rest')
  expect(firstCharacter.length).toBe(1)
  expect(phaseOf(firstCharacter)).toBe('typing')
  expect(shownTextOf(secondCharacter)).toBe('Pl')
})

test('a finished line rests with the caret blinking for 1.6 seconds, then is deleted a character every 35 milliseconds', () => {
  // Arrange
  const clock = startClock(START)

  // Act
  vi.advanceTimersByTime(2270)
  const resting = clock.now()
  vi.advanceTimersByTime(1599)
  const stillResting = clock.now()
  vi.advanceTimersByTime(1)
  const firstDeleted = clock.now()
  vi.advanceTimersByTime(35)
  const secondDeleted = clock.now()

  // Assert
  expect(resting.mode).toBe('resting')
  expect(shownTextOf(resting)).toBe('Plan the week in one place.')
  expect(isCaretBlinking(resting)).toBe(true)
  expect(stillResting.mode).toBe('resting')
  expect(phaseOf(firstDeleted)).toBe('deleting')
  expect(shownTextOf(firstDeleted)).toBe('Plan the week in one place')
  expect(shownTextOf(secondDeleted)).toBe('Plan the week in one plac')
  expect(isCaretBlinking(secondDeleted)).toBe(false)
})

test('when a line is gone the caret rests on the empty line for 450 milliseconds, then the next line is typed', () => {
  // Arrange
  const clock = startClock(START)

  // Act
  vi.advanceTimersByTime(4779)
  const lastCharacter = clock.now()
  vi.advanceTimersByTime(1)
  const emptyLine = clock.now()
  vi.advanceTimersByTime(449)
  const stillEmpty = clock.now()
  vi.advanceTimersByTime(1)
  const nextLineStarted = clock.now()

  // Assert
  expect(shownTextOf(lastCharacter)).toBe('P')
  expect(emptyLine.lineIndex).toBe(1)
  expect(shownTextOf(emptyLine)).toBe('')
  expect(phaseOf(emptyLine)).toBe('caret-at-rest')
  expect(isCaretBlinking(emptyLine)).toBe(true)
  expect(stillEmpty.length).toBe(0)
  expect(shownTextOf(nextLineStarted)).toBe('S')
  expect(phaseOf(nextLineStarted)).toBe('typing')
})

test('the last line stays after it is typed: the typewriter is finished, the caret blinks and no more ticks come', () => {
  // Arrange
  const clock = startClock(START)

  // Act
  vi.advanceTimersByTime(12_320)
  const atEnd = clock.now()
  vi.advanceTimersByTime(60_000)
  const muchLater = clock.now()

  // Assert
  expect(phaseOf(atEnd)).toBe('finished')
  expect(shownTextOf(atEnd)).toBe('Ship it before Friday.')
  expect(isCaretBlinking(atEnd)).toBe(true)
  expect(delayOf(atEnd)).toBeNull()
  expect(muchLater).toBe(atEnd)
})

test('Pause stops the clock where it is, the caret is solid, and Play starts it again from there', () => {
  // Arrange
  const clock = startClock(START)
  vi.advanceTimersByTime(520)
  const typing = clock.now()

  // Act
  const paused = typewriterReducer(typing, { type: 'toggle-pause' })
  const afterPause = startClock(paused)
  vi.advanceTimersByTime(10_000)
  const stillPaused = afterPause.now()
  const playing = typewriterReducer(paused, { type: 'toggle-pause' })
  const afterPlay = startClock(playing)
  vi.advanceTimersByTime(70)
  const nextCharacter = afterPlay.now()

  // Assert
  expect(paused.message).toBe('Paused.')
  expect(phaseOf(paused)).toBe('paused')
  expect(isCaretBlinking(paused)).toBe(false)
  expect(delayOf(paused)).toBeNull()
  expect(stillPaused).toBe(paused)
  expect(playing.message).toBe('Playing.')
  expect(shownTextOf(nextCharacter)).toBe('Pla')
})

test('Pause does nothing once the typewriter is finished or for a system that asks for less motion', () => {
  // Arrange
  const states = [FINISHED, REDUCED]

  // Act
  const after = states.map((state) =>
    typewriterReducer(state, { type: 'toggle-pause' }),
  )

  // Assert
  expect(after[0]).toBe(FINISHED)
  expect(after[1]).toBe(REDUCED)
})

test('Skip to end shows the whole last line at once, says so, and leaves the typewriter finished', () => {
  // Arrange
  const midLine: TypewriterState = {
    ...START,
    lineIndex: 0,
    length: 9,
    mode: 'typing',
    isPaused: true,
  }

  // Act
  const after = typewriterReducer(midLine, { type: 'skip' })

  // Assert
  expect(phaseOf(after)).toBe('finished')
  expect(shownTextOf(after)).toBe('Ship it before Friday.')
  expect(after.isPaused).toBe(false)
  expect(after.message).toBe('Skipped to the end: Ship it before Friday.')
})

test('Skip to end does nothing at the end already or for a system that asks for less motion', () => {
  // Arrange
  const states = [FINISHED, REDUCED]

  // Act
  const after = states.map((state) =>
    typewriterReducer(state, { type: 'skip' }),
  )

  // Assert
  expect(after[0]).toBe(FINISHED)
  expect(after[1]).toBe(REDUCED)
})

test('Replay starts again from the empty first line, even from the end or from a pause, and says so', () => {
  // Arrange
  const pausedOnLastLine: TypewriterState = { ...FINISHED, isPaused: true }

  // Act
  const fromEnd = typewriterReducer(FINISHED, { type: 'replay' })
  const fromPause = typewriterReducer(pausedOnLastLine, { type: 'replay' })

  // Assert
  expect(fromEnd.lineIndex).toBe(0)
  expect(fromEnd.length).toBe(0)
  expect(phaseOf(fromEnd)).toBe('caret-at-rest')
  expect(fromEnd.message).toBe('Replaying from the first line.')
  expect(fromPause.isPaused).toBe(false)
})

test('Replay does nothing for a system that asks for less motion', () => {
  // Arrange
  const action = { type: 'replay' } as const

  // Act
  const after = typewriterReducer(REDUCED, action)

  // Assert
  expect(after).toBe(REDUCED)
})

test('a tick that arrives after a pause, the end or a setting for less motion changes nothing', () => {
  // Arrange
  const paused: TypewriterState = { ...START, isPaused: true }
  const states = [paused, FINISHED, REDUCED]

  // Act
  const after = states.map((state) =>
    typewriterReducer(state, { type: 'tick' }),
  )

  // Assert
  expect(after[0]).toBe(paused)
  expect(after[1]).toBe(FINISHED)
  expect(after[2]).toBe(REDUCED)
})

test('a system that asks for less motion shows the first line whole with a steady caret and starts no clock', () => {
  // Arrange
  const state = REDUCED

  // Act
  const phase = phaseOf(state)

  // Assert
  expect(phase).toBe('reduced-motion')
  expect(shownTextOf(state)).toBe('Plan the week in one place.')
  expect(isCaretBlinking(state)).toBe(false)
  expect(delayOf(state)).toBeNull()
  expect(state.message).toBe(
    'The system asks for less motion, so the first line is shown whole and the controls are off.',
  )
})

test('a system that starts asking for less motion mid-line shows a whole line and stops, and turning it off starts the typing again', () => {
  // Arrange
  const midLine: TypewriterState = { ...START, length: 9, mode: 'typing' }

  // Act
  const reduced = typewriterReducer(midLine, {
    type: 'reduced-motion',
    isOn: true,
  })
  const restored = typewriterReducer(reduced, {
    type: 'reduced-motion',
    isOn: false,
  })
  const repeated = typewriterReducer(START, {
    type: 'reduced-motion',
    isOn: false,
  })

  // Assert
  expect(phaseOf(reduced)).toBe('reduced-motion')
  expect(shownTextOf(reduced)).toBe('Plan the week in one place.')
  expect(restored).toEqual(START)
  expect(repeated).toBe(START)
})

test('the lines are three, and a line past the end is empty', () => {
  // Arrange
  const pastTheEnd = 3

  // Act
  const lengths = LINES.map((line) => line.length)

  // Assert
  expect(lengths).toEqual([27, 35, 22])
  expect(lineOf(1)).toBe('Share the list with the whole crew.')
  expect(lineOf(pastTheEnd)).toBe('')
})

test('the delay follows the mode: typing 70, deleting 35, a whole line 1600, an empty line 450, and none at the end', () => {
  // Arrange
  const modes = ['typing', 'deleting', 'resting', 'gap', 'finished'] as const

  // Act
  const delays = modes.map((mode) => delayOf({ ...START, mode }))

  // Assert
  expect(delays).toEqual([70, 35, 1600, 450, null])
})

test('the controls that have something to do: all while it types, all but Replay at the end, none for less motion', () => {
  // Arrange
  const paused: TypewriterState = { ...START, isPaused: true }

  // Act
  const typing = controlsOf(START)
  const whilePaused = controlsOf(paused)
  const atEnd = controlsOf(FINISHED)
  const lessMotion = controlsOf(REDUCED)

  // Assert
  expect(typing).toEqual({
    canTogglePause: true,
    canReplay: true,
    canSkip: true,
  })
  expect(whilePaused).toEqual({
    canTogglePause: true,
    canReplay: true,
    canSkip: true,
  })
  expect(atEnd).toEqual({
    canTogglePause: false,
    canReplay: true,
    canSkip: false,
  })
  expect(lessMotion).toEqual({
    canTogglePause: false,
    canReplay: false,
    canSkip: false,
  })
})
